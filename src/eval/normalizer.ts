const ALLOWED_UNITS = [
  "inches",
  "inch",
  "in",
  "cm",
  "feet",
  "foot",
  "ft",
  "apples",
  "apple",
  "coins",
  "coin",
  "points",
  "point",
  "dollars",
  "dollar",
  "minutes",
  "minute",
  "mins",
  "min",
  "hours",
  "hour",
  "hrs",
  "hr",
  "books",
  "book",
  "cells",
  "cell",
  "goals",
  "goal",
  "pieces",
  "piece",
  "planks",
  "plank",
  "crates",
  "crate",
  "blocks",
  "block",
  "tiles",
  "tile",
  "grams",
  "gram",
  "meters",
  "meter",
  "m",
  "g",
  "more",
  "left",
  "percent",
  "%",
  "$",
];

const FILLER_PREFIXES = [
  "the answer is ",
  "answer is ",
  "it is ",
  "it's ",
  "i think ",
  "equals ",
  "about ",
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const ONES: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const tmp = x % y;
    x = y;
    y = tmp;
  }
  return x || 1;
}

export function stripAllowedUnits(raw: string, extraUnit?: string): string {
  let text = raw.trim().toLowerCase();

  let strippedPrefix = true;
  while (strippedPrefix) {
    strippedPrefix = false;
    for (const prefix of FILLER_PREFIXES) {
      if (text.startsWith(prefix)) {
        text = text.slice(prefix.length).trim();
        strippedPrefix = true;
        break;
      }
    }
  }

  if (text.startsWith("$")) {
    text = text.slice(1).trim();
  }

  let matchedUnit = false;
  if (extraUnit && extraUnit.trim()) {
    const normalizedExtra = extraUnit.trim().toLowerCase();
    const stem =
      normalizedExtra.length > 1 && normalizedExtra.endsWith("s")
        ? normalizedExtra.slice(0, -1)
        : normalizedExtra;
    const extraPattern =
      normalizedExtra === "%"
        ? /\s*%\.?$/i
        : new RegExp(`\\s+${escapeRegExp(stem)}s?\\.?$`, "i");
    if (extraPattern.test(text)) {
      text = text.replace(extraPattern, "").trim();
      matchedUnit = true;
    }
  }

  if (!matchedUnit) {
    for (const unit of ALLOWED_UNITS) {
      if (unit === "$") continue;
      const suffixRegex =
        unit === "%"
          ? /\s*%\.?$/i
          : new RegExp(`\\s+${escapeRegExp(unit)}\\.?$`, "i");
      if (suffixRegex.test(text)) {
        text = text.replace(suffixRegex, "").trim();
        break;
      }
    }
  }

  return text.replace(/\.$/, "").trim();
}

export function parseNumberWord(raw: string): number | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/-/g, " ")
    .replace(/\band\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned === "one hundred" || cleaned === "hundred") return 100;
  if (cleaned in ONES) return ONES[cleaned];
  if (cleaned in TENS) return TENS[cleaned];

  const parts = cleaned.split(" ");
  if (parts.length === 2 && parts[0] in TENS && parts[1] in ONES && ONES[parts[1]] < 10) {
    return TENS[parts[0]] + ONES[parts[1]];
  }

  if (
    parts.length >= 2 &&
    parts[1] === "hundred" &&
    parts[0] in ONES &&
    ONES[parts[0]] >= 1 &&
    ONES[parts[0]] <= 9
  ) {
    const hundreds = ONES[parts[0]] * 100;
    const restParts = parts.slice(2);
    if (restParts.length === 0) return hundreds;
    const rest = restParts.join(" ");
    if (rest in ONES) return hundreds + ONES[rest];
    if (rest in TENS) return hundreds + TENS[rest];
    if (
      restParts.length === 2 &&
      restParts[0] in TENS &&
      restParts[1] in ONES &&
      ONES[restParts[1]] < 10
    ) {
      return hundreds + TENS[restParts[0]] + ONES[restParts[1]];
    }
  }

  return null;
}

export function normalizeNumericAnswer(raw: string, extraUnit?: string): number | null {
  const cleaned = stripAllowedUnits(raw, extraUnit).replace(/,/g, "");
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return parseNumberWord(cleaned);
}

