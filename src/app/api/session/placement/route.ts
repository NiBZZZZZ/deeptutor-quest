import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePairedChild } from "@/admin/auth";
import { LOGIC_GENERATORS } from "@/curriculum/generators/logic";
import { MATH_GENERATORS } from "@/curriculum/generators/math";
import skillGraphData from "@/curriculum/skill-graph.json";
import { getTrackBCard } from "@/curriculum/track-b-cards";
import { evaluateDeterministic } from "@/eval/deterministic";
import { getPool } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import {
  addChildXp,
  loadChildProgressMap,
  saveNodeProgress,
} from "@/lib/progress-db";
import type { SkillNode } from "@/lib/types";
import { buildQuestMapView } from "@/session/quest-map";

const NODES = skillGraphData as SkillNode[];
const XP_PLACEMENT = 20;

const PLACEMENT_ITEMS: ReadonlyArray<{ node_id: string; card_seed: string }> = [
  { node_id: "math-add-sub-bar", card_seed: "placement:math-add-sub-bar:v1" },
  { node_id: "math-number-line-jumps", card_seed: "placement:math-number-line-jumps:v1" },
  { node_id: "math-fractions-equiv", card_seed: "placement:math-fractions-equiv:v1" },
  { node_id: "logic-grid-2x2", card_seed: "placement:logic-grid-2x2:v1" },
  { node_id: "read-evidence-tap", card_seed: "tb-r1-bridge" },
  { node_id: "math-balance-scale", card_seed: "placement:math-balance-scale:v1" },
];

const PlacementSubmitSchema = z.object({
  skip: z.boolean().optional(),
  answers: z
    .array(
      z.object({
        node_id: z.string().min(1),
        card_seed: z.string().min(1),
        answer: z.string().max(500),
      }),
    )
    .max(6)
    .optional(),
});

