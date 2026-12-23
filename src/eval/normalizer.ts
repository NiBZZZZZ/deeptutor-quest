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
