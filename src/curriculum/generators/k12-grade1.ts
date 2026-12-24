import type { GeneratorOutput } from "@/lib/types";
import type { TrackAGeneratorFn } from "../pack-types";
import { createRng, randInt } from "./prng";

const BOND_SKINS = [
  { item: "counters", place: "in the frame" },
  { item: "stickers", place: "on the sheet" },
  { item: "apples", place: "in the basket" },
  { item: "marbles", place: "in the jar" },
  { item: "blocks", place: "in the tray" },
  { item: "stars", place: "on the chart" },
  { item: "buttons", place: "in the box" },
  { item: "shells", place: "in the bucket" },
] as const;

export function generateMakeTenBonds(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const target = tier === 1 ? randInt(rng, 5, 10) : randInt(rng, 10, 20);
  const minFilled = Math.max(1, Math.floor(target * 0.2));
  const maxFilled = Math.max(minFilled, target - Math.max(1, Math.floor(target * 0.2)));
  const filled = randInt(rng, minFilled, maxFilled);
  const missing = target - filled;
  const skin = BOND_SKINS[randInt(rng, 0, BOND_SKINS.length - 1)];

  return {
    node_id: "math-make-ten-bonds",
    card_seed: cardSeed,
    prompt: `There are ${filled} ${skin.item} ${skin.place}. How many more do you need to make ${target}?`,
    widget: {
      kind: "ten_frame",
      mode: "bonds",
      filled,
      target,
      prompt: `Fill the empty spots to reach ${target}.`,
    },
    answer: {
      kind: "number",
      value: String(missing),
      sign_distractor: target + filled,
    },
    vocab_hints: ["ten frame", "make ten", "count on", "missing part"],
    static_hints: {
      arithmetic_slip: `Start at ${filled} and count up one by one until you reach ${target}.`,
      sign_error: `Subtract ${filled} from ${target} instead of adding them together.`,
      place_value: `Subtract ${filled} from ${target} instead of adding them together.`,
      default: `Count the empty spots needed to go from ${filled} up to ${target}.`,
    },
    walkthrough_steps: [
      `Start with the ${filled} ${skin.item}.`,
      `Count up from ${filled} to ${target}: you add ${missing} more ${skin.item}.`,
      `Check: ${filled} + ${missing} = ${target}.`,
    ],
  };
}

export function generatePlaceValueTens(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const maxTens = tier === 1 ? 4 : tier === 2 ? 7 : 9;
  const tens = randInt(rng, 1, maxTens);
  const ones = randInt(rng, 1, 9);
  const total = tens * 10 + ones;

  return {
    node_id: "math-place-value-tens",
    card_seed: cardSeed,
    prompt: `You have ${tens} ten-rod${tens === 1 ? "" : "s"} and ${ones} single cube${ones === 1 ? "" : "s"}. What number does that make?`,
    widget: {
      kind: "ten_frame",
      mode: "place_value",
      tens,
      ones,
      prompt: `Count the tens (${tens} × 10) and add the ones (${ones}).`,
    },
    answer: {
      kind: "number",
      value: String(total),
      sign_distractor: ones * 10 + tens,
    },
    vocab_hints: ["tens", "ones", "place value", "compose"],
    static_hints: {
      place_value: `Each ten-rod is worth 10, not 1. Put ${tens} in the tens place and ${ones} in the ones place.`,
      arithmetic_slip: `Count by tens ${tens} times (${tens * 10}), then add ${ones}.`,
      default: `${tens} tens make ${tens * 10}, plus ${ones} ones.`,
    },
    walkthrough_steps: [
      `${tens} ten-rod${tens === 1 ? "" : "s"} equals ${tens * 10}.`,
      `Add the ${ones} single cube${ones === 1 ? "" : "s"}: ${tens * 10} + ${ones} = ${total}.`,
    ],
  };
}

