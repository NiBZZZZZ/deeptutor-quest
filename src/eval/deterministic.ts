import type { CanonicalAnswer, ErrorCode } from "@/lib/types";
import {
  checkExpressionEquivalence,
  isAstFactored,
  isAstSimplified,
} from "./math-ast";
import {
  normalizeCoordinateAnswer,
  normalizeFractionAnswer,
  normalizeInequalityAnswer,
  normalizeNumericDetailed,
  normalizeRemainderAnswer,
  normalizeSolutionSetAnswer,
} from "./normalizer";

export interface DeterministicVerdict {
  correct: boolean;
  error_code: ErrorCode | null;
  canonical_answer: string;
  static_hint: string | null;
}

function approxEq(a: number, b: number, tol: number): boolean {
  return Math.abs(a - b) <= tol;
}

export function evaluateDeterministic(params: {
  submitted: string;
  canonical: CanonicalAnswer;
  staticHints: Partial<Record<ErrorCode, string>> & { default: string };
}): DeterministicVerdict {
  const { submitted, canonical, staticHints } = params;
  const tol = canonical.tolerance ?? 1e-9;

  if (canonical.kind === "number") {
    const expected = Number(canonical.value);
    const detailed = normalizeNumericDetailed(submitted, canonical.unit);
    const actual = detailed?.value ?? null;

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

    if (
      actual !== null &&
      canonical.format_hint === "percent" &&
      canonical.percent_mode === "decimal_equiv"
    ) {
      const asDecimal = detailed?.isPercent ? actual / 100 : actual;
      if (approxEq(asDecimal, expected, tol)) {
        return {
          correct: true,
          error_code: null,
          canonical_answer: canonical.value,
          static_hint: null,
        };
      }
      if (
        approxEq(actual, expected * 100, tol) ||
        approxEq(actual * 100, expected, tol) ||
        (detailed?.isPercent && approxEq(actual, expected, tol))
      ) {
        return {
          correct: false,
          error_code: "percent_decimal_shift",
          canonical_answer: canonical.value,
          static_hint: staticHints.percent_decimal_shift ?? staticHints.default,
        };
      }
      if (detailed?.isPercent) {
        return {
          correct: false,
          error_code: "arithmetic_slip",
          canonical_answer: canonical.value,
          static_hint: staticHints.arithmetic_slip ?? staticHints.default,
        };
      }
    }

    if (actual !== null && approxEq(actual, expected, tol)) {
      return {
        correct: true,
        error_code: null,
        canonical_answer: canonical.value,
        static_hint: null,
      };
    }

    if (
      actual !== null &&
      canonical.format_hint === "percent" &&
      canonical.percent_mode !== "decimal_equiv" &&
      approxEq(actual * 100, expected, tol)
    ) {
      return {
        correct: false,
        error_code: "percent_decimal_shift",
        canonical_answer: canonical.value,
        static_hint: staticHints.percent_decimal_shift ?? staticHints.default,
      };
    }

    if (
      actual !== null &&
      canonical.format_hint === "scientific" &&
      expected !== 0 &&
      Math.abs(Math.abs(Math.log10(Math.abs(actual / expected))) - Math.round(Math.abs(Math.log10(Math.abs(actual / expected))))) < 1e-6 &&
      actual !== expected
    ) {
      return {
        correct: false,
        error_code: "exponent_magnitude",
        canonical_answer: canonical.value,
        static_hint: staticHints.exponent_magnitude ?? staticHints.default,
      };
    }

    const errorCode: ErrorCode =
      actual !== null &&
      (approxEq(actual, -expected, tol) ||
        (canonical.sign_distractor !== undefined &&
          approxEq(actual, canonical.sign_distractor, tol)))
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

  if (canonical.kind === "expression") {
    const check = checkExpressionEquivalence(submitted, canonical.value, {
      variables: canonical.variables,
      tolerance: canonical.tolerance ?? 1e-6,
      domainConstraints: canonical.domain_constraints,
    });
    if (!check.submittedAst) {
      return {
        correct: false,
        error_code: "syntax_malformed",
        canonical_answer: canonical.value,
        static_hint: staticHints.syntax_malformed ?? staticHints.default,
      };
    }
    if (check.equivalent) {
      if (canonical.require_simplified && !isAstSimplified(check.submittedAst)) {
        return {
          correct: false,
          error_code: "unsimplified_form",
          canonical_answer: canonical.value,
          static_hint: staticHints.unsimplified_form ?? staticHints.default,
        };
      }
      if (canonical.require_factored && !isAstFactored(check.submittedAst)) {
        return {
          correct: false,
          error_code: "unfactored_form",
          canonical_answer: canonical.value,
          static_hint: staticHints.unfactored_form ?? staticHints.default,
        };
      }
      return {
        correct: true,
        error_code: null,
        canonical_answer: canonical.value,
        static_hint: null,
      };
    }
    const errorCode: ErrorCode = check.negated ? "sign_error" : "algebra_equivalence";
    return {
      correct: false,
      error_code: errorCode,
      canonical_answer: canonical.value,
      static_hint: staticHints[errorCode] ?? staticHints.default,
    };
  }

  if (canonical.kind === "coordinate") {
    const expected = canonical.coords ?? normalizeCoordinateAnswer(canonical.value);
    const actual = normalizeCoordinateAnswer(submitted);
    if (!actual || !expected || actual.length !== expected.length) {
      return {
        correct: false,
        error_code: "syntax_malformed",
        canonical_answer: canonical.value,
        static_hint: staticHints.syntax_malformed ?? staticHints.default,
      };
    }
    const exactMatch = actual.every((v, i) => approxEq(v, expected[i], tol));
    if (exactMatch) {
      return {
        correct: true,
        error_code: null,
        canonical_answer: canonical.value,
        static_hint: null,
      };
    }
    if (
      actual.length === 2 &&
      approxEq(actual[0], expected[1], tol) &&
      approxEq(actual[1], expected[0], tol)
    ) {
      return {
        correct: false,
        error_code: "coordinate_swapped",
        canonical_answer: canonical.value,
        static_hint: staticHints.coordinate_swapped ?? staticHints.default,
      };
    }
    const isNegated = actual.every((v, i) => approxEq(v, -expected[i], tol));
    const errorCode: ErrorCode = isNegated ? "sign_error" : "arithmetic_slip";
    return {
      correct: false,
      error_code: errorCode,
      canonical_answer: canonical.value,
      static_hint: staticHints[errorCode] ?? staticHints.default,
    };
  }

  if (canonical.kind === "inequality") {
    const parsed = normalizeInequalityAnswer(submitted);
    if (!parsed || parsed.nonBareVariable) {
      return {
        correct: false,
        error_code: "syntax_malformed",
        canonical_answer: canonical.value,
        static_hint: staticHints.syntax_malformed ?? staticHints.default,
      };
    }
    if (
      canonical.variable &&
      parsed.variable &&
      parsed.variable.toLowerCase() !== canonical.variable.toLowerCase()
    ) {
      return {
        correct: false,
        error_code: "syntax_malformed",
        canonical_answer: canonical.value,
        static_hint: staticHints.syntax_malformed ?? staticHints.default,
      };
    }
    const expLower = canonical.lower ?? null;
    const expUpper = canonical.upper ?? null;
    const lowerMatch =
      (!parsed.lower && !expLower) ||
      (!!parsed.lower &&
        !!expLower &&
        approxEq(parsed.lower.value, expLower.value, tol) &&
        parsed.lower.inclusive === expLower.inclusive);
    const upperMatch =
      (!parsed.upper && !expUpper) ||
      (!!parsed.upper &&
        !!expUpper &&
        approxEq(parsed.upper.value, expUpper.value, tol) &&
        parsed.upper.inclusive === expUpper.inclusive);

    if (lowerMatch && upperMatch) {
      return {
        correct: true,
        error_code: null,
        canonical_answer: canonical.value,
        static_hint: null,
      };
    }

    // Mirrored operator: e.g. expected x > 4, got x < 4
    if (
      (expLower && !expUpper && parsed.upper && !parsed.lower && approxEq(parsed.upper.value, expLower.value, tol)) ||
      (expUpper && !expLower && parsed.lower && !parsed.upper && approxEq(parsed.lower.value, expUpper.value, tol))
    ) {
      return {
        correct: false,
        error_code: "inequality_direction",
        canonical_answer: canonical.value,
        static_hint: staticHints.inequality_direction ?? staticHints.default,
      };
    }

    // Boundary inclusive/strict mismatch
    const lowerValMatch = (!parsed.lower && !expLower) || (!!parsed.lower && !!expLower && approxEq(parsed.lower.value, expLower.value, tol));
    const upperValMatch = (!parsed.upper && !expUpper) || (!!parsed.upper && !!expUpper && approxEq(parsed.upper.value, expUpper.value, tol));
    if (lowerValMatch && upperValMatch) {
      return {
        correct: false,
        error_code: "inequality_boundary",
        canonical_answer: canonical.value,
        static_hint: staticHints.inequality_boundary ?? staticHints.default,
      };
    }

    return {
      correct: false,
      error_code: "arithmetic_slip",
      canonical_answer: canonical.value,
      static_hint: staticHints.arithmetic_slip ?? staticHints.default,
    };
  }

  if (canonical.kind === "solution_set") {
    const parsed = normalizeSolutionSetAnswer(submitted);
    if (!parsed) {
      return {
        correct: false,
        error_code: "syntax_malformed",
        canonical_answer: canonical.value,
        static_hint: staticHints.syntax_malformed ?? staticHints.default,
      };
    }
    if (canonical.special_set) {
      if (parsed.specialSet === canonical.special_set) {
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

    if (parsed.specialSet) {
      return {
        correct: false,
        error_code: "arithmetic_slip",
        canonical_answer: canonical.value,
        static_hint: staticHints.arithmetic_slip ?? staticHints.default,
      };
    }

    const expected = [...(canonical.solutions ?? [])].sort((a, b) => a - b);
    const actual = parsed.solutions;

    if (
      actual.length === expected.length &&
      actual.every((v, i) => approxEq(v, expected[i], tol))
    ) {
      return {
        correct: true,
        error_code: null,
        canonical_answer: canonical.value,
        static_hint: null,
      };
    }

    const isSubset =
      actual.length < expected.length &&
      actual.every((av) => expected.some((ev) => approxEq(av, ev, tol)));
    if (isSubset) {
      return {
        correct: false,
        error_code: "missing_solution",
        canonical_answer: canonical.value,
        static_hint: staticHints.missing_solution ?? staticHints.default,
      };
    }

    const isSuperset =
      actual.length > expected.length &&
      expected.every((ev) => actual.some((av) => approxEq(av, ev, tol)));
    if (isSuperset) {
      return {
        correct: false,
        error_code: "extraneous_solution",
        canonical_answer: canonical.value,
        static_hint: staticHints.extraneous_solution ?? staticHints.default,
      };
    }

    const negated = [...expected.map((v) => -v)].sort((a, b) => a - b);
    if (
      actual.length === negated.length &&
      actual.every((v, i) => approxEq(v, negated[i], tol))
    ) {
      return {
        correct: false,
        error_code: "sign_error",
        canonical_answer: canonical.value,
        static_hint: staticHints.sign_error ?? staticHints.default,
      };
    }

    return {
      correct: false,
      error_code: "algebra_equivalence",
      canonical_answer: canonical.value,
      static_hint: staticHints.algebra_equivalence ?? staticHints.default,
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