export function normalizeFractionAnswer(
  raw: string,
): { numerator: number; denominator: number; isReduced: boolean } | null {
  const cleaned = stripAllowedUnits(raw).replace(/\s+/g, "");
  const match = cleaned.match(/^(-?\d+)\/(-?\d+)$/);
  if (!match) return null;
  const numerator = Number(match[1]);
  const denominator = Number(match[2]);
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return null;
  }
  const divisor = gcd(numerator, denominator);
  return {
    numerator,
    denominator,
    isReduced: divisor === 1,
  };
}

export function normalizeRemainderAnswer(
  raw: string,
): { quotient: number; remainder: number } | null {
  const cleaned = stripAllowedUnits(raw).toLowerCase();
  const match = cleaned.match(/^(\d+)\s*(?:r|rem|remainder)\s*(\d+)$/i);
  if (!match) return null;
  const quotient = Number(match[1]);
  const remainder = Number(match[2]);
  if (!Number.isFinite(quotient) || !Number.isFinite(remainder) || remainder < 0) {
    return null;
  }
  return { quotient, remainder };
}

export interface DetailedNumericAnswer {
  value: number;
  isPercent: boolean;
  isScientific: boolean;
  exponent?: number;
}

export function normalizeNumericDetailed(
  raw: string,
  extraUnit?: string,
): DetailedNumericAnswer | null {
  const trimmed = raw.trim().replace(/[−–—]/g, "-");
  const hasPercentSymbol = /%\s*$/.test(trimmed) || /\bpercent\s*$/i.test(trimmed);

  // Scientific notation: 3.2e4, 3.2E-3, 3.2 × 10^4, 3.2*10^-3
  const sciStr = stripAllowedUnits(trimmed, extraUnit).replace(/,/g, "").replace(/\s+/g, "");
  const sciMatch = sciStr.match(/^(-?\d+(?:\.\d+)?)(?:e|[*×·]10\^?)\(?([+-]?\d+)\)?$/i);
  if (sciMatch) {
    const mantissa = Number(sciMatch[1]);
    const exp = Number(sciMatch[2]);
    if (Number.isFinite(mantissa) && Number.isInteger(exp) && Math.abs(exp) <= 300) {
      const value = mantissa * Math.pow(10, exp);
      if (Number.isFinite(value)) {
        return { value, isPercent: false, isScientific: true, exponent: exp };
      }
    }
    return null;
  }

  const base = normalizeNumericAnswer(trimmed, extraUnit);
  if (base === null) return null;
  return { value: base, isPercent: hasPercentSymbol, isScientific: false };
}

export function normalizeCoordinateAnswer(raw: string): number[] | null {
  const cleaned = raw
    .trim()
    .replace(/[−–—]/g, "-")
    .replace(/^\(\s*/, "")
    .replace(/\s*\)$/, "");
  if (!cleaned.includes(",")) return null;
  const parts = cleaned.split(",").map((p) => p.trim());
  if (parts.length < 2 || parts.length > 4) return null;

  const coords: number[] = [];
  for (const part of parts) {
    const num = normalizeNumericDetailed(part);
    if (num) {
      coords.push(num.value);
      continue;
    }
    const frac = normalizeFractionAnswer(part);
    if (frac) {
      coords.push(frac.numerator / frac.denominator);
      continue;
    }
    const sqrtMatch = part.match(/^(-?)sqrt\(\s*(\d+(?:\.\d+)?)\s*\)$/i);
    if (sqrtMatch) {
      const v = Math.sqrt(Number(sqrtMatch[2]));
      coords.push(sqrtMatch[1] === "-" ? -v : v);
      continue;
    }
    return null;
  }
  return coords;
}

export interface NormalizedInequality {
  variable: string;
  lower: { value: number; inclusive: boolean } | null;
  upper: { value: number; inclusive: boolean } | null;
  nonBareVariable?: boolean;
}

function flipOp(op: string): "<" | "<=" | ">" | ">=" {
  if (op === "<") return ">";
  if (op === "<=") return ">=";
  if (op === ">") return "<";
  return "<=";
}

