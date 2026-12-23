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

export function generateMathBarModel(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const [minPart, maxPart] =
    tier === 1 ? [5, 30] : tier === 2 ? [40, 180] : [120, 450];
  const partA = randInt(rng, minPart, maxPart);
  const partB = randInt(rng, minPart, maxPart);
  const total = partA + partB;
  const findTotal = rng() < 0.5;
  const barStep = tier === 1 ? 10 : tier === 2 ? 25 : 50;

  if (findTotal) {
    return {
      node_id: "math-add-sub-bar",
      card_seed: cardSeed,
      prompt: `A bridge uses ${partA} wood planks and ${partB} stone blocks. How many pieces in total?`,
      widget: {
        kind: "number_line_bar",
        min: 0,
        max: total,
        step: barStep,
        segments: [partA, partB],
        prompt: "Combine both bar segments to find the total.",
        hide_max_label: true,
      },
      answer: {
        kind: "number",
        value: String(total),
        sign_distractor: Math.abs(partA - partB),
      },
      vocab_hints: ["total", "part", "plus", "add"],
      static_hints: {
        arithmetic_slip: "Double-check your ones and tens places when adding the two bars.",
        place_value: `Try breaking ${partB} into tens and ones before adding to ${partA}.`,
        sign_error: "We are putting two parts together, so add instead of subtracting.",
        default: `Start at ${partA} and count forward by ${partB}.`,
      },
      walkthrough_steps: [
        `Notice both parts are given: ${partA} wood planks and ${partB} stone blocks.`,
        `Add the two parts together: ${partA} + ${partB} = ${total}.`,
        `Answer: ${total} pieces in total.`,
      ],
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
      step: barStep,
      segments: [partA, partB],
      prompt: `Total is ${total}. One part is ${partA}. Find the missing part.`,
      hidden_segment_index: 1,
      hide_max_label: false,
    },
    answer: {
      kind: "number",
      value: String(partB),
      unit: "coins",
      sign_distractor: total + partA,
    },
    vocab_hints: ["total", "part", "minus", "coins"],
    static_hints: {
      arithmetic_slip: `Check your subtraction: does ${partA} plus your answer equal ${total}?`,
      sign_error: "We already know the total, so subtract the known part from it.",
      place_value: `Count up from ${partA} to the next ten, then up to ${total}.`,
      default: `Start at ${total} and take away ${partA}.`,
    },
    walkthrough_steps: [
      `We know the full total (${total}) and one part (${partA} gold coins).`,
      `Subtract the known part from the total: ${total} − ${partA} = ${partB}.`,
      `Check: ${partA} + ${partB} = ${total}. Answer: ${partB} silver coins.`,
    ],
  };
}

export function generateNumberLineJumps(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const start =
    tier === 1 ? randInt(rng, 2, 12) : tier === 2 ? randInt(rng, 3, 20) : randInt(rng, 5, 30);
  const step =
    tier === 1 ? randInt(rng, 2, 8) : tier === 2 ? randInt(rng, 4, 12) : randInt(rng, 6, 18);
  const jumps =
    tier === 1 ? randInt(rng, 2, 6) : tier === 2 ? randInt(rng, 4, 7) : randInt(rng, 5, 9);
  const totalJump = step * jumps;
  const landing = start + totalJump;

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
    walkthrough_steps: [
      `Find the total distance jumped: ${jumps} × ${step} = ${totalJump}.`,
      `Add that distance to the starting point: ${start} + ${totalJump} = ${landing}.`,
      `Answer: you land on ${landing}.`,
    ],
  };
}

