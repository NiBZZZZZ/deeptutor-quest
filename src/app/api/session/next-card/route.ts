import { NextRequest, NextResponse, after } from "next/server";
import { requirePairedChild } from "@/admin/auth";
import { maybeReplenishTrackBCards } from "@/curriculum/ai-card-gen";
import {
  loadPublicGeneratedTrackBCards,
  resolveTrackBCard,
} from "@/curriculum/card-resolver";
import { fingerprintTrackACard } from "@/curriculum/fingerprint";
import {
  getAllSkillNodes,
  getAllTrackBCards,
  getTrackAGenerator,
  getTrackBCardFromRegistry,
} from "@/curriculum/registry";
import { generateRookieBotCard } from "@/curriculum/generators/rookie-bot";
import { classifyCardAntiGuessPolicy } from "@/eval/anti-guess";
import { getPool } from "@/lib/db";
import { getDevStore, isDevMemoryMode } from "@/lib/dev-store";
import { getChildProfile, loadChildProgressMap } from "@/lib/progress-db";
import { sanitizePublicWidget } from "@/lib/widget-helpers";
import type { ArcPhase, ErrorCode, GradeBand, SkillNode, TrackBCard } from "@/lib/types";
import { pickNextRecommendedNode } from "@/session/conductor";
import { computeArcPhase } from "@/session/state-machine";