const PATTERN_SETS: Array<{
  name: string;
  core: string[];
  distractors: string[];
}> = [
  { name: "AB", core: ["⭐", "🌙"], distractors: ["☀️", "❤️"] },
  { name: "AB", core: ["🍎", "🍌"], distractors: ["🍇", "🍊"] },
  { name: "AB", core: ["🚗", "🚌"], distractors: ["🚲", "🚂"] },
  { name: "AB", core: ["🌸", "🍃"], distractors: ["🌻", "🍄"] },
  { name: "AAB", core: ["🔵", "🔵", "🟡"], distractors: ["🟢", "🔴"] },
  { name: "AAB", core: ["🐸", "🐸", "🦋"], distractors: ["🐝", "🐞"] },
  { name: "AAB", core: ["🥁", "🥁", "🎸"], distractors: ["🎹", "🎺"] },
  { name: "ABB", core: ["🍓", "🥝", "🥝"], distractors: ["🍒", "🍉"] },
  { name: "ABB", core: ["🚀", "🪐", "🪐"], distractors: ["☄️", "🌍"] },
  { name: "ABC", core: ["▲", "●", "■"], distractors: ["◆", "★"] },
  { name: "ABC", core: ["🐶", "🐱", "🐰"], distractors: ["🐻", "🦊"] },
  { name: "ABC", core: ["⚽", "🏀", "🎾"], distractors: ["🏈", "⚾"] },
  { name: "AABB", core: ["❤️", "❤️", "💙", "💙"], distractors: ["💚", "💛"] },
  { name: "AABB", core: ["🦆", "🦆", "🐧", "🐧"], distractors: ["🦉", "🐦"] },
  { name: "ABAC", core: ["🍕", "🥗", "🍕", "🍪"], distractors: ["🍎", "🥪"] },
  { name: "ABAC", core: ["🎈", "🎁", "🎈", "🎉"], distractors: ["🎂", "🎀"] },
];

export function generateVisualPatterns(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const pool =
    tier === 1
      ? PATTERN_SETS.filter((p) => p.name === "AB")
      : tier === 2
        ? PATTERN_SETS.filter((p) => p.name === "AB" || p.name === "AAB" || p.name === "ABB")
        : PATTERN_SETS;
  const chosen = pool[randInt(rng, 0, pool.length - 1)];
  const maxRepeats = chosen.core.length <= 2 ? 3 : 2;
  const repeatLen =
    chosen.core.length * randInt(rng, 2, maxRepeats) +
    randInt(rng, 0, chosen.core.length - 1);
  const patternItems: string[] = [];
  for (let i = 0; i < repeatLen; i += 1) {
    patternItems.push(chosen.core[i % chosen.core.length]);
  }
  const answerEmoji = chosen.core[repeatLen % chosen.core.length];
  const uniqueCore = Array.from(new Set(chosen.core));
  const choiceSet = new Set<string>([answerEmoji]);
  for (const sym of uniqueCore) {
    if (choiceSet.size < 4) choiceSet.add(sym);
  }
  for (const sym of chosen.distractors) {
    if (choiceSet.size < 4) choiceSet.add(sym);
  }
  const choices = Array.from(choiceSet);
  for (let i = choices.length - 1; i > 0; i -= 1) {
    const j = randInt(rng, 0, i);
    const tmp = choices[i];
    choices[i] = choices[j];
    choices[j] = tmp;
  }

  return {
    node_id: "logic-visual-patterns",
    card_seed: cardSeed,
    prompt: `Look at the repeating pattern. Which symbol comes next?`,
    widget: {
      kind: "ten_frame",
      mode: "pattern",
      pattern_items: patternItems,
      choices,
      prompt: `Find the repeating ${chosen.name} block and pick the next item.`,
    },
    answer: {
      kind: "choice",
      value: answerEmoji,
    },
    vocab_hints: ["pattern", "repeat", "sequence", "next"],
    static_hints: {
      logic_contradiction: `Read the first group of ${chosen.core.length} symbols out loud: ${chosen.core.join(" ")}.`,
      default: `The repeating core is ${chosen.core.join(" ")}. Follow the cycle to the next spot.`,
    },
    walkthrough_steps: [
      `Break the line into repeating chunks of ${chosen.core.length}: ${chosen.core.join(" ")}.`,
      `After ${patternItems[patternItems.length - 1]}, the next item in the cycle is ${answerEmoji}.`,
    ],
  };
}

export const GRADE1_GENERATORS: Record<string, TrackAGeneratorFn> = {
  "math-make-ten-bonds": generateMakeTenBonds,
  "math-place-value-tens": generatePlaceValueTens,
  "logic-visual-patterns": generateVisualPatterns,
};