export function generateRemainderDivision(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const divisor =
    tier === 1 ? randInt(rng, 2, 9) : tier === 2 ? randInt(rng, 4, 9) : randInt(rng, 6, 12);
  const quotient =
    tier === 1 ? randInt(rng, 2, 9) : tier === 2 ? randInt(rng, 5, 12) : randInt(rng, 8, 16);
  const remainder = randInt(rng, 1, divisor - 1);
  const dividend = divisor * quotient + remainder;
  const packed = divisor * quotient;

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
      divisor,
    },
    vocab_hints: ["quotient", "remainder", "leftover", "equal groups"],
    static_hints: {
      remainder_invalid: `The leftover must be smaller than ${divisor}. Otherwise you can fill another crate!`,
      arithmetic_slip: `Check: ${divisor} × full crates + leftover must equal ${dividend}.`,
      default: `How many times does ${divisor} fit into ${dividend} without going over?`,
    },
    walkthrough_steps: [
      `Find the largest multiple of ${divisor} at or below ${dividend}: ${divisor} × ${quotient} = ${packed}.`,
      `Subtract to find the leftover supplies: ${dividend} − ${packed} = ${remainder}.`,
      `Check ${remainder} < ${divisor}. Answer: ${quotient} R ${remainder}.`,
    ],
  };
}

export function generateFractionEquiv(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const baseDen =
    tier === 1 ? randInt(rng, 2, 4) : tier === 2 ? randInt(rng, 3, 6) : randInt(rng, 4, 8);
  const baseNum = randInt(rng, 1, baseDen - 1);
  const mult =
    tier === 1 ? randInt(rng, 2, 3) : tier === 2 ? randInt(rng, 2, 4) : randInt(rng, 3, 5);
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
    walkthrough_steps: [
      `Start with the charged fraction: ${num}/${den}.`,
      `Find the greatest common factor of ${num} and ${den}: it is ${g}.`,
      `Divide top and bottom by ${g}: ${num}÷${g} / ${den}÷${g} = ${reducedNum}/${reducedDen}.`,
    ],
  };
}

export function generateBalanceScale(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const coeff = tier;
  const mystery =
    tier === 1 ? randInt(rng, 2, 15) : tier === 2 ? randInt(rng, 2, 12) : randInt(rng, 2, 12);
  const extraLeft =
    tier === 1 ? randInt(rng, 2, 15) : tier === 2 ? randInt(rng, 3, 15) : randInt(rng, 4, 18);
  const xTotal = coeff * mystery;
  const totalRight = xTotal + extraLeft;
  const unknownTerm = coeff === 1 ? "x" : `${coeff}x`;
  const prompt =
    coeff === 1
      ? `Both sides balance. One mystery box plus ${extraLeft} equals ${totalRight}. Find the box weight.`
      : `Both sides balance. ${coeff} equal mystery boxes plus ${extraLeft} equals ${totalRight}. Find the weight of one box (x).`;

  return {
    node_id: "math-balance-scale",
    card_seed: cardSeed,
    prompt,
    widget: {
      kind: "balance_scale",
      left: [unknownTerm, String(extraLeft)],
      right: [String(totalRight)],
      unknown_label: "x",
    },
    answer: {
      kind: "number",
      value: String(mystery),
      sign_distractor: totalRight + extraLeft,
    },
    vocab_hints: ["balance", "equal", "unknown", "mystery weight"],
    static_hints: {
      sign_error: `To keep the scale balanced, remove ${extraLeft} from BOTH sides.`,
      arithmetic_slip:
        coeff === 1
          ? `Plug your answer back in for x and check if x + ${extraLeft} equals ${totalRight}.`
          : `First subtract ${extraLeft} from ${totalRight} to get ${xTotal}, then divide by ${coeff}.`,
      default:
        coeff === 1
          ? `Take ${extraLeft} off both sides of the scale.`
          : `Take ${extraLeft} off both sides first, then split what is left equally into ${coeff} boxes.`,
    },
    walkthrough_steps:
      coeff === 1
        ? [
            `Remove ${extraLeft} from both sides to isolate x.`,
            `Subtract: ${totalRight} − ${extraLeft} = ${mystery}.`,
            `Check: ${mystery} + ${extraLeft} = ${totalRight}. Answer: x = ${mystery}.`,
          ]
        : [
            `Remove ${extraLeft} from both sides: ${totalRight} − ${extraLeft} = ${xTotal}.`,
            `Now ${coeff} equal boxes weigh ${xTotal}, so divide by ${coeff}: ${xTotal} ÷ ${coeff} = ${mystery}.`,
            `Check: ${coeff} × ${mystery} + ${extraLeft} = ${totalRight}. Answer: x = ${mystery}.`,
          ],
  };
}

