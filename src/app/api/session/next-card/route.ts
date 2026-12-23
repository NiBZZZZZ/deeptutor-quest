import { NextRequest, NextResponse } from "next/server";
import { requirePairedChild } from "@/admin/auth";
import skillGraphData from "@/curriculum/skill-graph.json";
import { LOGIC_GENERATORS } from "@/curriculum/generators/logic";
import { MATH_GENERATORS } from "@/curriculum/generators/math";
import { REAL_WORLD_GENERATORS } from "@/curriculum/generators/real-world";
import { ROBOT_GENERATORS } from "@/curriculum/generators/robot";
import { getTrackBCard } from "@/curriculum/track-b-cards";
import type { SkillNode } from "@/lib/types";

const NODES = skillGraphData as SkillNode[];
const TRACK_A_GENERATORS = {
  ...MATH_GENERATORS,
  ...LOGIC_GENERATORS,
  ...REAL_WORLD_GENERATORS,
  ...ROBOT_GENERATORS,
};

export async function GET(req: NextRequest) {
  try {
    await requirePairedChild();
    const requestedNodeId = req.nextUrl.searchParams.get("node_id");
    const prevSeed = req.nextUrl.searchParams.get("prev_seed") ?? undefined;
    const tierParam = req.nextUrl.searchParams.get("tier");
    const isBoss = req.nextUrl.searchParams.get("boss") === "true";
    const tier: 1 | 2 | 3 =
      tierParam === "1" || tierParam === "2" || tierParam === "3"
        ? (Number(tierParam) as 1 | 2 | 3)
        : isBoss
          ? 2
          : 1;
    const node =
      NODES.find((n) => n.id === requestedNodeId) ??
      NODES.find((n) => n.prerequisite_ids.length === 0) ??
      NODES[0];

    const seed = `${node.id}:t${tier}:${Date.now()}`;

    if (node.track === "A") {
      const gen = TRACK_A_GENERATORS[node.id];
      if (!gen) {
        return NextResponse.json({ error: "Generator not found" }, { status: 404 });
      }
      const generated = gen(seed, tier);
      return NextResponse.json({
        track: "A",
        node,
        card_seed: generated.card_seed,
        prompt: generated.prompt,
        widget: generated.widget,
        vocab_hints: generated.vocab_hints,
      });
    }

    const card = getTrackBCard(node.id, seed, prevSeed);
    const { correct_sentence_index: _hidden, ...publicCard } = card;
    void _hidden;
    return NextResponse.json({
      track: "B",
      node,
      card_seed: card.card_seed,
      card: publicCard,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