export function normalizeInequalityAnswer(raw: string): NormalizedInequality | null {
  const cleaned = raw
    .trim()
    .replace(/[−–—]/g, "-")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/\s+/g, " ");

  // Compound inequality: -2 <= x < 5
  const compoundMatch = cleaned.match(
    /^(-?\d+(?:\.\d+)?)\s*(<=|<)\s*([a-z])\s*(<=|<)\s*(-?\d+(?:\.\d+)?)$/i,
  );
  if (compoundMatch) {
    const low = Number(compoundMatch[1]);
    const lowOp = compoundMatch[2];
    const variable = compoundMatch[3].toLowerCase();
    const highOp = compoundMatch[4];
    const high = Number(compoundMatch[5]);
    if (Number.isFinite(low) && Number.isFinite(high)) {
      return {
        variable,
        lower: { value: low, inclusive: lowOp === "<=" },
        upper: { value: high, inclusive: highOp === "<=" },
      };
    }
  }

  // Single inequality: x > 4 or 4 < x
  const singleMatch = cleaned.match(/^(.+?)\s*(<=|>=|<|>)\s*(.+)$/);
  if (!singleMatch) return null;
  const lhs = singleMatch[1].trim();
  const op = singleMatch[2] as "<" | "<=" | ">" | ">=";
  const rhs = singleMatch[3].trim();

  const lhsVar = /^[a-z]$/i.test(lhs);
  const rhsVar = /^[a-z]$/i.test(rhs);
  const lhsNum = normalizeNumericAnswer(lhs);
  const rhsNum = normalizeNumericAnswer(rhs);

  if (lhsVar && rhsNum !== null) {
    const v = lhs.toLowerCase();
    if (op === ">" || op === ">=") {
      return { variable: v, lower: { value: rhsNum, inclusive: op === ">=" }, upper: null };
    }
    return { variable: v, lower: null, upper: { value: rhsNum, inclusive: op === "<=" } };
  }

  if (rhsVar && lhsNum !== null) {
    const v = rhs.toLowerCase();
    const flipped = flipOp(op);
    if (flipped === ">" || flipped === ">=") {
      return { variable: v, lower: { value: lhsNum, inclusive: flipped === ">=" }, upper: null };
    }
    return { variable: v, lower: null, upper: { value: lhsNum, inclusive: flipped === "<=" } };
  }

  return {
    variable: "",
    lower: null,
    upper: null,
    nonBareVariable: true,
  };
}

export interface NormalizedSolutionSet {
  solutions: number[];
  specialSet?: "empty" | "all_reals";
}

export function normalizeSolutionSetAnswer(raw: string): NormalizedSolutionSet | null {
  const cleaned = raw
    .trim()
    .replace(/[−–—]/g, "-")
    .toLowerCase();
  if (!cleaned) return null;

  if (/^(no solution|none|empty|empty set|∅|\{\s*\})$/.test(cleaned)) {
    return { solutions: [], specialSet: "empty" };
  }
  if (/^(all real numbers|all reals|r|ℝ|\(-∞,\s*∞\))$/.test(cleaned)) {
    return { solutions: [], specialSet: "all_reals" };
  }

  // Handle x = ±3
  const pmMatch = cleaned.match(/^(?:[a-z]\s*=\s*)?(?:±|\+\/-|\+-)\s*(\d+(?:\.\d+)?)$/);
  if (pmMatch) {
    const v = Number(pmMatch[1]);
    if (Number.isFinite(v)) {
      return { solutions: v === 0 ? [0] : [-v, v] };
    }
  }

  const stripped = cleaned
    .replace(/^[a-z]\s*=\s*/i, "")
    .replace(/^\{\s*/, "")
    .replace(/\s*\}$/, "");

  const parts = stripped.split(/\s*(?:,|;|or)\s*/i).filter(Boolean);
  if (parts.length === 0) return null;

  const solutions: number[] = [];
  for (const part of parts) {
    const token = part.replace(/^[a-z]\s*=\s*/i, "").trim();
    const num = normalizeNumericDetailed(token);
    if (num) {
      solutions.push(num.value);
      continue;
    }
    const frac = normalizeFractionAnswer(token);
    if (frac) {
      solutions.push(frac.numerator / frac.denominator);
      continue;
    }
    return null;
  }

  solutions.sort((a, b) => a - b);
  return { solutions };
}
