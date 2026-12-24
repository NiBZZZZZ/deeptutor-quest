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

const CAMP_TRAITS: string[] = [
  "Red Tent",
  "Blue Pack",
  "Pine Trail",
  "River Camp",
  "Gold Badge",
  "Star Cape",
  "Oak Cabin",
  "Silver Boot",
  "Green Scarf",
  "Sun Hat",
];

const GUILD_TRIOS: Array<[string, string, string]> = [
  ["Ari", "Bo", "Cy"],
  ["Eva", "Fin", "Gus"],
  ["Juno", "Ken", "Lin"],
  ["Pax", "Ria", "Sol"],
  ["Mina", "Taro", "Yuki"],
  ["Hana", "Leo", "Nori"],
];

const GUILD_QUADS: Array<[string, string, string, string]> = [
  ["Ari", "Bo", "Cy", "Dex"],
  ["Eva", "Fin", "Gus", "Hal"],
  ["Juno", "Ken", "Lin", "Mae"],
  ["Pax", "Ria", "Sol", "Tia"],
];

const ITEM_TRIOS: Array<[string, string, string]> = [
  ["Key", "Compass", "Scroll"],
  ["Map", "Torch", "Crystal"],
  ["Shield", "Flute", "Ring"],
  ["Book", "Feather", "Gem"],
  ["Lantern", "Rope", "Whistle"],
  ["Potion", "Helmet", "Grapple"],
];

