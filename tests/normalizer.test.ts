import { describe, expect, it } from "vitest";
import { evaluateDeterministic } from "@/eval/deterministic";
import {
  normalizeFractionAnswer,
  normalizeNumericAnswer,
  normalizeRemainderAnswer,
} from "@/eval/normalizer";

describe("answer normalizer", () => {
  it("strips allowed units, filler phrases, and normalizes number words up to 999", () => {
    expect(normalizeNumericAnswer("15 inches")).toBe(15);
    expect(normalizeNumericAnswer("35 minutes")).toBe(35);
    expect(normalizeNumericAnswer("12 books")).toBe(12);
    expect(normalizeNumericAnswer("the answer is 24")).toBe(24);
    expect(normalizeNumericAnswer("forty-two")).toBe(42);
    expect(normalizeNumericAnswer("two hundred thirty five")).toBe(235);
    expect(normalizeNumericAnswer("$12")).toBe(12);
  });

  it("enforces per-card fraction reduction rules", () => {
    expect(normalizeFractionAnswer("2/4")).toEqual({
      numerator: 2,
      denominator: 4,
      isReduced: false,
    });

    const unreduced = evaluateDeterministic({
      submitted: "2/4",
      canonical: {
        kind: "fraction",
        value: "1/2",
        numerator: 1,
        denominator: 2,
        allow_unreduced: false,
      },
      staticHints: { default: "Simplify.", fraction_unreduced: "Reduce it." },
    });
    expect(unreduced.correct).toBe(false);
    expect(unreduced.error_code).toBe("fraction_unreduced");
  });

  it("parses and validates remainder formats against divisor", () => {
    expect(normalizeRemainderAnswer("3 r 2")).toEqual({ quotient: 3, remainder: 2 });
    const invalid = evaluateDeterministic({
      submitted: "2 R 5",
      canonical: {
        kind: "remainder",
        value: "3 R 1",
        quotient: 3,
        remainder: 1,
        divisor: 4,
      },
      staticHints: { default: "Check leftovers." },
    });
    expect(invalid.correct).toBe(false);
    expect(invalid.error_code).toBe("remainder_invalid");
  });

  it("detects sign_error and place_value mistakes", () => {
    const signErr = evaluateDeterministic({
      submitted: "23",
      canonical: { kind: "number", value: "13", sign_distractor: 23 },
      staticHints: { default: "Check sign." },
    });
    expect(signErr.error_code).toBe("sign_error");

    const pvErr = evaluateDeterministic({
      submitted: "24",
      canonical: { kind: "number", value: "14" },
      staticHints: { default: "Check tens." },
    });
    expect(pvErr.error_code).toBe("place_value");
  });
});