async function handleNextCard(req: NextRequest) {
  try {
    const NODES = getAllSkillNodes();
    const NODE_IDS = new Set(NODES.map((n) => n.id));
    const { childId } = await requirePairedChild();
    const requestedNodeId = req.nextUrl.searchParams.get("node_id");
    const requestedCardSeed =
      req.nextUrl.searchParams.get("card_seed")?.trim() || undefined;
    const prevSeed = req.nextUrl.searchParams.get("prev_seed") ?? undefined;
    const excludeSeedsParam = req.nextUrl.searchParams.get("exclude_seeds") ?? "";
    const clientExcludedSeeds = new Set(
      excludeSeedsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 40),
    );
    const forceSwap = req.nextUrl.searchParams.get("force_swap") === "true";
    const tierParam = req.nextUrl.searchParams.get("tier");
    const modeParam = req.nextUrl.searchParams.get("mode");
    const excludeDomainsParam = req.nextUrl.searchParams.get("exclude_domains");
    const excludedDomains = new Set(
      (excludeDomainsParam ?? "")
        .split(",")
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean),
    );
    const isGauntletMode = modeParam === "gauntlet";
    const isBoss = req.nextUrl.searchParams.get("boss") === "true";
    const bossShieldParam = req.nextUrl.searchParams.get("boss_shield");
    const bossShield: 1 | 2 | 3 | undefined =
      bossShieldParam === "1" || bossShieldParam === "2" || bossShieldParam === "3"
        ? (Number(bossShieldParam) as 1 | 2 | 3)
        : undefined;
    const isRookieMode = modeParam === "rookie" && !bossShield;

    let recommended: {
      nodeId: string;
      mode: "recharge" | "frontier" | "boss";
      reason: string;
      isDiagnosticProbe: boolean;
    } | null = null;

    if (modeParam === "auto" || (!requestedNodeId && !bossShield && !isGauntletMode)) {
      const maxMinutes = Number(process.env.DAILY_MAX_MINUTES ?? 25);
      if (isDevMemoryMode()) {
        const store = getDevStore();
        const arcPhase = computeArcPhase(store.activeSeconds, maxMinutes);
        const recentNodeIds: string[] = [];
        for (let i = store.turns.length - 1; i >= 0 && recentNodeIds.length < 6; i -= 1) {
          const nid = store.turns[i]?.node_id;
          if (nid && !recentNodeIds.includes(nid)) {
            recentNodeIds.push(nid);
          }
        }
        recommended = pickNextRecommendedNode({
          arcPhase,
          nodes: NODES,
          progressMap: store.progress,
          recentNodeIds,
        });
      } else {
        const pool = getPool();
        const [progressMap, sessionRes, recentTurnsRes, childProfile] = await Promise.all([
          loadChildProgressMap(pool, childId),
          pool.query<{ active_seconds: number }>(
            `SELECT active_seconds
             FROM sessions
             WHERE child_id = $1 AND status = 'active'
             ORDER BY started_at DESC
             LIMIT 1`,
            [childId],
          ),
          pool.query<{ node_id: string }>(
            `SELECT t.node_id
             FROM transcript_turns t
             JOIN sessions s ON s.id = t.session_id
             WHERE s.child_id = $1 AND t.node_id IS NOT NULL
             ORDER BY t.created_at DESC
             LIMIT 24`,
            [childId],
          ),
          getChildProfile(pool, childId),
        ]);
        const learnerBand: GradeBand | undefined = childProfile?.grade_band;
        const recentNodeIds: string[] = [];
        for (const row of recentTurnsRes.rows) {
          if (row.node_id && !recentNodeIds.includes(row.node_id)) {
            recentNodeIds.push(row.node_id);
            if (recentNodeIds.length >= 6) break;
          }
        }
        const activeSeconds = sessionRes.rows[0]?.active_seconds ?? 0;
        const arcPhase: ArcPhase = computeArcPhase(activeSeconds, maxMinutes);
        recommended = pickNextRecommendedNode({
          arcPhase,
          nodes: NODES,
          progressMap,
          recentNodeIds,
          learnerBand,
        });
      }
    }

    let gauntletNode: SkillNode | null = null;
    if (isGauntletMode) {
      let eligiblePool = NODES;
      if (!isDevMemoryMode()) {
        const pool = getPool();
        const childProfile = await getChildProfile(pool, childId);
        if (childProfile?.grade_band) {
          const bandRanges: Record<GradeBand, [number, number]> = {
            "g1-2": [1, 2],
            "g3-5": [3, 5],
            "g6-8": [6, 8],
            "g9-12": [9, 12],
          };
          const [bMin, bMax] = bandRanges[childProfile.grade_band];
          const filtered = NODES.filter(
            (n) => (n.grade_min ?? 3) <= bMax + 1 && (n.grade_max ?? 5) >= bMin,
          );
          if (filtered.length >= 3) eligiblePool = filtered;
        }
      }
      const candidates = eligiblePool.filter(
        (n) => !excludedDomains.has(n.domain_tag.toLowerCase()),
      );
      const poolList = candidates.length > 0 ? candidates : eligiblePool;
      gauntletNode = poolList[Math.floor(Math.random() * poolList.length)] ?? NODES[0];
    }

    const effectiveRequestedId = isGauntletMode && gauntletNode
      ? gauntletNode.id
      : modeParam === "auto" && recommended
        ? recommended.nodeId
        : requestedNodeId ?? recommended?.nodeId ?? null;

    const targetNode =
      NODES.find((n) => n.id === effectiveRequestedId) ??
      NODES.find((n) => n.prerequisite_ids.length === 0) ??
      NODES[0];

    let node = targetNode;
    let tier: 1 | 2 | 3 =
      tierParam === "1" || tierParam === "2" || tierParam === "3"
        ? (Number(tierParam) as 1 | 2 | 3)
        : isBoss || recommended?.mode === "boss"
          ? 2
          : 1;

    if (bossShield === 1) {
      if (targetNode.prerequisite_ids.length > 0) {
        node =
          NODES.find((n) => n.id === targetNode.prerequisite_ids[0]) ?? targetNode;
      }
      tier = 2;
    } else if (bossShield === 2) {
      tier =
        tierParam === "2" || tierParam === "3"
          ? (Number(tierParam) as 2 | 3)
          : node.track === "A"
            ? 3
            : 2;
    } else if (bossShield === 3) {
      tier = 2;
    }

    if (requestedCardSeed) {
      const exactTrackB = getAllTrackBCards().find(
        (c) => c.card_seed === requestedCardSeed,
      );
      if (exactTrackB && exactTrackB.node_id !== node.id) {
        return NextResponse.json(
          { error: "card_seed does not match node_id" },
          { status: 400 },
        );
      }
      const colonIdx = requestedCardSeed.indexOf(":");
      if (colonIdx > 0) {
        const prefix = requestedCardSeed.slice(0, colonIdx);
        if (NODE_IDS.has(prefix) && prefix !== node.id) {
          return NextResponse.json(
            { error: "card_seed does not match node_id" },
            { status: 400 },
          );
        }
      }
      if (node.track === "A" && !requestedCardSeed.startsWith(`${node.id}:`)) {
        return NextResponse.json(
          { error: "card_seed does not match node_id" },
          { status: 400 },
        );
      }
      const seedTierMatch = requestedCardSeed.match(/:t([123]):/);
      if (seedTierMatch && !tierParam && !bossShield) {
        tier = Number(seedTierMatch[1]) as 1 | 2 | 3;
      }
    }

    const seed = requestedCardSeed ?? `${node.id}:t${tier}:${Date.now()}`;
    const metaFields = {
      ...(recommended
        ? {
            recommended_mode: recommended.mode,
            recommended_reason: recommended.reason,
            is_diagnostic_probe: recommended.isDiagnosticProbe,
          }
        : {}),
      ...(bossShield
        ? {
            boss_shield_index: bossShield,
            boss_target_node_id: targetNode.id,
          }
        : {}),
    };

    if (isRookieMode) {
      let recentError: ErrorCode | null = null;
      if (isDevMemoryMode()) {
        const store = getDevStore();
        for (let i = store.turns.length - 1; i >= 0; i -= 1) {
          const turn = store.turns[i];
          if (turn.node_id === node.id && turn.error_code) {
            recentError = turn.error_code;
            break;
          }
        }
      } else {
        const pool = getPool();
        const errRes = await pool.query<{ error_code: ErrorCode }>(
          `SELECT t.error_code
           FROM transcript_turns t
           JOIN sessions s ON s.id = t.session_id
           WHERE s.child_id = $1 AND t.node_id = $2 AND t.error_code IS NOT NULL
           ORDER BY t.created_at DESC
           LIMIT 1`,
          [childId, node.id],
        );
        recentError = errRes.rows[0]?.error_code ?? null;
      }

      const rookieSeed =
        requestedCardSeed ??
        `${node.id}:t${tier}:rk-${recentError ?? "default"}:${Date.now()}`;
      const generated = generateRookieBotCard(node.id, rookieSeed, recentError);
      return NextResponse.json({
        track: "A",
        card_mode: "teach_rookie",
        node,
        card_seed: generated.card_seed,
        prompt: generated.prompt,
        widget: sanitizePublicWidget(generated.widget),
        vocab_hints: generated.vocab_hints,
        ...metaFields,
      });
    }

    if (node.track === "A") {
      const gen = getTrackAGenerator(node.id);
      if (!gen) {
        return NextResponse.json({ error: "Generator not found" }, { status: 404 });
      }

      // Check server-pinned active card on normal non-gauntlet, non-boss, non-explicit loads
      let pinnedSeed: string | undefined;
      if (
        !isDevMemoryMode() &&
        !requestedCardSeed &&
        !isGauntletMode &&
        !bossShield &&
        !isBoss
      ) {
        const pool = getPool();
        const pinRes = await pool.query<{ card_seed: string; tier: number; status: string }>(
          `SELECT ac.card_seed, ac.tier, COALESCE(cas.status, 'active') AS status
           FROM active_cards ac
           LEFT JOIN card_attempt_state cas
             ON cas.child_id = ac.child_id AND cas.card_seed = ac.card_seed
           WHERE ac.child_id = $1 AND ac.node_id = $2
           LIMIT 1`,
          [childId, node.id],
        );
        const pin = pinRes.rows[0];
        const pinIsActive = pin && pin.status === "active";
        if (pin && pinIsActive && pin.card_seed.startsWith(`${node.id}:`)) {
          if (!forceSwap) {
            pinnedSeed = pin.card_seed;
            if (!tierParam) {
              tier = (pin.tier === 2 || pin.tier === 3 ? pin.tier : 1) as 1 | 2 | 3;
            }
          } else {
            pinnedSeed = pin.card_seed;
            if (!tierParam) {
              tier = (pin.tier === 2 || pin.tier === 3 ? pin.tier : 1) as 1 | 2 | 3;
            }
          }
        }
      }

      let generated = gen(pinnedSeed ?? seed, tier);

      // Zero-repeat fingerprinting loop for new cards
      if (!pinnedSeed && !requestedCardSeed && !isDevMemoryMode()) {
        const pool = getPool();
        const seenRes = await pool.query<{ fp: string }>(
          `SELECT COALESCE(t.scenario_fingerprint, t.card_seed) AS fp
           FROM transcript_turns t
           JOIN sessions s ON s.id = t.session_id
           WHERE s.child_id = $1 AND t.node_id = $2
           ORDER BY t.created_at DESC
           LIMIT 200`,
          [childId, node.id],
        );
        const orderedSeen = seenRes.rows.map((r) => r.fp);
        const seenSet = new Set<string>([...orderedSeen, ...clientExcludedSeeds]);
        if (prevSeed) seenSet.add(prevSeed);

        let bestCandidate = generated;
        let bestRank = -1;
        const baseTs = Date.now();
        for (let attempt = 0; attempt < 25; attempt += 1) {
          const candSeed = `${node.id}:t${tier}:${baseTs}:a${attempt}`;
          const cand = gen(candSeed, tier);
          const fp = fingerprintTrackACard(cand);
          if (!seenSet.has(fp)) {
            bestCandidate = cand;
            break;
          }
          const rank = orderedSeen.indexOf(fp);
          if (rank > bestRank) {
            bestRank = rank;
            bestCandidate = cand;
          }
        }
        generated = bestCandidate;
      }

      if (!isDevMemoryMode() && !isGauntletMode && !bossShield && !isBoss) {
        const pool = getPool();
        await Promise.all([
          pool.query(
            `INSERT INTO active_cards (child_id, node_id, card_seed, tier, card_mode, issued_at)
             VALUES ($1, $2, $3, $4, $5, now())
             ON CONFLICT (child_id, node_id) DO UPDATE
               SET card_seed = EXCLUDED.card_seed,
                   tier = EXCLUDED.tier,
                   card_mode = EXCLUDED.card_mode,
                   issued_at = CASE
                     WHEN active_cards.card_seed = EXCLUDED.card_seed THEN active_cards.issued_at
                     ELSE now()
                   END`,
            [childId, node.id, generated.card_seed, tier, recommended?.mode ?? null],
          ),
          pool.query(
            `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, issued_at)
             VALUES ($1, $2, $3, 'active', now())
             ON CONFLICT (child_id, card_seed) DO NOTHING`,
            [childId, generated.card_seed, node.id],
          ),
        ]).catch(() => {});
      }

      const policy = classifyCardAntiGuessPolicy({
        track: "A",
        widget: generated.widget,
        isGauntlet: isGauntletMode,
        isBossAttempt: Boolean(bossShield),
      });

      let shouldOfferLesson = false;
      if (!isBoss && !bossShield && !isGauntletMode && !isRookieMode) {
        if (isDevMemoryMode()) {
          shouldOfferLesson = !getDevStore().progress.has(node.id);
        } else {
          try {
            const pool = getPool();
            const [mRes, lRes] = await Promise.all([
              pool.query<{ cnt: string }>(
                `SELECT COUNT(*)::text AS cnt FROM mastery_evidence WHERE child_id = $1 AND node_id = $2`,
                [childId, node.id],
              ),
              pool.query<{ cnt: string }>(
                `SELECT COUNT(*)::text AS cnt FROM lesson_events
                 WHERE child_id = $1 AND node_id = $2 AND event_type IN ('completed', 'skipped')`,
                [childId, node.id],
              ),
            ]);
            shouldOfferLesson =
              Number(mRes.rows[0]?.cnt ?? 0) === 0 &&
              Number(lRes.rows[0]?.cnt ?? 0) === 0;
          } catch {
            shouldOfferLesson = false;
          }
        }
      }

      return NextResponse.json({
        track: "A",
        ...(recommended?.mode === "recharge" ? { card_mode: "recharge" } : {}),
        node,
        card_seed: generated.card_seed,
        prompt: generated.prompt,
        widget: sanitizePublicWidget(generated.widget),
        vocab_hints: generated.vocab_hints,
        is_fresh_ai: false,
        should_offer_lesson: shouldOfferLesson,
        anti_guess_policy: policy.policy,
        streak_target: policy.streakTarget,
        min_think_ms: policy.minThinkMs,
        ...metaFields,
      });
    }

    // Track B: load static + Postgres generated public cards, exclude seen history
    let extraCards: TrackBCard[] = [];
    let orderedSeenB: string[] = [];
    const seenSeedsB = new Set<string>(clientExcludedSeeds);
    if (prevSeed) seenSeedsB.add(prevSeed);
    let learnerBandB: GradeBand = "g3-5";
    let pinnedSeedB: string | undefined;

    if (!isDevMemoryMode()) {
      const pool = getPool();
      const [profileB, seenResB, pinResB] = await Promise.all([
        getChildProfile(pool, childId),
        pool.query<{ card_seed: string }>(
          `SELECT t.card_seed
           FROM transcript_turns t
           JOIN sessions s ON s.id = t.session_id
           WHERE s.child_id = $1 AND t.node_id = $2
           ORDER BY t.created_at DESC
           LIMIT 200`,
          [childId, node.id],
        ),
        !requestedCardSeed && !isGauntletMode && !bossShield && !isBoss
          ? pool.query<{ card_seed: string; status: string }>(
              `SELECT ac.card_seed, COALESCE(cas.status, 'active') AS status
               FROM active_cards ac
               LEFT JOIN card_attempt_state cas
                 ON cas.child_id = ac.child_id AND cas.card_seed = ac.card_seed
               WHERE ac.child_id = $1 AND ac.node_id = $2
               LIMIT 1`,
              [childId, node.id],
            )
          : Promise.resolve({ rows: [] as Array<{ card_seed: string; status: string }> }),
      ]);
      if (profileB?.grade_band) learnerBandB = profileB.grade_band;
      orderedSeenB = seenResB.rows.map((r) => r.card_seed);
      for (const s of orderedSeenB) seenSeedsB.add(s);
      const pinRowB = pinResB.rows[0];
      if (pinRowB && pinRowB.status === "active") {
        pinnedSeedB = pinRowB.card_seed;
      }

      extraCards = await loadPublicGeneratedTrackBCards(pool, node.id, learnerBandB);
    }

    let card: TrackBCard | undefined;
    if (requestedCardSeed?.startsWith("gen:")) {
      const resolved = await resolveTrackBCard(
        isDevMemoryMode() ? null : getPool(),
        node.id,
        requestedCardSeed,
      );
      if (resolved.status !== "ok") {
        return NextResponse.json(
          { error: resolved.status === "expired" ? "Card expired" : "Card not found" },
          { status: resolved.status === "expired" ? 410 : 404 },
        );
      }
      card = resolved.card;
    } else {
      const staticForNode = getAllTrackBCards().filter((c) => c.node_id === node.id);
      const combinedForNode = [...staticForNode, ...extraCards];
      const unseenCount = combinedForNode.filter(
        (c) => !seenSeedsB.has(c.card_seed),
      ).length;

      // Background pre-buffer when running low on unseen cards
      if (!isDevMemoryMode() && unseenCount <= 2) {
        const pool = getPool();
        if (unseenCount === 0 && !pinnedSeedB) {
          const genRes = await maybeReplenishTrackBCards({
            pool,
            node,
            gradeBand: learnerBandB,
            childId,
            count: 2,
            timeoutMs: 4_500,
          });
          if (genRes.inserted.length > 0) {
            extraCards = [...extraCards, ...genRes.inserted];
          }
        } else {
          after(async () => {
            try {
              await maybeReplenishTrackBCards({
                pool,
                node,
                gradeBand: learnerBandB,
                childId,
                count: 4,
              });
            } catch (err) {
              console.warn("[next-card] background replenish failed:", err);
            }
          });
        }
      }

      card = getTrackBCardFromRegistry(
        node.id,
        pinnedSeedB ?? seed,
        prevSeed,
        {
          excludeSeeds: seenSeedsB,
          orderedSeen: orderedSeenB,
          extraCards,
        },
      );
    }

    if (!card) {
      return NextResponse.json({ error: "Track B card not found" }, { status: 404 });
    }

    if (!isDevMemoryMode() && !isGauntletMode && !bossShield && !isBoss) {
      const pool = getPool();
      await Promise.all([
        pool.query(
          `INSERT INTO active_cards (child_id, node_id, card_seed, tier, card_mode, issued_at)
           VALUES ($1, $2, $3, $4, $5, now())
           ON CONFLICT (child_id, node_id) DO UPDATE
             SET card_seed = EXCLUDED.card_seed,
                 tier = EXCLUDED.tier,
                 card_mode = EXCLUDED.card_mode,
                 issued_at = CASE
                   WHEN active_cards.card_seed = EXCLUDED.card_seed THEN active_cards.issued_at
                   ELSE now()
                 END`,
          [childId, node.id, card.card_seed, tier, card.card_mode ?? null],
        ),
        pool.query(
          `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, issued_at)
           VALUES ($1, $2, $3, 'active', now())
           ON CONFLICT (child_id, card_seed) DO NOTHING`,
          [childId, card.card_seed, node.id],
        ),
        card.card_seed.startsWith("gen:") && (!pinnedSeedB || card.card_seed !== pinnedSeedB)
          ? pool.query(
              `UPDATE generated_cards SET times_served = times_served + 1 WHERE card_seed = $1`,
              [card.card_seed],
            )
          : Promise.resolve(),
      ]).catch(() => {});
    }

    const {
      correct_sentence_index: _hiddenSentence,
      correct_steelman_index: _hiddenSteelman,
      correct_weasel_index: _hiddenWeasel,
      why_clue: _hiddenWhyClue,
      rubric_digest: _hiddenRubricDigest,
      statements,
      ...publicCardBase
    } = card;
    void _hiddenSentence;
    void _hiddenSteelman;
    void _hiddenWeasel;
    void _hiddenWhyClue;
    void _hiddenRubricDigest;
    const publicCard = {
      ...publicCardBase,
      ...(statements ? { statements: statements.map(({ text }) => ({ text })) } : {}),
    };
    const policyB = classifyCardAntiGuessPolicy({
      track: "B",
      cardMode: card.card_mode,
      rung: card.rung,
      isGauntlet: isGauntletMode,
      isBossAttempt: Boolean(bossShield),
    });
    return NextResponse.json({
      track: "B",
      ...(recommended?.mode === "recharge"
        ? { card_mode: "recharge" }
        : card.card_mode
          ? { card_mode: card.card_mode }
          : {}),
      node,
      card_seed: card.card_seed,
      card: publicCard,
      is_fresh_ai: card.card_seed.startsWith("gen:"),
      anti_guess_policy: policyB.policy,
      streak_target: policyB.streakTarget,
      min_think_ms: policyB.minThinkMs,
      ...metaFields,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return handleNextCard(req);
}

export async function POST(req: NextRequest) {
  return handleNextCard(req);
}