export async function GET() {
  try {
    await requirePairedChild();

    const cards = PLACEMENT_ITEMS.map(({ node_id, card_seed }) => {
      const node = NODES.find((n) => n.id === node_id);
      if (!node) {
        throw new Error(`Missing placement node: ${node_id}`);
      }

      if (node.track === "A") {
        const gen = MATH_GENERATORS[node_id] ?? LOGIC_GENERATORS[node_id];
        const generated = gen(card_seed);
        return {
          node_id: node.id,
          title: node.title,
          domain_tag: node.domain_tag,
          track: node.track,
          card_seed,
          prompt: generated.prompt,
          widget: generated.widget,
        };
      }

      const card = getTrackBCard(node_id, card_seed);
      const publicCard = {
        node_id: card.node_id,
        card_seed: card.card_seed,
        rung: card.rung,
        title: card.title,
        passage: card.passage,
        sentences: card.sentences,
        prompt: card.prompt,
        vocab_hints: card.vocab_hints,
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

    return NextResponse.json({ cards });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    if (isDevMemoryMode()) {
      return NextResponse.json({
        skipped: Boolean(parsed.data.skip),
        score: 0,
        total: PLACEMENT_ITEMS.length,
        mastered_nodes: [],
        unlocked_nodes: [],
        xp: XP_PLACEMENT,
      });
    }

    const pool = getPool();

    if (parsed.data.skip) {
      await pool.query(
        `UPDATE users SET placement_completed_at = now() WHERE id = $1 AND role = 'child'`,
        [childId],
      );
      const progressMap = await loadChildProgressMap(pool, childId);
      const questMap = buildQuestMapView(NODES, progressMap);
      return NextResponse.json({ skipped: true, quest_map: questMap });
    }

    const answersByNode = new Map(
      (parsed.data.answers ?? []).map((entry) => [entry.node_id, entry]),
    );

    const correctNodes = new Set<string>();
    for (const item of PLACEMENT_ITEMS) {
      const submitted = answersByNode.get(item.node_id);
      if (!submitted || submitted.card_seed !== item.card_seed) continue;

      const node = NODES.find((n) => n.id === item.node_id);
      if (!node) continue;

      if (node.track === "A") {
        const gen = MATH_GENERATORS[item.node_id] ?? LOGIC_GENERATORS[item.node_id];
        if (!gen) continue;
        const generated = gen(item.card_seed);
        const verdict = evaluateDeterministic({
          submitted: submitted.answer,
          canonical: generated.answer,
          staticHints: generated.static_hints,
        });
        if (verdict.correct) {
          correctNodes.add(item.node_id);
        }
      } else {
        const card = getTrackBCard(item.node_id, item.card_seed);
        const raw = submitted.answer.trim();
        if (raw !== "" && Number(raw) === card.correct_sentence_index) {
          correctNodes.add(item.node_id);
        }
      }
    }

    const prevProgressMap = await loadChildProgressMap(pool, childId);
    const prevUnlocked = new Set(
      buildQuestMapView(NODES, prevProgressMap)
        .filter((n) => n.status !== "locked")
        .map((n) => n.id),
    );

    const masteredNodes: string[] = [];

    if (
      correctNodes.has("math-add-sub-bar") &&
      (correctNodes.has("math-number-line-jumps") ||
        correctNodes.has("math-fractions-equiv"))
    ) {
      await saveNodeProgress({
        pool,
        childId,
        nodeId: "math-add-sub-bar",
        state: {
          status: "mastered",
          streak: 3,
          consecutiveFailures: 0,
          bossDueAt: null,
          gapFlag: false,
        },
        evaluatorTag: "deterministic",
      });
      masteredNodes.push("math-add-sub-bar");
    }

    if (
      correctNodes.has("math-number-line-jumps") &&
      correctNodes.has("math-balance-scale")
    ) {
      await saveNodeProgress({
        pool,
        childId,
        nodeId: "math-number-line-jumps",
        state: {
          status: "mastered",
          streak: 3,
          consecutiveFailures: 0,
          bossDueAt: null,
          gapFlag: false,
        },
        evaluatorTag: "deterministic",
      });
      masteredNodes.push("math-number-line-jumps");
    } else if (correctNodes.has("math-number-line-jumps")) {
      await saveNodeProgress({
        pool,
        childId,
        nodeId: "math-number-line-jumps",
        state: {
          status: "practicing",
          streak: 2,
          consecutiveFailures: 0,
          bossDueAt: null,
          gapFlag: false,
        },
        evaluatorTag: "deterministic",
      });
    }

    if (correctNodes.has("math-fractions-equiv")) {
      await saveNodeProgress({
        pool,
        childId,
        nodeId: "math-fractions-equiv",
        state: {
          status: "practicing",
          streak: 2,
          consecutiveFailures: 0,
          bossDueAt: null,
          gapFlag: false,
        },
        evaluatorTag: "deterministic",
      });
    }

    if (correctNodes.has("logic-grid-2x2")) {
      await saveNodeProgress({
        pool,
        childId,
        nodeId: "logic-grid-2x2",
        state: {
          status: "mastered",
          streak: 3,
          consecutiveFailures: 0,
          bossDueAt: null,
          gapFlag: false,
        },
        evaluatorTag: "deterministic",
      });
      masteredNodes.push("logic-grid-2x2");
    }

    if (correctNodes.has("read-evidence-tap")) {
      await saveNodeProgress({
        pool,
        childId,
        nodeId: "read-evidence-tap",
        state: {
          status: "mastered",
          streak: 3,
          consecutiveFailures: 0,
          bossDueAt: null,
          gapFlag: false,
        },
        evaluatorTag: "deterministic",
      });
      masteredNodes.push("read-evidence-tap");
    }

    if (correctNodes.has("math-balance-scale")) {
      await saveNodeProgress({
        pool,
        childId,
        nodeId: "math-balance-scale",
        state: {
          status: "practicing",
          streak: 2,
          consecutiveFailures: 0,
          bossDueAt: null,
          gapFlag: false,
        },
        evaluatorTag: "deterministic",
      });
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
    const questMap = buildQuestMapView(NODES, progressMap);
    const unlockedNodes = questMap
      .filter((n) => n.status !== "locked" && !prevUnlocked.has(n.id))
      .map((n) => n.id);

    return NextResponse.json({
      score: correctNodes.size,
      total: PLACEMENT_ITEMS.length,
      mastered_nodes: masteredNodes,
      unlocked_nodes: unlockedNodes,
      xp,
      quest_map: questMap,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
