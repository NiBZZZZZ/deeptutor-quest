import type { GeneratorOutput } from "@/lib/types";
import { createRng, randInt } from "./prng";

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

export function generateMathBarModel(cardSeed: string): GeneratorOutput {
  const rng = createRng(cardSeed);
  const partA = randInt(rng, 5, 30);
  const partB = randInt(rng, 5, 30);
  const total = partA + partB;
  const findTotal = rng() < 0.5;

  if (findTotal) {
    return {
      node_id: "math-add-sub-bar",
      card_seed: cardSeed,
      prompt: `A bridge uses ${partA} wood planks and ${partB} stone blocks. How many pieces in total?`,
      widget: {
        kind: "number_line_bar",
        min: 0,
        max: total,
        step: 10,
        segments: [partA, partB],
        prompt: "Combine both bar segments to find the total.",
        hide_max_label: true,
      },
      answer: { kind: "number", value: String(total) },
      vocab_hints: ["total", "part", "plus", "add"],
      static_hints: {
        arithmetic_slip: "Double-check your ones and tens places when adding the two bars.",
        place_value: `Try breaking ${partB} into tens and ones before adding to ${partA}.`,
        sign_error: "We are putting two parts together, so add instead of subtracting.",
        default: `Start at ${partA} and count forward by ${partB}.`,
      },
    };
  }

  return {
    node_id: "math-add-sub-bar",
    card_seed: cardSeed,
    prompt: `A crate holds ${total} coins in total. ${partA} are gold. How many are silver?`,
    widget: {
      kind: "number_line_bar",
      min: 0,
      max: total,
      step: 10,
      segments: [partA, partB],
      prompt: `Total is ${total}. One part is ${partA}. Find the missing part.`,
      hidden_segment_index: 1,
      hide_max_label: false,
    },
    answer: { kind: "number", value: String(partB), unit: "coins" },
    vocab_hints: ["total", "part", "minus", "coins"],
    static_hints: {
      arithmetic_slip: `Check your subtraction: does ${partA} plus your answer equal ${total}?`,
      sign_error: "We already know the total, so subtract the known part from it.",
      place_value: `Count up from ${partA} to the next ten, then up to ${total}.`,
      default: `Start at ${total} and take away ${partA}.`,
    },
  };
}

export function generateNumberLineJumps(cardSeed: string): GeneratorOutput {
  const rng = createRng(cardSeed);
  const start = randInt(rng, 2, 12);
  const step = randInt(rng, 2, 8);
  const jumps = randInt(rng, 2, 6);
  const landing = start + step * jumps;

  return {
    node_id: "math-number-line-jumps",
    card_seed: cardSeed,
    prompt: `Start at ${start}. Make ${jumps} equal jumps of ${step}. Where do you land?`,
    widget: {
      kind: "number_line_bar",
      min: start,
      max: landing,
      step,
      segments: Array.from({ length: jumps }, () => step),
      prompt: `${jumps} jumps of +${step} starting from ${start}.`,
      hide_max_label: true,
    },
    answer: { kind: "number", value: String(landing) },
    vocab_hints: ["jump", "skip count", "landing", "equal steps"],
    static_hints: {
      arithmetic_slip: `Count each jump of ${step} out loud one by one starting at ${start}.`,
      place_value: `Multiply ${jumps} by ${step} first, then add ${start}.`,
      default: `Find ${jumps} × ${step}, then add the starting number ${start}.`,
    },
  };
}

export function generateRemainderDivision(cardSeed: string): GeneratorOutput {
  const rng = createRng(cardSeed);
  const divisor = randInt(rng, 2, 9);
  const quotient = randInt(rng, 2, 9);
  const remainder = randInt(rng, 1, divisor - 1);
  const dividend = divisor * quotient + remainder;

  return {
    node_id: "math-remainder-division",
    card_seed: cardSeed,
    prompt: `Pack ${dividend} supplies into crates of ${divisor}. How many full crates and leftovers?`,
    widget: {
      kind: "fraction_remainder",
      mode: "remainder",
      allow_unreduced: false,
      prompt: `${dividend} ÷ ${divisor} = ? R ?`,
    },
    answer: {
      kind: "remainder",
      value: `${quotient} R ${remainder}`,
      quotient,
      remainder,
    },
    vocab_hints: ["quotient", "remainder", "leftover", "equal groups"],
    static_hints: {
      remainder_invalid: `The leftover must be smaller than ${divisor}. Otherwise you can fill another crate!`,
      arithmetic_slip: `Check: ${divisor} × full crates + leftover must equal ${dividend}.`,
      default: `How many times does ${divisor} fit into ${dividend} without going over?`,
    },
  };
}

export function generateFractionEquiv(cardSeed: string): GeneratorOutput {
  const rng = createRng(cardSeed);
  const baseNum = randInt(rng, 1, 3);
  const baseDen = randInt(rng, baseNum + 1, 4);
  const mult = randInt(rng, 2, 3);
  const num = baseNum * mult;
  const den = baseDen * mult;
  const g = gcd(num, den);
  const reducedNum = num / g;
  const reducedDen = den / g;

  return {
    node_id: "math-fractions-equiv",
    card_seed: cardSeed,
    prompt: `${num} out of ${den} energy cells are charged. Write this fraction in lowest terms.`,
    widget: {
      kind: "fraction_remainder",
      mode: "fraction",
      allow_unreduced: false,
      prompt: `Simplify ${num}/${den} to lowest terms.`,
      charged: num,
      total: den,
    },
    answer: {
      kind: "fraction",
      value: `${reducedNum}/${reducedDen}`,
      numerator: reducedNum,
      denominator: reducedDen,
      allow_unreduced: false,
    },
    vocab_hints: ["numerator", "denominator", "fraction", "lowest terms"],
    static_hints: {
      fraction_unreduced: `Your fraction is equal, but it can still be simplified! Divide top and bottom by ${g}.`,
      fraction_equiv: `Look for a number that divides evenly into both ${num} and ${den}.`,
      default: `Both ${num} and ${den} can be divided by the same number.`,
    },
  };
}

export function generateBalanceScale(cardSeed: string): GeneratorOutput {
  const rng = createRng(cardSeed);
  const mystery = randInt(rng, 2, 15);
  const extraLeft = randInt(rng, 2, 15);
  const totalRight = mystery + extraLeft;

  return {
    node_id: "math-balance-scale",
    card_seed: cardSeed,
    prompt: `Both sides balance. One mystery box plus ${extraLeft} equals ${totalRight}. Find the box weight.`,
    widget: {
      kind: "balance_scale",
      left: ["x", String(extraLeft)],
      right: [String(totalRight)],
      unknown_label: "x",
    },
    answer: { kind: "number", value: String(mystery) },
    vocab_hints: ["balance", "equal", "unknown", "mystery weight"],
    static_hints: {
      sign_error: `To keep the scale balanced, remove ${extraLeft} from BOTH sides.`,
      arithmetic_slip: `Plug your answer back in for x and check if x + ${extraLeft} equals ${totalRight}.`,
      default: `Take ${extraLeft} off both sides of the scale.`,
    },
  };
}

export const MATH_GENERATORS: Record<string, (seed: string) => GeneratorOutput> = {
  "math-add-sub-bar": generateMathBarModel,
  "math-number-line-jumps": generateNumberLineJumps,
  "math-remainder-division": generateRemainderDivision,
  "math-fractions-equiv": generateFractionEquiv,
  "math-balance-scale": generateBalanceScale,
};
