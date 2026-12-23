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

export function generateLogicGrid2x2(cardSeed: string, _tier: 1 | 2 | 3 = 1): GeneratorOutput {
  void _tier;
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
    walkthrough_steps: [
      `Read clue 1 carefully: "${mainClue}"`,
      `Rule out ${otherScout} for the ${targetItem} (since each scout carries exactly one item).`,
      `Only ${winnerScout} is left for the ${targetItem}. Answer: ${winnerScout}.`,
    ],
  };
}

export function generateLogicSequence(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  let seq: number[];
  let next: number;
  let walkthroughSteps: string[];
  let defaultHint: string;
  let slipHint: string;

  if (tier === 1) {
    const start = randInt(rng, 2, 12);
    const diff = randInt(rng, 2, 7);
    seq = [start, start + diff, start + diff * 2, start + diff * 3];
    next = start + diff * 4;
    walkthroughSteps = [
      `Find the jump between neighboring terms: ${seq[1]} − ${seq[0]} = +${diff}.`,
      `Check that the same rule repeats: ${seq[1]} + ${diff} = ${seq[2]}, ${seq[2]} + ${diff} = ${seq[3]}.`,
      `Apply the rule once more: ${seq[3]} + ${diff} = ${next}.`,
    ];
    slipHint = `Check how much is added from ${seq[0]} to ${seq[1]}. Add that same amount to ${seq[3]}.`;
    defaultHint = "Compare the first two numbers to find the repeating jump rule.";
  } else if (tier === 2) {
    const useDoubling = rng() < 0.5;
    if (useDoubling) {
      const start = randInt(rng, 2, 5);
      seq = [start, start * 2, start * 4, start * 8];
      next = start * 16;
      walkthroughSteps = [
        `Compare neighboring terms: ${seq[0]} → ${seq[1]} → ${seq[2]} multiplies by 2 each time.`,
        `Check the last shown pair: ${seq[2]} × 2 = ${seq[3]}.`,
        `Double again to get the next signal: ${seq[3]} × 2 = ${next}.`,
      ];
      slipHint = `Instead of adding the same amount, check if each number doubles (× 2).`;
      defaultHint = "Test whether multiplying each number by 2 reaches the next number.";
    } else {
      const start = randInt(rng, 1, 6);
      const firstJump = randInt(rng, 2, 4);
      const jumpInc = randInt(rng, 1, 2);
      const j0 = firstJump;
      const j1 = firstJump + jumpInc;
      const j2 = firstJump + jumpInc * 2;
      const j3 = firstJump + jumpInc * 3;
      seq = [start, start + j0, start + j0 + j1, start + j0 + j1 + j2];
      next = seq[3] + j3;
      walkthroughSteps = [
        `List the jumps between terms: +${j0}, +${j1}, +${j2}.`,
        `Spot the pattern in the jumps: each jump grows by +${jumpInc}, so the next jump is +${j3}.`,
        `Add that jump to the last term: ${seq[3]} + ${j3} = ${next}.`,
      ];
      slipHint = `Find the jump between each pair of numbers (+${j0}, +${j1}, +${j2})—the jumps are growing!`;
      defaultHint = "Write down the gap between each pair of numbers and look for a pattern in the gaps.";
    }
  } else {
    const useFib = rng() < 0.5;
    if (useFib) {
      const a = randInt(rng, 1, 4);
      const b = randInt(rng, a, a + 4);
      const c = a + b;
      const d = b + c;
      seq = [a, b, c, d];
      next = c + d;
      walkthroughSteps = [
        `Notice each new term equals the sum of the two terms before it: ${a} + ${b} = ${c}.`,
        `Check the next term: ${b} + ${c} = ${d}.`,
        `Add the last two shown terms: ${c} + ${d} = ${next}.`,
      ];
      slipHint = `Try adding the previous two numbers together to build the next number.`;
      defaultHint = "Look at how two neighboring numbers combine to make the number right after them.";
    } else {
      const start = randInt(rng, 1, 4);
      const addC = randInt(rng, 1, 2);
      const s1 = start * 2 + addC;
      const s2 = s1 * 2 + addC;
      const s3 = s2 * 2 + addC;
      seq = [start, s1, s2, s3];
      next = s3 * 2 + addC;
      walkthroughSteps = [
        `Test a two-step rule (multiply then add): ${start} × 2 + ${addC} = ${s1}.`,
        `Check it on the next terms: ${s1} × 2 + ${addC} = ${s2}, ${s2} × 2 + ${addC} = ${s3}.`,
        `Apply the rule to ${s3}: ${s3} × 2 + ${addC} = ${next}.`,
      ];
      slipHint = `Double the previous number, then add a small constant (${addC}) to see if it matches.`;
      defaultHint = "The rule uses both multiplying by 2 and adding a small number.";
    }
  }

  return {
    node_id: "logic-sequence-rule",
    card_seed: cardSeed,
    prompt: `Signal pattern: ${seq.join(", ")}, ? — What number comes next?`,
    widget: {
      kind: "number_line_bar",
      min: 0,
      max: 5,
      step: 1,
      segments: [1, 1, 1, 1, 1],
      sequence_labels: [...seq.map(String), "?"],
      prompt: `Find the pattern rule in ${seq.join(", ")} to predict the missing tile.`,
      hide_max_label: true,
    },
    answer: { kind: "number", value: String(next) },
    vocab_hints: ["pattern", "rule", "next", "increase", "double"],
    static_hints: {
      arithmetic_slip: slipHint,
      default: defaultHint,
    },
    walkthrough_steps: walkthroughSteps,
  };
}

export function generateLogicGrid3x3(cardSeed: string, _tier: 1 | 2 | 3 = 1): GeneratorOutput {
  void _tier;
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
    walkthrough_steps: [
      `Use "${clue1}" to cross ${otherA} out of the ${targetItem} column.`,
      `Use "${clue2}" to cross ${otherB} out of the ${targetItem} column.`,
      `Only ${owner} remains available for the ${targetItem}. Answer: ${owner}.`,
    ],
  };
}

export const LOGIC_GENERATORS: Record<string, (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput> = {
  "logic-grid-2x2": generateLogicGrid2x2,
  "logic-sequence-rule": generateLogicSequence,
  "logic-grid-3x3": generateLogicGrid3x3,
};
