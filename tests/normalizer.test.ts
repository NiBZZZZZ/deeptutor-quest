import { describe, expect, it } from "vitest";
import { evaluateDeterministic } from "@/eval/deterministic";
import {
  normalizeFractionAnswer,
  normalizeNumericAnswer,
  normalizeRemainderAnswer,
  parseNumberWord,
  stripAllowedUnits,
} from "@/eval/normalizer";

describe("normalizer", () => {
  it("strips allowed trailing units and leading $", () => {
    expect(stripAllowedUnits("42 coins")).toBe("42");
    expect(stripAllowedUnits("15 inches")).toBe("15");
    expect(stripAllowedUnits("$12")).toBe("12");
    expect(stripAllowedUnits("7 apples.")).toBe("7");
  });

  it("parses English number words zero to one hundred", () => {
    expect(parseNumberWord("zero")).toBe(0);
    expect(parseNumberWord("nineteen")).toBe(19);
    expect(parseNumberWord("forty-two")).toBe(42);
    expect(parseNumberWord("one hundred")).toBe(100);
    expect(normalizeNumericAnswer("twenty five coins")).toBe(25);
  });

  it("handles fraction reduction rules", () => {
    const unreduced = normalizeFractionAnswer("2/4");
    expect(unreduced).toEqual({ numerator: 2, denominator: 4, isReduced: false });

    const reduced = normalizeFractionAnswer("1/2");
    expect(reduced).toEqual({ numerator: 1, denominator: 2, isReduced: true });

    const strictVerdict = evaluateDeterministic({
      submitted: "2/4",
      canonical: {
        kind: "fraction",
        value: "1/2",
        numerator: 1,
        denominator: 2,
        allow_unreduced: false,
      },
      staticHints: {
        fraction_unreduced: "Simplify it.",
        default: "Try again.",
      },
    });
    expect(strictVerdict.correct).toBe(false);
    expect(strictVerdict.error_code).toBe("fraction_unreduced");

    const lenientVerdict = evaluateDeterministic({
      submitted: "2/4",
      canonical: {
        kind: "fraction",
        value: "1/2",
        numerator: 1,
        denominator: 2,
        allow_unreduced: true,
      },
      staticHints: { default: "Try again." },
    });
    expect(lenientVerdict.correct).toBe(true);
  });

  it("parses remainder answers", () => {
    expect(normalizeRemainderAnswer("3 R 2")).toEqual({ quotient: 3, remainder: 2 });
    expect(normalizeRemainderAnswer("4 rem 1")).toEqual({ quotient: 4, remainder: 1 });
    expect(normalizeRemainderAnswer("bad input")).toBeNull();
  });
});
