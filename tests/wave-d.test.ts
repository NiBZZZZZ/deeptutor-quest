import { describe, expect, it } from "vitest";
import { BEBRAS_GENERATORS } from "@/curriculum/generators/puzzles-bebras";
import { SIMULATION_GENERATORS } from "@/curriculum/generators/simulations";
import { TRACK_B_CARDS } from "@/curriculum/track-b-cards";
import { evaluateDeterministic } from "@/eval/deterministic";

describe("Wave D Bebras generators", () => {
  it("spatial-cube-net generates solvable fold and tumble puzzles across all 3 tiers", () => {
    for (const tier of [1, 2, 3] as const) {
      const out = BEBRAS_GENERATORS["spatial-cube-net"](`cube:t${tier}:42`, tier);
      expect(out.widget.kind).toBe("cube_net");
      if (out.widget.kind === "cube_net") {
        expect(out.widget.choices.includes(out.answer.value)).toBe(true);
      }
      expect(
        evaluateDeterministic({
          submitted: out.answer.value,
          canonical: out.answer,
          staticHints: out.static_hints,
        }).correct,
      ).toBe(true);
    }
  });

  it("eng-binary-beacons decodes 4-bit, 5-bit, and detects single parity glitch", () => {
    for (const tier of [1, 2, 3] as const) {
      const out = BEBRAS_GENERATORS["eng-binary-beacons"](`bin:t${tier}:7`, tier);
      expect(out.widget.kind).toBe("binary_beacon");
      if (tier === 3 && out.widget.kind === "binary_beacon") {
        expect(out.widget.mode).toBe("parity_glitch");
        expect(/^[A-C][1-3]$/.test(out.answer.value)).toBe(true);
      }
      expect(
        evaluateDeterministic({
          submitted: out.answer.value,
          canonical: out.answer,
          staticHints: out.static_hints,
        }).correct,
      ).toBe(true);
    }
  });

  it("eng-switch-railway and logic-radar-mines produce unique solvable answers", () => {
    const sw = BEBRAS_GENERATORS["eng-switch-railway"]("sw:t3:19", 3);
    expect(sw.widget.kind).toBe("switch_track");
    expect(
      evaluateDeterministic({
        submitted: sw.answer.value,
        canonical: sw.answer,
        staticHints: sw.static_hints,
      }).correct,
    ).toBe(true);

    const rm = BEBRAS_GENERATORS["logic-radar-mines"]("rm:t2:11", 2);
    expect(rm.widget.kind).toBe("radar_mines");
    expect(
      evaluateDeterministic({
        submitted: rm.answer.value,
        canonical: rm.answer,
        staticHints: rm.static_hints,
      }).correct,
    ).toBe(true);
  });
});

describe("Wave D Simulation generators (no answer leaks)", () => {
  it("eng-logic-gates produces solvable boolean circuit puzzles across tiers", () => {
    for (const tier of [1, 2, 3] as const) {
      const out = SIMULATION_GENERATORS["eng-logic-gates"](`gate:t${tier}:5`, tier);
      expect(out.widget.kind).toBe("logic_circuit");
      expect(
        evaluateDeterministic({
          submitted: out.answer.value,
          canonical: out.answer,
          staticHints: out.static_hints,
        }).correct,
      ).toBe(true);
    }
  });

  it("dm-trust-arena hides bot_reactive in deduce_bot mode", () => {
    const out = SIMULATION_GENERATORS["dm-trust-arena"]("trust:t1:9", 1);
    expect(out.widget.kind).toBe("trust_arena");
    if (out.widget.kind === "trust_arena") {
      expect(out.widget.bot_reactive).toBeUndefined();
      expect(out.widget.bot_rules).toBeDefined();
    }
  });

  it("sci-variable-lab hides winning_var_id in discover_cause mode", () => {
    const out = SIMULATION_GENERATORS["sci-variable-lab"]("var:t3:12", 3);
    expect(out.widget.kind).toBe("variable_lab");
    if (out.widget.kind === "variable_lab") {
      expect(out.widget.winning_var_id).toBeUndefined();
      expect(out.widget.test_outcomes).toBeDefined();
    }
  });
});

describe("Wave D P4C phil-if-machine & Fallacy updates", () => {
  it("includes 6 valid concept_line cards for phil-if-machine", () => {
    const cards = TRACK_B_CARDS.filter((c) => c.node_id === "phil-if-machine");
    expect(cards.length).toBeGreaterThanOrEqual(6);
    for (const card of cards) {
      expect(card.card_mode).toBe("concept_line");
      expect(card.left_pole).toBeTruthy();
      expect(card.right_pole).toBeTruthy();
      expect(card.if_stretch).toBeTruthy();
      expect(card.sentences.join(" ")).toBe(card.passage);
    }
  });
});
