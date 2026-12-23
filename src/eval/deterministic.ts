import type { CanonicalAnswer, ErrorCode } from "@/lib/types";
import {
  normalizeFractionAnswer,
  normalizeNumericAnswer,
  normalizeRemainderAnswer,
} from "./normalizer";

export interface DeterministicVerdict {
  correct: boolean;
  error_code: ErrorCode | null;
  canonical_answer: string;
  static_hint: string | null;
}

export function evaluateDeterministic(params: {
  submitted: string;
  canonical: CanonicalAnswer;
  staticHints: Partial<Record<ErrorCode, string>> & { default: string };
}): DeterministicVerdict {
  const { submitted, canonical, staticHints } = params;

  if (canonical.kind === "number") {
    const expected = Number(canonical.value);
    const actual = normalizeNumericAnswer(submitted, canonical.unit);
    if (
      canonical.min_acceptable !== undefined &&
      canonical.max_acceptable !== undefined
    ) {
      if (
        actual !== null &&
        actual >= canonical.min_acceptable &&
        actual <= canonical.max_acceptable
      ) {
        return {
          correct: true,
          error_code: null,
          canonical_answer: canonical.value,
          static_hint: null,
        };
      }
      return {
        correct: false,
        error_code: "estimation_off_scale",
        canonical_answer: canonical.value,
        static_hint: staticHints.estimation_off_scale ?? staticHints.default,
      };
    }
    if (actual !== null && actual === expected) {
      return {
        correct: true,
        error_code: null,
        canonical_answer: canonical.value,
        static_hint: null,
      };
    }
    const errorCode: ErrorCode =
      actual !== null &&
      (actual === -expected ||
        (canonical.sign_distractor !== undefined &&
          actual === canonical.sign_distractor))
        ? "sign_error"
        : actual !== null && Math.abs(actual - expected) === 10
          ? "place_value"
          : "arithmetic_slip";
    return {
      correct: false,
      error_code: errorCode,
      canonical_answer: canonical.value,
      static_hint: staticHints[errorCode] ?? staticHints.default,
    };
  }

  if (canonical.kind === "fraction") {
    const parsed = normalizeFractionAnswer(submitted);
    const expNum = canonical.numerator ?? 0;
    const expDen = canonical.denominator ?? 1;
    if (parsed) {
      const equalValue = parsed.numerator * expDen === parsed.denominator * expNum;
      if (equalValue) {
        if (!canonical.allow_unreduced && !parsed.isReduced) {
          return {
            correct: false,
            error_code: "fraction_unreduced",
            canonical_answer: canonical.value,
            static_hint: staticHints.fraction_unreduced ?? staticHints.default,
          };
        }
        return {
          correct: true,
          error_code: null,
          canonical_answer: canonical.value,
          static_hint: null,
        };
      }
    }
    return {
      correct: false,
      error_code: "fraction_equiv",
      canonical_answer: canonical.value,
      static_hint: staticHints.fraction_equiv ?? staticHints.default,
    };
  }

  if (canonical.kind === "remainder") {
    const parsed = normalizeRemainderAnswer(submitted);
    const expQ = canonical.quotient ?? 0;
    const expR = canonical.remainder ?? 0;
    if (parsed && parsed.quotient === expQ && parsed.remainder === expR) {
      return {
        correct: true,
        error_code: null,
        canonical_answer: canonical.value,
        static_hint: null,
      };
    }
    const errorCode: ErrorCode =
      parsed &&
      canonical.divisor !== undefined &&
      parsed.remainder >= canonical.divisor
        ? "remainder_invalid"
        : "arithmetic_slip";
    return {
      correct: false,
      error_code: errorCode,
      canonical_answer: canonical.value,
      static_hint: staticHints[errorCode] ?? staticHints.default,
    };
  }

  const normalizedChoice = submitted.trim().toLowerCase();
  const expectedChoice = canonical.value.trim().toLowerCase();
  if (normalizedChoice === expectedChoice) {
    return {
      correct: true,
      error_code: null,
      canonical_answer: canonical.value,
      static_hint: null,
    };
  }
  return {
    correct: false,
    error_code: "logic_contradiction",
    canonical_answer: canonical.value,
    static_hint: staticHints.logic_contradiction ?? staticHints.default,
  };
}
