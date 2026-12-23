const ALLOWED_UNITS = [
  "inches",
  "inch",
  "in",
  "cm",
  "m",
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
  "$",
];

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

export function stripAllowedUnits(raw: string): string {
  let text = raw.trim().toLowerCase();
  if (text.startsWith("$")) {
    text = text.slice(1).trim();
  }
  for (const unit of ALLOWED_UNITS) {
    if (unit === "$") continue;
    const suffixRegex = new RegExp(`\\s+${unit}\\.?$`, "i");
    if (suffixRegex.test(text)) {
      text = text.replace(suffixRegex, "").trim();
      break;
    }
  }
  return text.replace(/\.$/, "").trim();
}

export function parseNumberWord(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase().replace(/-/g, " ").replace(/\s+/g, " ");
  if (cleaned === "one hundred" || cleaned === "hundred") return 100;
  if (cleaned in ONES) return ONES[cleaned];
  if (cleaned in TENS) return TENS[cleaned];

  const parts = cleaned.split(" ");
  if (parts.length === 2 && parts[0] in TENS && parts[1] in ONES && ONES[parts[1]] < 10) {
    return TENS[parts[0]] + ONES[parts[1]];
  }
  return null;
}

export function normalizeNumericAnswer(raw: string): number | null {
  const cleaned = stripAllowedUnits(raw).replace(/,/g, "");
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
