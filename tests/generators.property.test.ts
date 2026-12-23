import { describe, expect, it } from "vitest";
import skillGraphData from "@/curriculum/skill-graph.json";
import { LOGIC_GENERATORS } from "@/curriculum/generators/logic";
import { MATH_GENERATORS } from "@/curriculum/generators/math";
import { REAL_WORLD_GENERATORS } from "@/curriculum/generators/real-world";
import { ROBOT_GENERATORS } from "@/curriculum/generators/robot";
import { getTrackBCard, TRACK_B_CARDS } from "@/curriculum/track-b-cards";
import { evaluateDeterministic } from "@/eval/deterministic";
import type { SkillNode } from "@/lib/types";

const ALL_GENERATORS = {
  ...MATH_GENERATORS,
  ...LOGIC_GENERATORS,
  ...REAL_WORLD_GENERATORS,
  ...ROBOT_GENERATORS,
};

describe("Track A generators property tests (500 seeds each)", () => {
  for (const [nodeId, generator] of Object.entries(ALL_GENERATORS)) {
    it(`${nodeId}: produces valid, solvable outputs across 500 seeds`, () => {
      const uniqueAnswers = new Set<string>();
      const uniquePrompts = new Set<string>();
      for (let i = 0; i < 500; i += 1) {
        const seed = `${nodeId}:seed:${i}`;
        const out = generator(seed);
        uniqueAnswers.add(out.answer.value);
        uniquePrompts.add(out.prompt);

        expect(out.node_id).toBe(nodeId);
        expect(out.card_seed).toBe(seed);
        expect(out.prompt.length).toBeGreaterThan(5);
        expect(out.vocab_hints.length).toBeGreaterThan(0);
        expect(out.static_hints.default.length).toBeGreaterThan(5);

        if (out.answer.kind === "number") {
          const val = Number(out.answer.value);
          expect(Number.isNaN(val)).toBe(false);
          expect(Number.isFinite(val)).toBe(true);
        }

        if (out.answer.kind === "fraction") {
          expect(out.answer.denominator).toBeGreaterThan(0);
          expect(out.answer.numerator).toBeGreaterThanOrEqual(0);
        }

        if (out.answer.kind === "remainder") {
          expect(out.answer.quotient).toBeGreaterThanOrEqual(0);
          expect(out.answer.remainder).toBeGreaterThanOrEqual(0);
        }

        // Ensure number_line_bar never leaks the unknown answer.
        if (out.widget.kind === "number_line_bar") {
          if (out.answer.value === String(out.widget.max)) {
            expect(out.widget.hide_max_label).toBe(true);
          }
          if (nodeId === "math-add-sub-bar" && out.widget.hide_max_label === false) {
            expect(out.widget.hidden_segment_index).toBe(1);
          }
        }

        // Canonical answer must pass deterministic verification.
        const verdict = evaluateDeterministic({
          submitted: out.answer.value,
          canonical: out.answer,
          staticHints: out.static_hints,
        });
        expect(verdict.correct).toBe(true);
        expect(verdict.error_code).toBeNull();
      }

      if (nodeId === "logic-grid-2x2" || nodeId === "logic-grid-3x3") {
        expect(uniqueAnswers.size).toBeGreaterThanOrEqual(4);
        expect(uniquePrompts.size).toBeGreaterThanOrEqual(10);
      }
    });
  }

  it("covers every skill_node in skill-graph.json with a generator or >= 4 Track B cards", () => {
    const nodes = skillGraphData as SkillNode[];
    expect(nodes.length).toBe(17);

    for (const node of nodes) {
      if (node.track === "A") {
        expect(ALL_GENERATORS[node.id]).toBeDefined();
      } else {
        const cards = TRACK_B_CARDS.filter((c) => c.node_id === node.id);
        expect(cards.length).toBeGreaterThanOrEqual(4);
        const prevSeed = cards[0].card_seed;
        for (let i = 0; i < 25; i += 1) {
          const next = getTrackBCard(node.id, `${node.id}:rot:${i}`, prevSeed);
          expect(next.card_seed).not.toBe(prevSeed);
        }
      }
    }
  });
});