export function generateMultArea(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const rows =
    tier === 1 ? randInt(rng, 2, 5) : tier === 2 ? randInt(rng, 4, 8) : randInt(rng, 6, 10);
  const cols =
    tier === 1 ? randInt(rng, 3, 6) : tier === 2 ? randInt(rng, 5, 9) : randInt(rng, 7, 12);
  const area = rows * cols;

  return {
    node_id: "math-mult-area",
    card_seed: cardSeed,
    prompt: `A garden bed is an array with ${rows} equal rows and ${cols} tiles in each row. What is the total area in tiles?`,
    widget: {
      kind: "number_line_bar",
      min: 0,
      max: area,
      step: cols,
      segments: Array.from({ length: rows }, () => cols),
      prompt: `${rows} rows × ${cols} columns. Combine the equal rows to find the area.`,
      hide_max_label: true,
    },
    answer: {
      kind: "number",
      value: String(area),
      unit: "tiles",
      sign_distractor: rows + cols,
    },
    vocab_hints: ["multiply", "area", "rows", "columns", "array"],
    static_hints: {
      sign_error: `To find area, multiply rows × columns instead of adding ${rows} + ${cols}.`,
      arithmetic_slip: `Skip-count by ${cols} exactly ${rows} times to check your multiplication.`,
      place_value: `Split ${cols} into easier parts (like tens and ones), multiply each by ${rows}, then add.`,
      default: `Multiply ${rows} rows by ${cols} tiles per row.`,
    },
    walkthrough_steps: [
      `Count the equal groups: ${rows} rows with ${cols} tiles in each row.`,
      `Multiply rows × columns: ${rows} × ${cols} = ${area}.`,
      `Answer: ${area} tiles.`,
    ],
  };
}

export function generateFractionOps(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const rDenPool = tier === 1 ? [2, 3, 4] : tier === 2 ? [3, 4, 5] : [4, 5, 6];
  const rDen = rDenPool[randInt(rng, 0, rDenPool.length - 1)];
  const mult = tier === 1 ? 2 : randInt(rng, 2, 3);
  const den = rDen * mult;

  // Choose a base numerator < rDen that yields sumNum >= 2 so it can split into two positive parts
  const rNum = randInt(rng, 1, rDen - 1);
  const sumNum = rNum * mult;
  const num1 = randInt(rng, 1, sumNum - 1);
  const num2 = sumNum - num1;

  const g = gcd(sumNum, den);
  const reducedNum = sumNum / g;
  const reducedDen = den / g;

  return {
    node_id: "math-fraction-ops",
    card_seed: cardSeed,
    prompt: `Add ${num1}/${den} + ${num2}/${den}. Write the sum as a simplified fraction in lowest terms.`,
    widget: {
      kind: "fraction_remainder",
      mode: "fraction",
      allow_unreduced: false,
      prompt: `${num1}/${den} + ${num2}/${den} = ? (lowest terms)`,
      charged: sumNum,
      total: den,
    },
    answer: {
      kind: "fraction",
      value: `${reducedNum}/${reducedDen}`,
      numerator: reducedNum,
      denominator: reducedDen,
      allow_unreduced: false,
    },
    vocab_hints: ["fraction", "add", "numerator", "denominator", "simplify"],
    static_hints: {
      fraction_unreduced: `${sumNum}/${den} is right before simplifying! Divide top and bottom by ${g}.`,
      fraction_equiv: `Keep the denominator ${den} the same and add the numerators: ${num1} + ${num2}.`,
      default: `Add the top numbers (${num1} + ${num2}) over ${den}, then simplify the fraction.`,
    },
    walkthrough_steps: [
      `Both fractions share denominator ${den}, so add the numerators: ${num1} + ${num2} = ${sumNum}.`,
      `Write the sum: ${sumNum}/${den}.`,
      `Divide top and bottom by ${g} to simplify: ${reducedNum}/${reducedDen}.`,
    ],
  };
}