const ITEM_QUADS: Array<[string, string, string, string]> = [
  ["Key", "Compass", "Scroll", "Map"],
  ["Torch", "Crystal", "Shield", "Flute"],
  ["Ring", "Book", "Feather", "Gem"],
  ["Lantern", "Rope", "Whistle", "Potion"],
];

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randInt(rng, 0, i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateLogicGrid2x2(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const trait = CAMP_TRAITS[randInt(rng, 0, CAMP_TRAITS.length - 1)];

  // Tier 2 & 3 upgrade to a 3x3 multi-step deduction grid where targetItem is NEVER named in clues.
  if (tier >= 2) {
    const scouts = [...GUILD_TRIOS[randInt(rng, 0, GUILD_TRIOS.length - 1)]];
    const items = [...ITEM_TRIOS[randInt(rng, 0, ITEM_TRIOS.length - 1)]];
    const targetItemIdx = randInt(rng, 0, 2);
    const otherItemIndices = [0, 1, 2].filter((idx) => idx !== targetItemIdx);
    const targetItem = items[targetItemIdx];
    const decoyA = items[otherItemIndices[0]];
    const decoyB = items[otherItemIndices[1]];

    const ownerIdx = randInt(rng, 0, 2);
    const otherOwnerIndices = [0, 1, 2].filter((idx) => idx !== ownerIdx);
    const owner = scouts[ownerIdx];
    const otherA = scouts[otherOwnerIndices[0]];
    const otherB = scouts[otherOwnerIndices[1]];

    const clue1 = `The scout with the ${trait} carries the ${decoyA}.`;
    const clue2 = `${otherA} has the ${trait}.`;
    const clue3 = `${owner} does not carry the ${decoyB}.`;
    const clues = [...shuffleWithRng([clue1, clue2, clue3], rng), "Each scout carries exactly one item."];

    return {
      node_id: "logic-grid-2x2",
      card_seed: cardSeed,
      prompt: `Who has the ${targetItem}? Chain the clues together on the grid.`,
      widget: {
        kind: "logic_grid",
        rows: scouts,
        cols: items,
        clues,
      },
      answer: { kind: "choice", value: owner },
      vocab_hints: ["clue", "match", "grid", "chain", "deduce", targetItem.toLowerCase()],
      static_hints: {
        logic_contradiction: `Start with the ${trait} clues to lock in who carries the ${decoyA}.`,
        logic_missing_constraint: "Once you place the first two items, only one scout is left for the last item.",
        default: `Chain "${clue2}" and "${clue1}" first, then mark X for ${owner} under ${decoyB}.`,
      },
      walkthrough_steps: [
        `Combine "${clue2}" with "${clue1}" → ${otherA} carries the ${decoyA}.`,
        `Since ${owner} does not carry the ${decoyB}, ${otherB} must carry the ${decoyB}.`,
        `Only ${owner} is left for the ${targetItem}. Answer: ${owner}.`,
      ],
    };
  }

  // Tier 1: 2x2 grid with a 2-step attribute bridge (never gives away the answer directly!).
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
  let clue1: string;
  let clue2: string;
  let step1: string;
  let step2: string;

  if (pattern === 0) {
    clue1 = `The scout with the ${trait} carries the ${otherItem}.`;
    clue2 = `${otherScout} has the ${trait}.`;
    step1 = `Combine "${clue2}" and "${clue1}" → ${otherScout} carries the ${otherItem}.`;
    step2 = `So ${otherScout} cannot have the ${targetItem}. Mark X for ${otherScout} under ${targetItem}.`;
  } else if (pattern === 1) {
    clue1 = `The scout with the ${trait} does not carry the ${otherItem}.`;
    clue2 = `${winnerScout} has the ${trait}.`;
    step1 = `Combine "${clue2}" and "${clue1}" → ${winnerScout} does not carry the ${otherItem}.`;
    step2 = `Each scout carries one item, so ${winnerScout} must carry the ${targetItem}.`;
  } else {
    clue1 = `${otherScout} does not have the ${trait}.`;
    clue2 = `The scout with the ${trait} carries the ${targetItem}.`;
    step1 = `Since ${otherScout} does not have the ${trait}, ${winnerScout} has the ${trait}.`;
    step2 = `Now use "${clue2}" → ${winnerScout} carries the ${targetItem}.`;
  }

  const clues = [...shuffleWithRng([clue1, clue2], rng), "Each scout carries exactly one item."];

  return {
    node_id: "logic-grid-2x2",
    card_seed: cardSeed,
    prompt: `Who has the ${targetItem}? Mark the grid using the clues.`,
    widget: {
      kind: "logic_grid",
      rows: scouts,
      cols: gear,
      clues,
    },
    answer: { kind: "choice", value: winnerScout },
    vocab_hints: ["clue", "match", "grid", "not", "true", targetItem.toLowerCase()],
    static_hints: {
      logic_contradiction: `First figure out who has the ${trait}, then match the gear.`,
      logic_missing_constraint: "Every row and column can only have one O.",
      default: `Connect the two clues about the ${trait} to mark X and O in the grid.`,
    },
    walkthrough_steps: [
      step1,
      step2,
      `Answer: ${winnerScout}.`,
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

export function generateLogicGrid3x3(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const trait = CAMP_TRAITS[randInt(rng, 0, CAMP_TRAITS.length - 1)];

  if (tier === 3) {
    const names = [...GUILD_QUADS[randInt(rng, 0, GUILD_QUADS.length - 1)]];
    const items = [...ITEM_QUADS[randInt(rng, 0, ITEM_QUADS.length - 1)]];
    const targetItemIdx = randInt(rng, 0, 3);
    const decoyIndices = [0, 1, 2, 3].filter((idx) => idx !== targetItemIdx);
    const targetItem = items[targetItemIdx];
    const d1 = items[decoyIndices[0]];
    const d2 = items[decoyIndices[1]];
    const d3 = items[decoyIndices[2]];

    const ownerIdx = randInt(rng, 0, 3);
    const otherOwnerIndices = [0, 1, 2, 3].filter((idx) => idx !== ownerIdx);
    const owner = names[ownerIdx];
    const p1 = names[otherOwnerIndices[0]];
    const p2 = names[otherOwnerIndices[1]];
    const p3 = names[otherOwnerIndices[2]];

    const clue1 = `The member with the ${trait} carries the ${d1}.`;
    const clue2 = `${p1} has the ${trait}.`;
    const clue3 = `${p2} carries the ${d2}.`;
    const clue4 = `${owner} does not carry the ${d3}.`;
    const clues = [
      ...shuffleWithRng([clue1, clue2, clue3, clue4], rng),
      "Each member carries exactly one item.",
    ];

    return {
      node_id: "logic-grid-3x3",
      card_seed: cardSeed,
      prompt: `Who carries the ${targetItem}? Chain all clues to eliminate impossible matches.`,
      widget: {
        kind: "logic_grid",
        rows: names,
        cols: items,
        clues,
      },
      answer: { kind: "choice", value: owner },
      vocab_hints: ["elimination", "constraint", "chain", "row", "column", targetItem.toLowerCase()],
      static_hints: {
        logic_contradiction: `Start by matching the ${trait} clues to place the ${d1}.`,
        logic_missing_constraint: `Once ${d1} and ${d2} are placed, check who cannot hold the ${d3}.`,
        default: `Lock in ${p1} → ${d1} and ${p2} → ${d2}, then deduce who gets the ${d3}.`,
      },
      walkthrough_steps: [
        `Combine "${clue2}" and "${clue1}" → ${p1} carries the ${d1}.`,
        `Use "${clue3}" → ${p2} carries the ${d2}.`,
        `Since ${owner} does not carry the ${d3}, ${p3} must carry the ${d3}. Only ${owner} is left for the ${targetItem}.`,
      ],
    };
  }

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

  const clue1 = `The member with the ${trait} carries the ${decoyItemA}.`;
  const clue2 = `${otherA} has the ${trait}.`;
  const clue3 =
    tier === 2
      ? `Neither ${otherA} nor ${owner} carries the ${decoyItemB}.`
      : `${owner} does not carry the ${decoyItemB}.`;

  const clues = [
    ...shuffleWithRng([clue1, clue2, clue3], rng),
    "Each member carries exactly one item.",
  ];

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
      logic_contradiction: `First chain the ${trait} clues to place the ${decoyItemA}.`,
      logic_missing_constraint: `Put an X in the ${decoyItemB} column for anyone ruled out by the clues.`,
      default: `Connect "${clue2}" and "${clue1}" first, then place the ${decoyItemB}.`,
    },
    walkthrough_steps: [
      `Combine "${clue2}" and "${clue1}" → ${otherA} carries the ${decoyItemA}.`,
      `Use "${clue3}" → ${otherB} must carry the ${decoyItemB}.`,
      `Only ${owner} remains available for the ${targetItem}. Answer: ${owner}.`,
    ],
  };
}

export const LOGIC_GENERATORS: Record<string, (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput> = {
  "logic-grid-2x2": generateLogicGrid2x2,
  "logic-sequence-rule": generateLogicSequence,
  "logic-grid-3x3": generateLogicGrid3x3,
};
