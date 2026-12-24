import { describe, expect, it } from "vitest";
import { getAllSkillNodes } from "@/curriculum/registry";
import { leaksCanonicalAnswer } from "@/eval/coach";
import { evaluateDeterministic } from "@/eval/deterministic";
import { TrackBRubricResultSchema } from "@/lib/types";
import { widgetHasDedicatedInput } from "@/lib/widget-helpers";
import { pickNextRecommendedNode } from "@/session/conductor";

describe("audit regression fixes", () => {
  it("TrackBRubricResultSchema accepts null for nullable Gemini fields", () => {
    const parsed = TrackBRubricResultSchema.parse({
      has_claim: true,
      reason_supports_claim: true,
      cites_specific_detail: true,
      addresses_opposing_concern: null,
      matches_audience: null,
      names_source_flaw: null,
      coach_hint: "Great job!",
    });
    expect(parsed.addresses_opposing_concern).toBeUndefined();
    expect(parsed.matches_audience).toBeUndefined();
    expect(parsed.names_source_flaw).toBeUndefined();
  });

  it("evaluateDeterministic uses absolute tolerance and rejects 100x-wrong percent", () => {
    const absCheck = evaluateDeterministic({
      submitted: "30",
      canonical: { kind: "number", value: "25", tolerance: 0.5 },
      staticHints: { default: "Try again." },
    });
    expect(absCheck.correct).toBe(false);

    const pctCheck = evaluateDeterministic({
      submitted: "0.25%",
      canonical: {
        kind: "number",
        value: "0.25",
        format_hint: "percent",
        percent_mode: "decimal_equiv",
        tolerance: 0.005,
      },
      staticHints: { default: "Check decimal vs percent." },
    });
    expect(pctCheck.correct).toBe(false);
    expect(pctCheck.error_code).toBe("percent_decimal_shift");
  });

  it("evaluateDeterministic rejects mismatched inequality variable", () => {
    const verdict = evaluateDeterministic({
      submitted: "y > 4",
      canonical: {
        kind: "inequality",
        value: "x > 4",
        variable: "x",
        lower: { value: 4, inclusive: false },
      },
      staticHints: { default: "Use x." },
    });
    expect(verdict.correct).toBe(false);
    expect(verdict.error_code).toBe("syntax_malformed");
  });

  it("leaksCanonicalAnswer catches negatives, coordinates, and percents", () => {
    expect(leaksCanonicalAnswer("The answer is -12.", "-12")).toBe(true);
    expect(leaksCanonicalAnswer("Check point (3, 4).", "(3, 4)")).toBe(true);
    expect(leaksCanonicalAnswer("That equals 25%.", "25%")).toBe(true);
  });

  it("growth_race without choices does not hide the text input", () => {
    expect(
      widgetHasDedicatedInput({
        kind: "real_world_card",
        variant: "growth_race",
        title: "Real Return",
        prompt: "Compute the real return.",
      }),
    ).toBe(false);
  });

  it("conductor keeps g1-2 learners out of Middle/High School nodes", () => {
    const nodes = getAllSkillNodes();
    const rec = pickNextRecommendedNode({
      arcPhase: "frontier",
      nodes,
      progressMap: new Map(),
      cleanStreak: 5,
      learnerBand: "g1-2",
    });
    const picked = nodes.find((n) => n.id === rec.nodeId);
    expect((picked?.grade_min ?? 1) <= 3).toBe(true);
  });
});