export function generateProbability(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const totalPool =
    tier === 1 ? [4, 6, 8] : tier === 2 ? [8, 10, 12] : [12, 14, 15, 16];
  const totalMarbles = totalPool[randInt(rng, 0, totalPool.length - 1)];

  const colorSets: Array<[string, string, string]> = [
    ["red", "blue", "green"],
    ["blue", "yellow", "purple"],
    ["green", "orange", "red"],
    ["purple", "teal", "gold"],
  ];
  const [targetColor, otherA, otherB] = colorSets[randInt(rng, 0, colorSets.length - 1)];

  const maxTarget = Math.min(totalMarbles - 2, Math.floor(totalMarbles * 0.75));
  const targetCount = randInt(rng, 2, Math.max(2, maxTarget));
  const remaining = totalMarbles - targetCount;

  let countA: number;
  let countB: number;
  let bagText: string;
  if (tier === 1 || remaining < 2) {
    countA = remaining;
    countB = 0;
    bagText = `${targetCount} ${targetColor} and ${countA} ${otherA}`;
  } else {
    countA = randInt(rng, 1, remaining - 1);
    countB = remaining - countA;
    bagText = `${targetCount} ${targetColor}, ${countA} ${otherA}, and ${countB} ${otherB}`;
  }

  const g = gcd(targetCount, totalMarbles);
  const reducedNum = targetCount / g;
  const reducedDen = totalMarbles / g;

  return {
    node_id: "math-probability",
    card_seed: cardSeed,
    prompt: `A bag holds ${bagText} marbles. What is the chance of pulling a ${targetColor} marble? Write your fraction in lowest terms.`,
    widget: {
      kind: "fraction_remainder",
      mode: "fraction",
      allow_unreduced: false,
      prompt: `${targetColor} marbles / total marbles (lowest terms)`,
      charged: targetCount,
      total: totalMarbles,
    },
    answer: {
      kind: "fraction",
      value: `${reducedNum}/${reducedDen}`,
      numerator: reducedNum,
      denominator: reducedDen,
      allow_unreduced: false,
    },
    vocab_hints: ["chance", "probability", "marble", "likely", "fraction"],
    static_hints: {
      fraction_unreduced: `Good setup! ${targetCount}/${totalMarbles} simplifies further—divide top and bottom by ${g}.`,
      fraction_equiv: `Put the ${targetColor} count (${targetCount}) on top and ALL marbles (${totalMarbles}) on the bottom.`,
      default: `Find the total number of marbles first, then write ${targetColor} out of total as a fraction.`,
    },
    walkthrough_steps: [
      `Count all marbles in the bag: ${countB > 0 ? `${targetCount} + ${countA} + ${countB}` : `${targetCount} + ${countA}`} = ${totalMarbles}.`,
      `Write the chance of ${targetColor}: ${targetCount}/${totalMarbles}.`,
      g > 1
        ? `Simplify by dividing top and bottom by ${g}: ${reducedNum}/${reducedDen}.`
        : `${reducedNum}/${reducedDen} is already in lowest terms.`,
    ],
  };
}

export const MATH_GENERATORS: Record<string, (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput> = {
  "math-add-sub-bar": generateMathBarModel,
  "math-number-line-jumps": generateNumberLineJumps,
  "math-remainder-division": generateRemainderDivision,
  "math-fractions-equiv": generateFractionEquiv,
  "math-balance-scale": generateBalanceScale,
  "math-mult-area": generateMultArea,
  "math-fraction-ops": generateFractionOps,
  "math-probability": generateProbability,
};
