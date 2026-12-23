import { NextRequest, NextResponse } from "next/server";
import { requirePairedChild } from "@/admin/auth";
import skillGraphData from "@/curriculum/skill-graph.json";
import { FERMI_GENERATORS } from "@/curriculum/generators/fermi";
import { FORMAL_LOGIC_GENERATORS } from "@/curriculum/generators/formal-logic";
import { LOGIC_GENERATORS } from "@/curriculum/generators/logic";
import { MATH_GENERATORS } from "@/curriculum/generators/math";
import { BEBRAS_GENERATORS } from "@/curriculum/generators/puzzles-bebras";
import { REAL_WORLD_GENERATORS } from "@/curriculum/generators/real-world";
import { ROBOT_GENERATORS } from "@/curriculum/generators/robot";
import { generateRookieBotCard } from "@/curriculum/generators/rookie-bot";
import { SIMULATION_GENERATORS } from "@/curriculum/generators/simulations";
import { SYSTEMS_GENERATORS } from "@/curriculum/generators/systems";
import { getTrackBCard, TRACK_B_CARDS } from "@/curriculum/track-b-cards";
import { getPool } from "@/lib/db";
import { getDevStore, isDevMemoryMode } from "@/lib/dev-store";
import { loadChildProgressMap } from "@/lib/progress-db";
import type { ArcPhase, ErrorCode, SkillNode, WidgetPayload } from "@/lib/types";
import { pickNextRecommendedNode } from "@/session/conductor";
import { computeArcPhase } from "@/session/state-machine";

const NODES = skillGraphData as SkillNode[];
const NODE_IDS = new Set(NODES.map((n) => n.id));
const TRACK_A_GENERATORS = {
  ...MATH_GENERATORS,
  ...LOGIC_GENERATORS,
  ...REAL_WORLD_GENERATORS,
  ...ROBOT_GENERATORS,
  ...FORMAL_LOGIC_GENERATORS,
  ...SYSTEMS_GENERATORS,
  ...FERMI_GENERATORS,
  ...BEBRAS_GENERATORS,
  ...SIMULATION_GENERATORS,
};

function sanitizePublicWidget(widget: WidgetPayload): WidgetPayload {
  if (widget.kind === "variable_lab") {
    const { winning_var_id: _hiddenWin, ...rest } = widget as WidgetPayload & {
      winning_var_id?: unknown;
    };
    void _hiddenWin;
    return rest as WidgetPayload;
  }
  if (widget.kind === "trust_arena" && widget.hide_bot_type) {
    const { bot_reactive: _hiddenBot, ...rest } = widget as WidgetPayload & {
      bot_reactive?: unknown;
    };
    void _hiddenBot;
    return rest as WidgetPayload;
  }
  if (widget.kind !== "number_line_bar") return widget;
  let next = widget;
  if (widget.hide_max_label) {
    next = { ...next, max: widget.min + 100 };
  }
  if (
    widget.hidden_segment_index !== undefined &&
    widget.hidden_segment_index >= 0 &&
    widget.hidden_segment_index < widget.segments.length
  ) {
    const visible = widget.segments.filter(
      (_, i) => i !== widget.hidden_segment_index,
    );
    const placeholder =
      visible.length > 0
        ? Math.max(
            1,
            Math.round(visible.reduce((acc, val) => acc + val, 0) / visible.length),
          )
        : 1;
    next = {
      ...next,
      segments: widget.segments.map((val, i) =>
        i === widget.hidden_segment_index ? placeholder : val,
      ),
    };
  }
  return next;
}

export async function GET(req: NextRequest) {
  try {
    const { childId } = await requirePairedChild();
    const requestedNodeId = req.nextUrl.searchParams.get("node_id");
    const requestedCardSeed =
      req.nextUrl.searchParams.get("card_seed")?.trim() || undefined;
    const prevSeed = req.nextUrl.searchParams.get("prev_seed") ?? undefined;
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
        const [progressMap, sessionRes, recentTurnsRes] = await Promise.all([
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
        ]);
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
        });
      }
    }

    let gauntletNode: SkillNode | null = null;
    if (isGauntletMode) {
      const candidates = NODES.filter(
        (n) => !excludedDomains.has(n.domain_tag.toLowerCase()),
      );
      const poolList = candidates.length > 0 ? candidates : NODES;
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
      const exactTrackB = TRACK_B_CARDS.find(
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
      const gen = TRACK_A_GENERATORS[node.id];
      if (!gen) {
        return NextResponse.json({ error: "Generator not found" }, { status: 404 });
      }
      const generated = gen(seed, tier);
      return NextResponse.json({
        track: "A",
        ...(recommended?.mode === "recharge" ? { card_mode: "recharge" } : {}),
        node,
        card_seed: generated.card_seed,
        prompt: generated.prompt,
        widget: sanitizePublicWidget(generated.widget),
        vocab_hints: generated.vocab_hints,
        ...metaFields,
      });
    }

    const card = getTrackBCard(node.id, seed, prevSeed);
    const {
      correct_sentence_index: _hiddenSentence,
      correct_steelman_index: _hiddenSteelman,
      correct_weasel_index: _hiddenWeasel,
      why_clue: _hiddenWhyClue,
      statements,
      ...publicCardBase
    } = card;
    void _hiddenSentence;
    void _hiddenSteelman;
    void _hiddenWeasel;
    void _hiddenWhyClue;
    const publicCard = {
      ...publicCardBase,
      ...(statements ? { statements: statements.map(({ text }) => ({ text })) } : {}),
    };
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
