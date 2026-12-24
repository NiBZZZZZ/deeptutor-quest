import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePairedChild } from "@/admin/auth";
import {
  getAllSkillNodes,
  getTrackAGenerator,
  getTrackBCardFromRegistry,
} from "@/curriculum/registry";
import { evaluateDeterministic } from "@/eval/deterministic";
import { getPool } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import {
  addChildXp,
  getChildProfile,
  loadChildProgressMap,
  saveNodeProgress,
} from "@/lib/progress-db";
import { sanitizePublicWidget } from "@/lib/widget-helpers";
import { gradeBandRange, type GradeBand, type SkillNode } from "@/lib/types";
import { buildQuestMapView } from "@/session/quest-map";

const XP_PLACEMENT = 20;
const VALID_GRADE_BANDS = new Set<GradeBand>(["g1-2", "g3-5", "g6-8", "g9-12"]);

function parseGradeBand(raw: string | null): GradeBand | null {
  if (raw && VALID_GRADE_BANDS.has(raw as GradeBand)) {
    return raw as GradeBand;
  }
  return null;
}

function selectPlacementNodes(nodes: SkillNode[], band: GradeBand): SkillNode[] {
  const [bandMin, bandMax] = gradeBandRange(band);

  // Prefer nodes explicitly marked as placement_anchor within the learner's band
  const inBandAnchors = nodes.filter(
    (n) =>
      n.placement_anchor &&
      (n.grade_min ?? 1) <= bandMax &&
      (n.grade_max ?? 5) >= bandMin,
  );
  if (inBandAnchors.length >= 5) {
    return [...inBandAnchors]
      .sort((a, b) => a.difficulty_band - b.difficulty_band)
      .slice(0, 5);
  }

  // Otherwise gather in-band nodes across strands (Track A quant/reasoning + Track B literacy)
  const inBand = nodes.filter(
    (n) => (n.grade_min ?? 1) <= bandMax && (n.grade_max ?? 5) >= bandMin,
  );
  const pool = inBand.length >= 5 ? inBand : nodes;

  const chosen: SkillNode[] = [];
  const chosenIds = new Set<string>();
  const addNode = (node: SkillNode | undefined) => {
    if (node && !chosenIds.has(node.id) && chosen.length < 5) {
      chosen.push(node);
      chosenIds.add(node.id);
    }
  };

  for (const anchor of inBandAnchors) addNode(anchor);

  const trackA = [...pool]
    .filter((n) => n.track === "A" && Boolean(getTrackAGenerator(n.id)))
    .sort((a, b) => a.difficulty_band - b.difficulty_band);
  const trackB = [...pool]
    .filter((n) => n.track === "B")
    .sort((a, b) => a.difficulty_band - b.difficulty_band);

  // Spread picks across low/mid/high difficulty within the band
  if (trackA.length > 0) addNode(trackA[0]);
  if (trackA.length > 2) addNode(trackA[Math.floor(trackA.length / 2)]);
  if (trackB.length > 0) addNode(trackB[0]);
  if (trackA.length > 1) addNode(trackA[trackA.length - 1]);
  for (const n of trackA) addNode(n);
  for (const n of trackB) addNode(n);

  return chosen.sort((a, b) => a.difficulty_band - b.difficulty_band).slice(0, 5);
}

function defaultCardSeed(node: SkillNode, band: GradeBand): string {
  return `placement:${band}:${node.id}:v1`;
}

