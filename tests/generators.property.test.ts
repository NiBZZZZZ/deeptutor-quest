import { describe, expect, it } from "vitest";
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
import { evaluateDeterministic } from "@/eval/deterministic";
import type { SkillNode } from "@/lib/types";

const ALL_GENERATORS = {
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

describe("Track A generators property tests (500 seeds across Tiers 1-3)", () => {
  for (const [nodeId, generator] of Object.entries(ALL_GENERATORS)) {
    it(`${nodeId}: produces valid, solvable outputs with walkthrough steps`, () => {
      const uniqueAnswers = new Set<string>();
      const uniquePrompts = new Set<string>();
      for (let i = 0; i < 500; i += 1) {
        const tier = ((i % 3) + 1) as 1 | 2 | 3;
        const seed = `${nodeId}:t${tier}:seed:${i}`;
        const out = generator(seed, tier);
        uniqueAnswers.add(out.answer.value);
        uniquePrompts.add(out.prompt);

        expect(out.node_id).toBe(nodeId);
        expect(out.card_seed).toBe(seed);
        expect(out.prompt.length).toBeGreaterThan(5);
        expect(out.vocab_hints.length).toBeGreaterThan(0);
        expect(out.static_hints.default.length).toBeGreaterThan(5);
        expect(out.walkthrough_steps?.length ?? 0).toBeGreaterThanOrEqual(2);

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
          expect(out.answer.divisor).toBeGreaterThan(0);
          expect(out.answer.remainder!).toBeLessThan(out.answer.divisor!);
        }

        if (out.widget.kind === "number_line_bar") {
          if (nodeId === "logic-sequence-rule") {
            expect(out.widget.sequence_labels?.length).toBeGreaterThanOrEqual(4);
          } else if (out.answer.value === String(out.widget.max)) {
            expect(out.widget.hide_max_label).toBe(true);
          }
          if (nodeId === "math-add-sub-bar" && out.widget.hide_max_label === false) {
            expect(out.widget.hidden_segment_index).toBe(1);
          }
        }

        if (out.widget.kind === "real_world_card" && out.widget.variant === "time") {
          if (out.widget.unknown_slot === "duration") {
            expect(out.widget.end_time).toBeDefined();
            expect(out.widget.duration_minutes).toBeUndefined();
          } else if (out.widget.unknown_slot === "remaining") {
            expect(out.widget.target_time).toBeDefined();
            expect(out.widget.duration_minutes).toBeGreaterThan(0);
          }
        }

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

  it("generates solvable Rookie Bot cards across common error codes", () => {
    const errorCodes = [
      "remainder_invalid",
      "sign_error",
      "fraction_unreduced",
      "place_value",
      "unit_price_trap",
      "bottleneck_miss",
      "logic_contradiction",
    ] as const;
    for (const code of errorCodes) {
      const card = generateRookieBotCard("math-add-sub-bar", `rb:${code}`, code);
      expect(card.widget.kind).toBe("rookie_bot");
      const verdict = evaluateDeterministic({
        submitted: card.answer.value,
        canonical: card.answer,
        staticHints: card.static_hints,
      });
      expect(verdict.correct).toBe(true);
    }
  });

  it("covers all 50 skill_nodes with generators or >= 5 varied Track B cards", () => {
    const nodes = skillGraphData as SkillNode[];
    expect(nodes.length).toBe(50);

    for (const node of nodes) {
      if (node.track === "A") {
        expect(ALL_GENERATORS[node.id]).toBeDefined();
      } else {
        const cards = TRACK_B_CARDS.filter((c) => c.node_id === node.id);
        expect(cards.length).toBeGreaterThanOrEqual(5);
        for (const card of cards) {
          expect(card.sentences.join(" ")).toBe(card.passage);
        }
        const prevSeed = cards[0].card_seed;
        for (let i = 0; i < 25; i += 1) {
          const next = getTrackBCard(node.id, `${node.id}:rot:${i}`, prevSeed);
          expect(next.card_seed).not.toBe(prevSeed);
        }
      }
    }
  });
});
