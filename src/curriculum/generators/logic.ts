import type { GeneratorOutput } from "@/lib/types";
import { createRng, randInt } from "./prng";

const SCOUT_PAIRS: Array<[string, string]> = [
  ["Ren", "Kai"],
  ["Mina", "Sora"],
  ["Taro", "Yuki"],
  ["Hana", "Leo"],
  ["Nori", "Zane"],
  ["Kira", "Jett"],
];

const GEAR_PAIRS: Array<[string, string]> = [
  ["Map", "Lantern"],
  ["Compass", "Canteen"],
  ["Rope", "Whistle"],
  ["Shield", "Potion"],
  ["Scroll", "Key"],
  ["Helmet", "Grapple"],
];

const GUILD_TRIOS: Array<[string, string, string]> = [
  ["Ari", "Bo", "Cy"],
  ["Eva", "Fin", "Gus"],
  ["Juno", "Ken", "Lin"],
  ["Pax", "Ria", "Sol"],
];

const ITEM_TRIOS: Array<[string, string, string]> = [
  ["Key", "Compass", "Scroll"],
  ["Map", "Torch", "Crystal"],
  ["Shield", "Flute", "Ring"],
  ["Book", "Feather", "Gem"],
];

export function generateLogicGrid2x2(cardSeed: string): GeneratorOutput {
  const rng = createRng(cardSeed);
  const scouts = [...SCOUT_PAIRS[randInt(rng, 0, SCOUT_PAIRS.length - 1)]];
  const gear = [...GEAR_PAIRS[randInt(rng, 0, GEAR_PAIRS.length - 1)]];

  const winnerIdx = randInt(rng, 0, 1);
  const otherIdx = 1 - winnerIdx;
  const targetItemIdx = randInt(rng, 0, 1);
  const otherItemIdx = 1 - targetItemIdx;

  const winnerScout = scouts[winnerIdx];
  const otherScout = scouts[otherIdx];
  const targetItem = gear[targetItemIdx];
  const otherItem = gear[otherItemIdx];

  const pattern = randInt(rng, 0, 2);
  let mainClue: string;
  if (pattern === 0) {
    mainClue = `${otherScout} does not have the ${targetItem}.`;
  } else if (pattern === 1) {
    mainClue = `${otherScout} carries the ${otherItem}.`;
  } else {
    mainClue = `${winnerScout} does not carry the ${otherItem}.`;
  }

  return {
    node_id: "logic-grid-2x2",
    card_seed: cardSeed,
    prompt: `Who has the ${targetItem}? Mark the grid using the clues.`,
    widget: {
      kind: "logic_grid",
      rows: scouts,
      cols: gear,
      clues: [mainClue, "Each scout carries exactly one item."],
    },
    answer: { kind: "choice", value: winnerScout },
    vocab_hints: ["clue", "match", "grid", "not", "true", targetItem.toLowerCase()],
    static_hints: {
      logic_contradiction: `Re-read clue 1: "${mainClue}" Rule out impossible matches.`,
      logic_missing_constraint: "Every row and column can only have one checkmark.",
      default: `Mark X and O in the grid for "${mainClue}" to see who gets the ${targetItem}.`,
    },
  };
}

export function generateLogicSequence(cardSeed: string): GeneratorOutput {
  const rng = createRng(cardSeed);
  const start = randInt(rng, 2, 10);
  const diff = randInt(rng, 2, 6);
  const seq = [start, start + diff, start + diff * 2, start + diff * 3];
  const next = start + diff * 4;

  return {
    node_id: "logic-sequence-rule",
    card_seed: cardSeed,
    prompt: `Signal pattern: ${seq.join(", ")}, ? — What number comes next?`,
    widget: {
      kind: "number_line_bar",
      min: start,
      max: next,
      step: diff,
      segments: [diff, diff, diff, diff],
      prompt: `Find the jump between neighboring numbers in ${seq.join(", ")}.`,
      hide_max_label: true,
    },
    answer: { kind: "number", value: String(next) },
    vocab_hints: ["pattern", "rule", "next", "difference"],
    static_hints: {
      arithmetic_slip: `Check how much is added from ${seq[0]} to ${seq[1]}. Add that same amount to ${seq[3]}.`,
      default: "Compare the first two numbers to find the repeating jump rule.",
    },
  };
}

export function generateLogicGrid3x3(cardSeed: string): GeneratorOutput {
  const rng = createRng(cardSeed);
  const names = [...GUILD_TRIOS[randInt(rng, 0, GUILD_TRIOS.length - 1)]];
  const items = [...ITEM_TRIOS[randInt(rng, 0, ITEM_TRIOS.length - 1)]];

  const targetItemIdx = randInt(rng, 0, 2);
  const otherItemIndices = [0, 1, 2].filter((idx) => idx !== targetItemIdx);
  const targetItem = items[targetItemIdx];
  const decoyItemA = items[otherItemIndices[0]];
  const decoyItemB = items[otherItemIndices[1]];

  const ownerIdx = randInt(rng, 0, 2);
  const otherOwnerIndices = [0, 1, 2].filter((idx) => idx !== ownerIdx);
  const owner = names[ownerIdx];
  const otherA = names[otherOwnerIndices[0]];
  const otherB = names[otherOwnerIndices[1]];

  const clueOrder = randInt(rng, 0, 1);
  const clue1 = `${otherA} carries the ${decoyItemA}.`;
  const clue2 =
    randInt(rng, 0, 1) === 0
      ? `${otherB} does not carry the ${targetItem}.`
      : `${otherB} carries the ${decoyItemB}.`;

  const clues =
    clueOrder === 0
      ? [clue1, clue2, "Each person carries exactly one item."]
      : [clue2, clue1, "Each person carries exactly one item."];

  return {
    node_id: "logic-grid-3x3",
    card_seed: cardSeed,
    prompt: `Who carries the ${targetItem}? Eliminate impossible matches.`,
    widget: {
      kind: "logic_grid",
      rows: names,
      cols: items,
      clues,
    },
    answer: { kind: "choice", value: owner },
    vocab_hints: [
      "elimination",
      "constraint",
      "contradiction",
      "row",
      "column",
      targetItem.toLowerCase(),
    ],
    static_hints: {
      logic_contradiction: `If ${otherA} has the ${decoyItemA}, cross them out of the ${targetItem} column.`,
      logic_missing_constraint: `Put an X in the ${targetItem} column for everyone ruled out by the clues.`,
      default: `Rule out ${otherA} and ${otherB} for the ${targetItem} column first.`,
    },
  };
}

export const LOGIC_GENERATORS: Record<string, (seed: string) => GeneratorOutput> = {
  "logic-grid-2x2": generateLogicGrid2x2,
  "logic-sequence-rule": generateLogicSequence,
  "logic-grid-3x3": generateLogicGrid3x3,
};