const PlacementSubmitSchema = z.object({
  skip: z.boolean().optional(),
  band: z.enum(["g1-2", "g3-5", "g6-8", "g9-12"]).optional(),
  answers: z
    .array(
      z.object({
        node_id: z.string().min(1),
        card_seed: z.string().min(1),
        answer: z.string().max(500),
      }),
    )
    .max(10)
    .optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { childId } = await requirePairedChild();
    const queryBand = parseGradeBand(req.nextUrl.searchParams.get("band"));

    let learnerBand: GradeBand = queryBand ?? "g3-5";
    if (!queryBand && !isDevMemoryMode()) {
      const pool = getPool();
      const child = await getChildProfile(pool, childId);
      if (child?.grade_band) learnerBand = child.grade_band;
    }

    const nodes = getAllSkillNodes();
    const placementNodes = selectPlacementNodes(nodes, learnerBand);

    const cards = placementNodes.map((node) => {
      const card_seed = defaultCardSeed(node, learnerBand);

      if (node.track === "A") {
        const gen = getTrackAGenerator(node.id);
        if (!gen) {
          throw new Error(`Missing placement generator for node: ${node.id}`);
        }
        const generated = gen(card_seed);
        return {
          node_id: node.id,
          title: node.title,
          domain_tag: node.domain_tag,
          track: node.track,
          card_seed,
          prompt: generated.prompt,
          widget: sanitizePublicWidget(generated.widget),
        };
      }

      const card = getTrackBCardFromRegistry(node.id, card_seed);
      if (!card) {
        throw new Error(`Missing placement Track B card: ${node.id}`);
      }
      const publicCard = {
        node_id: card.node_id,
        card_seed: card.card_seed,
        rung: card.rung,
        title: card.title,
        passage: card.passage,
        sentences: card.sentences,
        prompt: card.prompt,
        vocab_hints: card.vocab_hints,
        ...(card.card_mode ? { card_mode: card.card_mode } : {}),
        ...(card.source_log ? { source_log: card.source_log } : {}),
        ...(card.statements
          ? { statements: card.statements.map(({ text }) => ({ text })) }
          : {}),
        ...(card.weasel_options ? { weasel_options: card.weasel_options } : {}),
        ...(card.steelman_choices ? { steelman_choices: card.steelman_choices } : {}),
        ...(card.audience_a ? { audience_a: card.audience_a } : {}),
        ...(card.audience_b ? { audience_b: card.audience_b } : {}),
        ...(card.left_pole ? { left_pole: card.left_pole } : {}),
        ...(card.right_pole ? { right_pole: card.right_pole } : {}),
        ...(card.if_stretch ? { if_stretch: card.if_stretch } : {}),
      };
      return {
        node_id: node.id,
        title: node.title,
        domain_tag: node.domain_tag,
        track: node.track,
        card_seed: card.card_seed,
        prompt: card.prompt,
        card: publicCard,
      };
    });

    return NextResponse.json({ band: learnerBand, cards });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { childId } = await requirePairedChild();
    const body = await req.json();
    const parsed = PlacementSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid placement submission", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const nodes = getAllSkillNodes();
    const nodeById = new Map(nodes.map((n) => [n.id, n]));

    if (isDevMemoryMode()) {
      return NextResponse.json({
        skipped: Boolean(parsed.data.skip),
        score: 0,
        total: parsed.data.answers?.length ?? 0,
        mastered_nodes: [],
        unlocked_nodes: [],
        xp: XP_PLACEMENT,
      });
    }

    const pool = getPool();
    const child = await getChildProfile(pool, childId);
    const learnerBand: GradeBand =
      parsed.data.band ?? child?.grade_band ?? "g3-5";

    if (parsed.data.skip) {
      await pool.query(
        `UPDATE users SET placement_completed_at = now() WHERE id = $1 AND role = 'child'`,
        [childId],
      );
      const progressMap = await loadChildProgressMap(pool, childId);
      const questMap = buildQuestMapView(nodes, progressMap, new Date(), learnerBand);
      return NextResponse.json({ skipped: true, quest_map: questMap });
    }

    const answers = parsed.data.answers ?? [];
    const correctNodes = new Set<string>();
    let placedLevel = 0;

    for (const submitted of answers) {
      const node = nodeById.get(submitted.node_id);
      if (!node) continue;

      if (node.track === "A") {
        const gen = getTrackAGenerator(node.id);
        if (!gen) continue;
        const generated = gen(submitted.card_seed);
        const verdict = evaluateDeterministic({
          submitted: submitted.answer,
          canonical: generated.answer,
          staticHints: generated.static_hints,
        });
        if (verdict.correct) {
          correctNodes.add(node.id);
          if (node.difficulty_band > placedLevel) {
            placedLevel = node.difficulty_band;
          }
        }
      } else {
        const card = getTrackBCardFromRegistry(node.id, submitted.card_seed);
        if (!card) continue;
        const raw = submitted.answer.trim();
        const isCorrectTrackB =
          raw !== "" &&
          (card.correct_sentence_index !== undefined
            ? Number(raw) === card.correct_sentence_index
            : raw.length >= 20 ||
              (raw.length >= 12 &&
                /\b(because|since|clue|shows|prove|evidence|better|safer)\b/i.test(raw)));
        if (isCorrectTrackB) {
          correctNodes.add(node.id);
          if (node.difficulty_band > placedLevel) {
            placedLevel = node.difficulty_band;
          }
        }
      }
    }

    const prevProgressMap = await loadChildProgressMap(pool, childId);
    const prevUnlocked = new Set(
      buildQuestMapView(nodes, prevProgressMap, new Date(), learnerBand)
        .filter((n) => n.status !== "locked")
        .map((n) => n.id),
    );

    const masteredNodes: string[] = [];
    const masteredSet = new Set<string>();
    const backPropReviewAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    // 1. Mark directly answered correct placement nodes as practicing (or mastered if below top)
    for (const nodeId of correctNodes) {
      const node = nodeById.get(nodeId);
      if (!node) continue;
      if (node.difficulty_band <= placedLevel - 1) {
        await saveNodeProgress({
          pool,
          childId,
          nodeId,
          state: {
            status: "mastered",
            streak: 3,
            consecutiveFailures: 0,
            bossDueAt: null,
            gapFlag: false,
            stabilityDays: 14,
            nextReviewAt: backPropReviewAt,
          },
          evaluatorTag: node.evaluator_type,
        });
        masteredNodes.push(nodeId);
        masteredSet.add(nodeId);
      } else {
        await saveNodeProgress({
          pool,
          childId,
          nodeId,
          state: {
            status: "practicing",
            streak: 2,
            consecutiveFailures: 0,
            bossDueAt: null,
            gapFlag: false,
          },
          evaluatorTag: node.evaluator_type,
        });
      }
    }

    // 2. Topological back-propagation across all nodes:
    //    any node with difficulty_band <= placedLevel - 2 is mastered with stabilityDays: 14.
    if (placedLevel >= 3) {
      const backPropThreshold = placedLevel - 2;
      for (const node of nodes) {
        if (masteredSet.has(node.id)) continue;
        if (node.difficulty_band > backPropThreshold) continue;
        const existing = prevProgressMap.get(node.id);
        if (existing?.status === "mastered") continue;

        await saveNodeProgress({
          pool,
          childId,
          nodeId: node.id,
          state: {
            status: "mastered",
            streak: 3,
            consecutiveFailures: 0,
            bossDueAt: null,
            gapFlag: false,
            stabilityDays: 14,
            nextReviewAt: backPropReviewAt,
          },
          evaluatorTag: node.evaluator_type,
        });
        masteredNodes.push(node.id);
        masteredSet.add(node.id);
      }
    }

    const marked = await pool.query<{ xp: number }>(
      `UPDATE users
       SET placement_completed_at = now()
       WHERE id = $1 AND role = 'child' AND placement_completed_at IS NULL
       RETURNING xp`,
      [childId],
    );

    let xp: number;
    if (marked.rowCount && marked.rowCount > 0) {
      xp = await addChildXp(pool, childId, XP_PLACEMENT);
    } else {
      const existing = await pool.query<{ xp: number }>(
        `SELECT xp FROM users WHERE id = $1 AND role = 'child' LIMIT 1`,
        [childId],
      );
      xp = existing.rows[0]?.xp ?? 0;
    }

    const progressMap = await loadChildProgressMap(pool, childId);
    const questMap = buildQuestMapView(nodes, progressMap, new Date(), learnerBand);
    const unlockedNodes = questMap
      .filter((n) => n.status !== "locked" && !prevUnlocked.has(n.id))
      .map((n) => ({ id: n.id, title: n.title }));

    return NextResponse.json({
      band: learnerBand,
      placed_level: placedLevel,
      score: correctNodes.size,
      total: answers.length,
      mastered_nodes: masteredNodes,
      unlocked_nodes: unlockedNodes,
      xp,
      quest_map: questMap,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
