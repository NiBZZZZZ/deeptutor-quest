import type { GeneratorOutput } from "@/lib/types";
import { createRng, randInt } from "./prng";

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randInt(rng, 0, i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// =============================================================================
// 1. logic-if-then-traps
//    Tier 1: Counterexample tile picker (4 tiles, exactly 1 breaks IF -> THEN)
//    Tier 2: Converse / Inverse / Contrapositive deduction ("MUST BE" | "CANNOT BE" | "CAN'T TELL")
//    Tier 3: Wason 4-card minimum flip (exact pair e.g. "Blue & Square")
// =============================================================================

interface RuleDomain {
  ruleText: string;
  pWord: string;
  notPWord: string;
  qWord: string;
  notQWord: string;
  pBadge: string;
  qBadge: string;
  makeLabel: (hasP: boolean, hasQ: boolean) => string;
  makeSub: (hasP: boolean, hasQ: boolean) => string;
  obsP: string;
  obsNotP: string;
  obsQ: string;
  obsNotQ: string;
}

const RULE_DOMAINS: RuleDomain[] = [
  {
    ruleText: "IF a tile is Blue, THEN it is a Circle.",
    pWord: "Blue",
    notPWord: "Red",
    qWord: "Circle",
    notQWord: "Square",
    pBadge: "COLOR",
    qBadge: "SHAPE",
    makeLabel: (p, q) => `${p ? "Blue" : "Red"} ${q ? "Circle" : "Square"}`,
    makeSub: (p, q) => `Color: ${p ? "Blue" : "Red"} · Shape: ${q ? "Circle" : "Square"}`,
    obsP: "Blue",
    obsNotP: "Red",
    obsQ: "Circle",
    obsNotQ: "Square",
  },
  {
    ruleText: "IF a badge is Gold, THEN it shows a Star.",
    pWord: "Gold",
    notPWord: "Silver",
    qWord: "Star",
    notQWord: "Bolt",
    pBadge: "METAL",
    qBadge: "ICON",
    makeLabel: (p, q) => `${p ? "Gold" : "Silver"} ${q ? "Star" : "Bolt"}`,
    makeSub: (p, q) => `Metal: ${p ? "Gold" : "Silver"} · Icon: ${q ? "Star" : "Bolt"}`,
    obsP: "Gold",
    obsNotP: "Silver",
    obsQ: "Star",
    obsNotQ: "Bolt",
  },
  {
    ruleText: "IF a bot is Flying, THEN it carries a Shield.",
    pWord: "Flying",
    notPWord: "Walker",
    qWord: "Shield",
    notQWord: "Scanner",
    pBadge: "MODE",
    qBadge: "GEAR",
    makeLabel: (p, q) => `${p ? "Flying" : "Walker"} ${q ? "Shield" : "Scanner"}`,
    makeSub: (p, q) => `Mode: ${p ? "Flying" : "Walker"} · Gear: ${q ? "Shield" : "Scanner"}`,
    obsP: "Flying",
    obsNotP: "Walker",
    obsQ: "Shield",
    obsNotQ: "Scanner",
  },
  {
    ruleText: "IF a card is Even, THEN it has a Leaf.",
    pWord: "Even",
    notPWord: "Odd",
    qWord: "Leaf",
    notQWord: "Flame",
    pBadge: "NUMBER",
    qBadge: "SYMBOL",
    makeLabel: (p, q) => `${p ? "Even" : "Odd"} ${q ? "Leaf" : "Flame"}`,
    makeSub: (p, q) => `Number: ${p ? "Even" : "Odd"} · Symbol: ${q ? "Leaf" : "Flame"}`,
    obsP: "Even",
    obsNotP: "Odd",
    obsQ: "Leaf",
    obsNotQ: "Flame",
  },
  {
    ruleText: "IF a pod is Solar, THEN it docks at Orbit.",
    pWord: "Solar",
    notPWord: "Ion",
    qWord: "Orbit",
    notQWord: "Base",
    pBadge: "FUEL",
    qBadge: "DOCK",
    makeLabel: (p, q) => `${p ? "Solar" : "Ion"} ${q ? "Orbit" : "Base"}`,
    makeSub: (p, q) => `Fuel: ${p ? "Solar" : "Ion"} · Dock: ${q ? "Orbit" : "Base"}`,
    obsP: "Solar",
    obsNotP: "Ion",
    obsQ: "Orbit",
    obsNotQ: "Base",
  },
];

interface WasonDomain {
  ruleText: string;
  p: string;
  notP: string;
  q: string;
  notQ: string;
  pType: string;
  qType: string;
}

const WASON_DOMAINS: WasonDomain[] = [
  {
    ruleText: "IF a card shows Blue on one side, THEN it shows Circle on the other side.",
    p: "Blue",
    notP: "Red",
    q: "Circle",
    notQ: "Square",
    pType: "COLOR",
    qType: "SHAPE",
  },
  {
    ruleText: "IF a card shows A on one side, THEN it shows 4 on the other side.",
    p: "A",
    notP: "K",
    q: "4",
    notQ: "7",
    pType: "LETTER",
    qType: "NUMBER",
  },
  {
    ruleText: "IF a card shows Dragon on one side, THEN it shows Crown on the other side.",
    p: "Dragon",
    notP: "Fox",
    q: "Crown",
    notQ: "Key",
    pType: "BEAST",
    qType: "BADGE",
  },
  {
    ruleText: "IF a card shows Solar on one side, THEN it shows Orbit on the other side.",
    p: "Solar",
    notP: "Ion",
    q: "Orbit",
    notQ: "Base",
    pType: "FUEL",
    qType: "DOCK",
  },
  {
    ruleText: "IF a card shows Gold on one side, THEN it shows Star on the other side.",
    p: "Gold",
    notP: "Silver",
    q: "Star",
    notQ: "Bolt",
    pType: "COLOR",
    qType: "ICON",
  },
];

export function generateIfThenTraps(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);

  if (tier === 1) {
    const dom = RULE_DOMAINS[randInt(rng, 0, RULE_DOMAINS.length - 1)];
    const rawTiles = [
      { id: "pq", p: true, q: true, label: dom.makeLabel(true, true), badge: "TILE", sub: dom.makeSub(true, true) },
      { id: "pnq", p: true, q: false, label: dom.makeLabel(true, false), badge: "TILE", sub: dom.makeSub(true, false) },
      { id: "npq", p: false, q: true, label: dom.makeLabel(false, true), badge: "TILE", sub: dom.makeSub(false, true) },
      { id: "npnq", p: false, q: false, label: dom.makeLabel(false, false), badge: "TILE", sub: dom.makeSub(false, false) },
    ];
    const shuffled = shuffle(rawTiles, rng);
    const breaker = rawTiles[1]; // P and NOT Q
    const choices = shuffled.map((t) => t.label);
    const prompt = `Rule: "${dom.ruleText}" Which ONE tile breaks the rule?`;

    return {
      node_id: "logic-if-then-traps",
      card_seed: cardSeed,
      prompt,
      widget: {
        kind: "rule_cards",
        rule_text: dom.ruleText,
        mode: "counterexample",
        cards: shuffled.map(({ id, label, badge, sub }) => ({ id, label, badge, sub })),
        choices,
        prompt,
      },
      answer: { kind: "choice", value: breaker.label },
      vocab_hints: ["if", "then", "rule", "counterexample", "converse", "inverse"],
      static_hints: {
        logic_converse_trap: `Careful! "${dom.makeLabel(false, true)}" is ${dom.notPWord}, not ${dom.pWord}. The rule only promises what happens when a tile IS ${dom.pWord}.`,
        logic_inverse_trap: `Careful! "${dom.makeLabel(false, false)}" does not start with ${dom.pWord}, so it cannot break the rule.`,
        logic_contradiction: `A counterexample must make the IF part TRUE (${dom.pWord}) and the THEN part FALSE (not ${dom.qWord}).`,
        default: `Find the tile that matches the IF part (${dom.pWord}) yet fails the THEN part (is NOT ${dom.qWord}).`,
      },
      walkthrough_steps: [
        `An IF–THEN rule is ONLY broken when the IF part is TRUE (${dom.pWord}) and the THEN part is FALSE (not ${dom.qWord}).`,
        `${dom.makeLabel(true, true)} obeys the rule. ${dom.makeLabel(false, true)} and ${dom.makeLabel(false, false)} are ${dom.notPWord}, so the rule makes no promise about them.`,
        `Only ${breaker.label} is ${dom.pWord} without being ${dom.qWord}. Counterexample: ${breaker.label}.`,
      ],
    };
  }

  if (tier === 2) {
    const dom = RULE_DOMAINS[randInt(rng, 0, RULE_DOMAINS.length - 1)];
    const scenario = randInt(rng, 0, 3);
    const choices = ["MUST BE", "CANNOT BE", "CAN'T TELL"];

    let knownLabel: string;
    let knownSub: string;
    let question: string;
    let answerVal: "MUST BE" | "CANNOT BE" | "CAN'T TELL";
    let steps: string[];
    let defaultHint: string;

    if (scenario === 0) {
      // Modus Ponens (P -> therefore Q)
      knownLabel = dom.obsP;
      knownSub = `Other side: hidden (${dom.qBadge})`;
      question = `Is it ${dom.qWord}?`;
      answerVal = "MUST BE";
      defaultHint = `The IF part (${dom.pWord}) is true! Follow the arrow forward.`;
      steps = [
        `The rule says: IF ${dom.pWord}, THEN ${dom.qWord}.`,
        `We already see ${dom.pWord}, so the IF condition is triggered.`,
        `Following the rule forward, the other side MUST BE ${dom.qWord}.`,
      ];
    } else if (scenario === 1) {
      // Modus Tollens (not Q -> therefore not P)
      knownLabel = dom.obsNotQ;
      knownSub = `Other side: hidden (${dom.pBadge})`;
      question = `Is it ${dom.pWord}?`;
      answerVal = "CANNOT BE";
      defaultHint = `Imagine it were ${dom.pWord}—would that break the rule against ${dom.notQWord}?`;
      steps = [
        `The rule says: IF ${dom.pWord}, THEN ${dom.qWord}.`,
        `If the hidden side were ${dom.pWord}, the card would have to show ${dom.qWord}, contradicting ${dom.notQWord}!`,
        `Therefore, the hidden side CANNOT BE ${dom.pWord}.`,
      ];
    } else if (scenario === 2) {
      // Converse trap (Q -> ? P)
      knownLabel = dom.obsQ;
      knownSub = `Other side: hidden (${dom.pBadge})`;
      question = `Is it ${dom.pWord}?`;
      answerVal = "CAN'T TELL";
      defaultHint = `Watch out for the converse trap! Can a ${dom.notPWord} card ALSO be ${dom.qWord}?`;
      steps = [
        `The rule says: IF ${dom.pWord}, THEN ${dom.qWord}. It does NOT say the reverse (IF ${dom.qWord}, THEN ${dom.pWord}).`,
        `Both ${dom.makeLabel(true, true)} and ${dom.makeLabel(false, true)} obey the rule.`,
        `Since we only see ${dom.qWord}, we CAN'T TELL if the hidden side is ${dom.pWord}.`,
      ];
    } else {
      // Inverse trap (not P -> ? Q)
      knownLabel = dom.obsNotP;
      knownSub = `Other side: hidden (${dom.qBadge})`;
      question = `Is it ${dom.qWord}?`;
      answerVal = "CAN'T TELL";
      defaultHint = `Watch out for the inverse trap! Does the rule say anything about ${dom.notPWord} cards?`;
      steps = [
        `The rule only promises what happens for ${dom.pWord} cards. It makes NO rule about ${dom.notPWord} cards.`,
        `Both ${dom.makeLabel(false, true)} and ${dom.makeLabel(false, false)} obey the rule.`,
        `Since we only see ${dom.notPWord}, we CAN'T TELL if the hidden side is ${dom.qWord}.`,
      ];
    }

    const prompt = `Rule: "${dom.ruleText}" You observe: ${knownLabel}. ${question}`;
    return {
      node_id: "logic-if-then-traps",
      card_seed: cardSeed,
      prompt,
      widget: {
        kind: "rule_cards",
        rule_text: dom.ruleText,
        mode: "deduce",
        cards: [{ id: "observed", label: knownLabel, badge: "KNOWN", sub: knownSub }],
        choices,
        prompt,
      },
      answer: { kind: "choice", value: answerVal },
      vocab_hints: ["if", "then", "rule", "converse", "inverse", "contrapositive"],
      static_hints: {
        logic_converse_trap: `Converse trap! "IF ${dom.pWord}, THEN ${dom.qWord}" does NOT mean "IF ${dom.qWord}, THEN ${dom.pWord}".`,
        logic_inverse_trap: `Inverse trap! When the IF part is false (${dom.notPWord}), the rule stays silent—either outcome is allowed.`,
        logic_contradiction: `Test both possibilities against "${dom.ruleText}" to see if one breaks the rule.`,
        default: defaultHint,
      },
      walkthrough_steps: steps,
    };
  }

  // Tier 3: Wason 4-card minimum flip
  const w = WASON_DOMAINS[randInt(rng, 0, WASON_DOMAINS.length - 1)];
  const cards = shuffle(
    [
      { id: "p", label: w.p, badge: w.pType, sub: "Flip to test?" },
      { id: "np", label: w.notP, badge: w.pType, sub: "Flip to test?" },
      { id: "q", label: w.q, badge: w.qType, sub: "Flip to test?" },
      { id: "nq", label: w.notQ, badge: w.qType, sub: "Flip to test?" },
    ],
    rng,
  );
  const answerPair = `${w.p} & ${w.notQ}`;
  const choices = shuffle(
    [
      answerPair,
      `${w.p} & ${w.q}`,
      `${w.notP} & ${w.notQ}`,
      `${w.notP} & ${w.q}`,
    ],
    rng,
  );
  const prompt = `Rule: "${w.ruleText}" Which TWO cards MUST you flip to check if the rule is broken?`;

  return {
    node_id: "logic-if-then-traps",
    card_seed: cardSeed,
    prompt,
    widget: {
      kind: "rule_cards",
      rule_text: w.ruleText,
      mode: "wason",
      cards,
      choices,
      prompt,
    },
    answer: { kind: "choice", value: answerPair },
    vocab_hints: ["if", "then", "rule", "counterexample", "converse", "inverse"],
    static_hints: {
      logic_converse_trap: `Don't flip "${w.q}"—a rulebreaker must be ${w.p} AND ${w.notQ}. Even if ${w.notP} sits behind ${w.q}, the rule isn't broken!`,
      logic_inverse_trap: `Don't flip "${w.notP}"—the rule makes no promise about cards that do not show ${w.p}.`,
      logic_contradiction: `Ask for each card: "Could the hidden side create (${w.p} + ${w.notQ})?"`,
      default: `You must flip "${w.p}" (to confirm ${w.q} is on back) and whichever card could secretly hide "${w.p}".`,
    },
    walkthrough_steps: [
      `A card breaks the rule ONLY if it combines ${w.p} on one side with ${w.notQ} on the other.`,
      `Flip ${w.p} (if ${w.notQ} is behind it, busted!). Skip ${w.notP} (the rule says nothing about ${w.notP}).`,
      `Skip ${w.q} (it already satisfies THEN, so either back is legal). Flip ${w.notQ} (if ${w.p} is behind it, busted!). Answer: ${answerPair}.`,
    ],
  };
}

// =============================================================================
// 2. logic-knights-knaves
//    Real 2^n truth-table solver guaranteeing UNIQUE valid assignment!
//    Tiers 1-2: 2 characters (all 4 assignments as choices)
//    Tier 3: 3 characters (4 choices: unique solution + 3 distractors)
// =============================================================================

const NAME_TRIOS: Array<[string, string, string]> = [
  ["Ari", "Bo", "Cy"],
  ["Maya", "Leo", "Zoe"],
  ["Kai", "Nora", "Jett"],
  ["Sora", "Ren", "Hana"],
  ["Eva", "Gus", "Lin"],
  ["Pax", "Ria", "Sol"],
];

interface KKStatement {
  text: (names: string[]) => string;
  eval: (a: boolean[]) => boolean;
}

interface KKTemplate {
  n: 2 | 3;
  statements: KKStatement[];
}

const KK_TIER1_TEMPLATES: KKTemplate[] = [
  {
    n: 2,
    statements: [
      { text: (n) => `${n[1]} is a Knave.`, eval: (a) => !a[1] },
      { text: () => "Both of us are the same type.", eval: (a) => a[0] === a[1] },
    ],
  },
  {
    n: 2,
    statements: [
      { text: () => "Both of us are Knaves.", eval: (a) => !a[0] && !a[1] },
      { text: (n) => `${n[0]} is a Knave.`, eval: (a) => !a[0] },
    ],
  },
  {
    n: 2,
    statements: [
      { text: () => "At least one of us is a Knight.", eval: (a) => a[0] || a[1] },
      { text: (n) => `${n[0]} is a Knave.`, eval: (a) => !a[0] },
    ],
  },
  {
    n: 2,
    statements: [
      { text: () => "Both of us are Knaves.", eval: (a) => !a[0] && !a[1] },
      { text: () => "At least one of us is a Knight.", eval: (a) => a[0] || a[1] },
    ],
  },
  {
    n: 2,
    statements: [
      { text: () => "We are different types.", eval: (a) => a[0] !== a[1] },
      { text: (n) => `${n[0]} is a Knight.`, eval: (a) => a[0] },
    ],
  },
];

const KK_TIER2_TEMPLATES: KKTemplate[] = [
  {
    n: 2,
    statements: [
      { text: () => "At least one of us is a Knave.", eval: (a) => !a[0] || !a[1] },
      { text: () => "Both of us are Knights.", eval: (a) => a[0] && a[1] },
    ],
  },
  {
    n: 2,
    statements: [
      { text: () => "We are the same type.", eval: (a) => a[0] === a[1] },
      { text: () => "Both of us are Knights.", eval: (a) => a[0] && a[1] },
    ],
  },
  {
    n: 2,
    statements: [
      { text: () => "Exactly one of us is a Knight.", eval: (a) => a[0] !== a[1] },
      { text: () => "We are the same type.", eval: (a) => a[0] === a[1] },
    ],
  },
  {
    n: 2,
    statements: [
      { text: () => "Both of us are the same type.", eval: (a) => a[0] === a[1] },
      { text: (n) => `${n[0]} is a Knave.`, eval: (a) => !a[0] },
    ],
  },
  {
    n: 2,
    statements: [
      { text: (n) => `If I am a Knight, then ${n[1]} is a Knave.`, eval: (a) => !a[0] || !a[1] },
      { text: (n) => `${n[0]} and I are both Knaves.`, eval: (a) => !a[0] && !a[1] },
    ],
  },
  {
    n: 2,
    statements: [
      { text: () => "Both of us are Knights.", eval: (a) => a[0] && a[1] },
      { text: (n) => `${n[0]} is a Knight and I am a Knave.`, eval: (a) => a[0] && !a[1] },
    ],
  },
  {
    n: 2,
    statements: [
      { text: () => "We are the same type.", eval: (a) => a[0] === a[1] },
      { text: (n) => `${n[0]} is a Knight.`, eval: (a) => a[0] },
    ],
  },
];

const KK_TIER3_TEMPLATES: KKTemplate[] = [
  {
    n: 3,
    statements: [
      { text: () => "All three of us are Knaves.", eval: (a) => !a[0] && !a[1] && !a[2] },
      { text: () => "Exactly one of us is a Knight.", eval: (a) => Number(a[0]) + Number(a[1]) + Number(a[2]) === 1 },
      { text: () => "At least two of us are Knaves.", eval: (a) => Number(!a[0]) + Number(!a[1]) + Number(!a[2]) >= 2 },
    ],
  },
  {
    n: 3,
    statements: [
      { text: (n) => `${n[1]} is a Knave.`, eval: (a) => !a[1] },
      { text: (n) => `${n[0]} and ${n[2]} are the same type.`, eval: (a) => a[0] === a[2] },
      { text: (n) => `${n[0]} is a Knight and ${n[1]} is a Knight.`, eval: (a) => a[0] && a[1] },
    ],
  },
  {
    n: 3,
    statements: [
      { text: () => "Exactly two of us are Knights.", eval: (a) => Number(a[0]) + Number(a[1]) + Number(a[2]) === 2 },
      { text: (n) => `${n[2]} is a Knave.`, eval: (a) => !a[2] },
      { text: (n) => `${n[0]} and ${n[1]} are both Knights.`, eval: (a) => a[0] && a[1] },
    ],
  },
  {
    n: 3,
    statements: [
      { text: (n) => `${n[1]} and ${n[2]} are both Knaves.`, eval: (a) => !a[1] && !a[2] },
      { text: (n) => `${n[0]} is a Knave.`, eval: (a) => !a[0] },
      { text: (n) => `${n[0]} and ${n[1]} are different types.`, eval: (a) => a[0] !== a[1] },
    ],
  },
  {
    n: 3,
    statements: [
      { text: () => "At least two of us are Knights.", eval: (a) => Number(a[0]) + Number(a[1]) + Number(a[2]) >= 2 },
      { text: (n) => `${n[0]} is a Knave.`, eval: (a) => !a[0] },
      { text: (n) => `${n[0]} and ${n[1]} are both Knaves.`, eval: (a) => !a[0] && !a[1] },
    ],
  },
  {
    n: 3,
    statements: [
      { text: (n) => `${n[1]} is a Knight.`, eval: (a) => a[1] },
      { text: (n) => `${n[2]} is a Knave.`, eval: (a) => !a[2] },
      { text: () => "All three of us are Knights.", eval: (a) => a[0] && a[1] && a[2] },
    ],
  },
];

function solveKnightsKnaves(template: KKTemplate): {
  solutions: boolean[][];
  allAssignments: boolean[][];
} {
  const n = template.n;
  const total = 1 << n;
  const allAssignments: boolean[][] = [];
  const solutions: boolean[][] = [];

  for (let mask = 0; mask < total; mask += 1) {
    const a: boolean[] = [];
    for (let i = 0; i < n; i += 1) {
      a.push(((mask >> (n - 1 - i)) & 1) === 1);
    }
    allAssignments.push(a);
    const ok = template.statements.every((stmt, i) => a[i] === stmt.eval(a));
    if (ok) solutions.push(a);
  }
  return { solutions, allAssignments };
}

function formatAssignment(a: boolean[], ids: string[]): string {
  return a.map((isKnight, i) => `${ids[i]}: ${isKnight ? "Knight" : "Knave"}`).join(", ");
}

function roleWord(isKnight: boolean): string {
  return isKnight ? "Knight" : "Knave";
}

export function generateKnightsKnaves(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const rawPool =
    tier === 1 ? KK_TIER1_TEMPLATES : tier === 2 ? KK_TIER2_TEMPLATES : KK_TIER3_TEMPLATES;

  // Keep only templates strictly verified to have EXACTLY 1 solution
  const validPool = rawPool.filter((t) => solveKnightsKnaves(t).solutions.length === 1);
  if (validPool.length === 0) {
    throw new Error(`No unique Knights & Knaves templates available for tier ${tier}`);
  }

  const base = validPool[randInt(rng, 0, validPool.length - 1)];
  const n = base.n;
  const ids = n === 2 ? ["A", "B"] : ["A", "B", "C"];
  const pickedNames = NAME_TRIOS[randInt(rng, 0, NAME_TRIOS.length - 1)].slice(0, n);

  // Shuffle speaker slots while keeping logical equivalence!
  const perm = shuffle(
    Array.from({ length: n }, (_, i) => i),
    rng,
  );
  const invPerm = new Array<number>(n);
  perm.forEach((origIdx, newIdx) => {
    invPerm[origIdx] = newIdx;
  });

  const remapped: KKTemplate = {
    n,
    statements: perm.map((origSpeakerIdx) => {
      const origStmt = base.statements[origSpeakerIdx];
      return {
        text: (newNames: string[]) => origStmt.text(invPerm.map((ni) => newNames[ni])),
        eval: (newA: boolean[]) => origStmt.eval(invPerm.map((ni) => newA[ni])),
      };
    }),
  };

  const { solutions, allAssignments } = solveKnightsKnaves(remapped);
  if (solutions.length !== 1) {
    throw new Error("Knights & Knaves permutation violated unique-solution invariant");
  }
  const solution = solutions[0];
  const answerStr = formatAssignment(solution, ids);

  // Build choices: all 4 for 2-char puzzles, or unique + 3 plausible distractors for 3-char
  const wrongAssignments = allAssignments.filter((a) => formatAssignment(a, ids) !== answerStr);
  const pickedWrong =
    n === 2 ? wrongAssignments : shuffle(wrongAssignments, rng).slice(0, 3);
  const choices = shuffle(
    [answerStr, ...pickedWrong.map((a) => formatAssignment(a, ids))],
    rng,
  );

  const characters = remapped.statements.map((stmt, i) => ({
    id: ids[i],
    name: `${ids[i]} (${pickedNames[i]})`,
    quote: stmt.text(ids),
  }));

  // Auto-generate contradiction walkthrough steps!
  const steps: string[] = [];
  for (const wrong of pickedWrong.slice(0, n === 2 ? 3 : 2)) {
    const label = formatAssignment(wrong, ids);
    const badIdx = remapped.statements.findIndex((stmt, i) => wrong[i] !== stmt.eval(wrong));
    if (badIdx >= 0) {
      const claimed = remapped.statements[badIdx].eval(wrong);
      steps.push(
        `Test "${label}": ${ids[badIdx]} is a ${roleWord(wrong[badIdx])}, yet their quote "${characters[badIdx].quote}" is ${claimed ? "TRUE" : "FALSE"} — contradiction!`,
      );
    }
  }
  steps.push(
    `Test "${answerStr}": every character's role matches the truth of their quote. Unique answer: ${answerStr}.`,
  );

  const prompt =
    "Knights ALWAYS tell the truth. Knaves ALWAYS lie. Which assignment works with zero contradictions?";

  return {
    node_id: "logic-knights-knaves",
    card_seed: cardSeed,
    prompt,
    widget: {
      kind: "truth_island",
      characters,
      choices,
      prompt,
    },
    answer: { kind: "choice", value: answerStr },
    vocab_hints: ["knight", "knave", "true", "false", "contradiction"],
    static_hints: {
      logic_contradiction: `Plug each choice into ${ids[0]}'s quote first: a Knight's quote must be TRUE and a Knave's quote must be FALSE.`,
      logic_missing_constraint: `Every character on the island must match their quote—not just one of them!`,
      default: `Pick one choice and test every speaker one by one: Knights say TRUE statements, Knaves say FALSE statements.`,
    },
    walkthrough_steps: steps,
  };
}

// =============================================================================
// 3. logic-venn-sets
//    Tier 1: Placement ("Left only" | "Right only" | "Both" | "Neither")
//    Tier 2: 2-rule syllogism possibility ("GUARANTEED" | "POSSIBLE" | "IMPOSSIBLE")
//    Tier 3: 3-set chain syllogism possibility ("GUARANTEED" | "POSSIBLE" | "IMPOSSIBLE")
// =============================================================================

interface VennPlaceSpec {
  leftLabel: string;
  rightLabel: string;
  testLeft: (val: number | string) => boolean;
  testRight: (val: number | string) => boolean;
  candidates: Array<{ val: number | string; display: string }>;
}

const VENN_PLACE_SPECS: VennPlaceSpec[] = [
  {
    leftLabel: "Even number",
    rightLabel: "Greater than 10",
    testLeft: (v) => Number(v) % 2 === 0,
    testRight: (v) => Number(v) > 10,
    candidates: [
      { val: 6, display: "6" },
      { val: 8, display: "8" },
      { val: 13, display: "13" },
      { val: 15, display: "15" },
      { val: 14, display: "14" },
      { val: 18, display: "18" },
      { val: 5, display: "5" },
      { val: 9, display: "9" },
    ],
  },
  {
    leftLabel: "Multiple of 3",
    rightLabel: "Multiple of 4",
    testLeft: (v) => Number(v) % 3 === 0,
    testRight: (v) => Number(v) % 4 === 0,
    candidates: [
      { val: 9, display: "9" },
      { val: 15, display: "15" },
      { val: 8, display: "8" },
      { val: 16, display: "16" },
      { val: 12, display: "12" },
      { val: 24, display: "24" },
      { val: 7, display: "7" },
      { val: 11, display: "11" },
    ],
  },
  {
    leftLabel: "Divisible by 2",
    rightLabel: "Divisible by 5",
    testLeft: (v) => Number(v) % 2 === 0,
    testRight: (v) => Number(v) % 5 === 0,
    candidates: [
      { val: 4, display: "4" },
      { val: 8, display: "8" },
      { val: 15, display: "15" },
      { val: 25, display: "25" },
      { val: 10, display: "10" },
      { val: 20, display: "20" },
      { val: 7, display: "7" },
      { val: 13, display: "13" },
    ],
  },
  {
    leftLabel: "Starts with a vowel",
    rightLabel: "5 or more letters",
    testLeft: (v) => /^[AEIOU]/i.test(String(v)),
    testRight: (v) => String(v).length >= 5,
    candidates: [
      { val: "Owl", display: "Owl" },
      { val: "Ant", display: "Ant" },
      { val: "Tiger", display: "Tiger" },
      { val: "Shark", display: "Shark" },
      { val: "Eagle", display: "Eagle" },
      { val: "Otter", display: "Otter" },
      { val: "Fox", display: "Fox" },
      { val: "Wolf", display: "Wolf" },
    ],
  },
  {
    leftLabel: "Ends in 0 or 5",
    rightLabel: "Less than 20",
    testLeft: (v) => Number(v) % 5 === 0,
    testRight: (v) => Number(v) < 20,
    candidates: [
      { val: 25, display: "25" },
      { val: 35, display: "35" },
      { val: 12, display: "12" },
      { val: 17, display: "17" },
      { val: 10, display: "10" },
      { val: 15, display: "15" },
      { val: 22, display: "22" },
      { val: 28, display: "28" },
    ],
  },
];

const SET_NOUN_TRIPLES: Array<[string, string, string, string]> = [
  ["Zorps", "Bleeps", "Gleems", "Pip"],
  ["Gliders", "Flyers", "Sky-Bots", "Aero"],
  ["Fangs", "Sprinters", "Hunters", "Rex"],
  ["Pebbles", "Crystals", "Relics", "Luma"],
  ["Scooters", "Cruisers", "Racers", "Dash"],
];

type SyllogismAnswer = "GUARANTEED" | "POSSIBLE" | "IMPOSSIBLE";

interface Syllogism2Case {
  rules: (a: string, b: string, x: string) => string[];
  question: (a: string, b: string, x: string) => string;
  target: (a: string, b: string, x: string) => string;
  answer: SyllogismAnswer;
  explain: (a: string, b: string, x: string) => string[];
}

const SYLLOGISM_2_CASES: Syllogism2Case[] = [
  {
    rules: (a, b, x) => [`All ${a} are ${b}.`, `${x} is one of the ${a}.`],
    question: (_a, b, x) => `Based on the rules, is "${x} is one of the ${b}" guaranteed, possible, or impossible?`,
    target: (_a, b, x) => `${x} is one of the ${b}`,
    answer: "GUARANTEED",
    explain: (a, b, x) => [
      `Because ALL ${a} sit inside the ${b} bubble, there is no space for any ${a} outside ${b}.`,
      `${x} is inside ${a}, so ${x} MUST also be inside ${b}.`,
      `Answer: GUARANTEED.`,
    ],
  },
  {
    rules: (a, b, x) => [`All ${a} are ${b}.`, `${x} is NOT one of the ${b}.`],
    question: (a, _b, x) => `Based on the rules, is "${x} is one of the ${a}" guaranteed, possible, or impossible?`,
    target: (a, _b, x) => `${x} is one of the ${a}`,
    answer: "IMPOSSIBLE",
    explain: (a, b, x) => [
      `The entire ${a} bubble lives inside the ${b} bubble.`,
      `${x} is OUTSIDE ${b}, so ${x} cannot possibly sneak inside ${a}.`,
      `Answer: IMPOSSIBLE.`,
    ],
  },
  {
    rules: (a, b, x) => [`All ${a} are ${b}.`, `${x} is one of the ${b}.`],
    question: (a, _b, x) => `Based on the rules, is "${x} is one of the ${a}" guaranteed, possible, or impossible?`,
    target: (a, _b, x) => `${x} is one of the ${a}`,
    answer: "POSSIBLE",
    explain: (a, b, x) => [
      `The ${a} bubble sits inside ${b}, so ${b} can have extra room outside ${a}.`,
      `${x} could be inside ${a}, OR in the outer ring of ${b} only (converse trap!).`,
      `Answer: POSSIBLE.`,
    ],
  },
  {
    rules: (a, b, x) => [`All ${a} are ${b}.`, `${x} is NOT one of the ${a}.`],
    question: (_a, b, x) => `Based on the rules, is "${x} is one of the ${b}" guaranteed, possible, or impossible?`,
    target: (_a, b, x) => `${x} is one of the ${b}`,
    answer: "POSSIBLE",
    explain: (a, b, x) => [
      `Being outside ${a} does NOT force ${x} outside ${b}!`,
      `${x} could sit in "${b} only" OR completely outside both bubbles.`,
      `Answer: POSSIBLE.`,
    ],
  },
  {
    rules: (a, b, x) => [`No ${a} are ${b}.`, `${x} is one of the ${a}.`],
    question: (_a, b, x) => `Based on the rules, is "${x} is one of the ${b}" guaranteed, possible, or impossible?`,
    target: (_a, b, x) => `${x} is one of the ${b}`,
    answer: "IMPOSSIBLE",
    explain: (a, b, x) => [
      `"No ${a} are ${b}" means the overlap ("Both") region is completely EMPTY.`,
      `Since ${x} is inside ${a}, ${x} can never be inside ${b}.`,
      `Answer: IMPOSSIBLE.`,
    ],
  },
  {
    rules: (a, b, x) => [`No ${a} are ${b}.`, `${x} is NOT one of the ${a}.`],
    question: (_a, b, x) => `Based on the rules, is "${x} is one of the ${b}" guaranteed, possible, or impossible?`,
    target: (_a, b, x) => `${x} is one of the ${b}`,
    answer: "POSSIBLE",
    explain: (a, b, x) => [
      `The ${a} and ${b} bubbles do not overlap at all.`,
      `Knowing ${x} is outside ${a} still leaves two places: inside ${b}, or in Neither.`,
      `Answer: POSSIBLE.`,
    ],
  },
  {
    rules: (a, b, x) => [`Some ${a} are ${b}.`, `${x} is one of the ${a}.`],
    question: (_a, b, x) => `Based on the rules, is "${x} is one of the ${b}" guaranteed, possible, or impossible?`,
    target: (_a, b, x) => `${x} is one of the ${b}`,
    answer: "POSSIBLE",
    explain: (a, b, x) => [
      `"Some ${a} are ${b}" only guarantees the overlap has at least one member.`,
      `${x} might be in the overlap, or in "${a} only".`,
      `Answer: POSSIBLE.`,
    ],
  },
];

interface Syllogism3Case {
  rules: (a: string, b: string, c: string) => string[];
  target: (a: string, b: string, c: string) => string;
  answer: SyllogismAnswer;
  explain: (a: string, b: string, c: string) => string[];
}

const SYLLOGISM_3_CASES: Syllogism3Case[] = [
  {
    rules: (a, b, c) => [`All ${a} are ${b}.`, `All ${b} are ${c}.`],
    target: (a, _b, c) => `All ${a} are ${c}.`,
    answer: "GUARANTEED",
    explain: (a, b, c) => [
      `Picture nested bubbles: ${a} sits inside ${b}, and ${b} sits inside ${c}.`,
      `So every single ${a} must also sit inside ${c}.`,
      `Answer: GUARANTEED.`,
    ],
  },
  {
    rules: (a, b, c) => [`All ${a} are ${b}.`, `All ${b} are ${c}.`],
    target: (a, _b, c) => `All ${c} are ${a}.`,
    answer: "POSSIBLE",
    explain: (a, b, c) => [
      `${a} sits inside ${b} inside ${c}, so ${c} could be bigger than ${a}!`,
      `We cannot flip the arrows backwards (converse trap).`,
      `Answer: POSSIBLE.`,
    ],
  },
  {
    rules: (a, b, c) => [`All ${a} are ${b}.`, `No ${b} are ${c}.`],
    target: (a, _b, c) => `Some ${a} are ${c}.`,
    answer: "IMPOSSIBLE",
    explain: (a, b, c) => [
      `Every ${a} is inside ${b}, and the ${b} bubble never touches ${c}.`,
      `So ${a} and ${c} can never overlap!`,
      `Answer: IMPOSSIBLE.`,
    ],
  },
  {
    rules: (a, b, c) => [`All ${a} are ${b}.`, `No ${b} are ${c}.`],
    target: (a, _b, c) => `No ${a} are ${c}.`,
    answer: "GUARANTEED",
    explain: (a, b, c) => [
      `All ${a} live inside ${b}, and ${b} is completely cut off from ${c}.`,
      `Therefore NO ${a} can ever be in ${c}.`,
      `Answer: GUARANTEED.`,
    ],
  },
  {
    rules: (a, b, c) => [`Some ${a} are ${b}.`, `All ${b} are ${c}.`],
    target: (a, _b, c) => `Some ${a} are ${c}.`,
    answer: "GUARANTEED",
    explain: (a, b, c) => [
      `Pick one member that is in both ${a} and ${b}.`,
      `Since ALL ${b} are inside ${c}, that exact member must also be in ${c}!`,
      `Answer: GUARANTEED.`,
    ],
  },
  {
    rules: (a, b, c) => [`Some ${a} are ${b}.`, `All ${b} are ${c}.`],
    target: (a, _b, c) => `All ${a} are ${c}.`,
    answer: "POSSIBLE",
    explain: (a, b, c) => [
      `Some ${a} are guaranteed to be in ${c}, but other ${a} outside ${b} might sit outside ${c}.`,
      `So ALL ${a} being ${c} is not forced—only possible.`,
      `Answer: POSSIBLE.`,
    ],
  },
  {
    rules: (a, b, c) => [`No ${a} are ${b}.`, `All ${c} are ${b}.`],
    target: (a, _b, c) => `Some ${a} are ${c}.`,
    answer: "IMPOSSIBLE",
    explain: (a, b, c) => [
      `The entire ${c} bubble lives inside ${b}, while ${a} never touches ${b}.`,
      `So ${a} and ${c} cannot overlap at all.`,
      `Answer: IMPOSSIBLE.`,
    ],
  },
  {
    rules: (a, b, c) => [`No ${a} are ${b}.`, `No ${b} are ${c}.`],
    target: (a, _b, c) => `No ${a} are ${c}.`,
    answer: "POSSIBLE",
    explain: (a, b, c) => [
      `Both ${a} and ${c} stay outside ${b}, yet they might still overlap each other outside ${b}!`,
      `Knowing neither touches ${b} does NOT keep them apart.`,
      `Answer: POSSIBLE.`,
    ],
  },
  {
    rules: (a, b, c) => [`All ${a} are ${b}.`, `Some ${b} are ${c}.`],
    target: (a, _b, c) => `Some ${a} are ${c}.`,
    answer: "POSSIBLE",
    explain: (a, b, c) => [
      `The ${b} members that touch ${c} might sit in the part of ${b} OUTSIDE ${a}.`,
      `So ${a} and ${c} might overlap, or might not!`,
      `Answer: POSSIBLE.`,
    ],
  },
  {
    rules: (a, b, c) => [`All ${a} are ${b}.`, `All ${c} are ${b}.`],
    target: (a, _b, c) => `Some ${a} are ${c}.`,
    answer: "POSSIBLE",
    explain: (a, b, c) => [
      `Both ${a} and ${c} sit inside the big ${b} bubble.`,
      `They could overlap inside ${b}, or sit side-by-side without touching.`,
      `Answer: POSSIBLE.`,
    ],
  },
  {
    rules: (a, b, c) => [`Some ${a} are ${b}.`, `No ${b} are ${c}.`],
    target: (a, _b, c) => `All ${a} are ${c}.`,
    answer: "IMPOSSIBLE",
    explain: (a, b, c) => [
      `At least one ${a} is inside ${b}, and NO ${b} can ever be inside ${c}.`,
      `That single member proves not all ${a} can be ${c}.`,
      `Answer: IMPOSSIBLE.`,
    ],
  },
];

export function generateVennSets(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);

  if (tier === 1) {
    const spec = VENN_PLACE_SPECS[randInt(rng, 0, VENN_PLACE_SPECS.length - 1)];
    const candidate = spec.candidates[randInt(rng, 0, spec.candidates.length - 1)];
    const inLeft = spec.testLeft(candidate.val);
    const inRight = spec.testRight(candidate.val);

    let answerVal: "Left only" | "Right only" | "Both" | "Neither";
    if (inLeft && inRight) answerVal = "Both";
    else if (inLeft) answerVal = "Left only";
    else if (inRight) answerVal = "Right only";
    else answerVal = "Neither";

    const choices = ["Left only", "Right only", "Both", "Neither"];
    const prompt = `Where does "${candidate.display}" belong in the Venn diagram?`;

    return {
      node_id: "logic-venn-sets",
      card_seed: cardSeed,
      prompt,
      widget: {
        kind: "venn_logic",
        left_label: spec.leftLabel,
        right_label: spec.rightLabel,
        rules: [
          `Left bubble: ${spec.leftLabel}`,
          `Right bubble: ${spec.rightLabel}`,
        ],
        target_item: candidate.display,
        choices,
        prompt,
      },
      answer: { kind: "choice", value: answerVal },
      vocab_hints: ["all", "some", "none", "both", "neither", "set"],
      static_hints: {
        logic_missing_constraint: `Check BOTH rules for "${candidate.display}"—don't stop after checking just the left bubble!`,
        logic_contradiction: `Left rule ("${spec.leftLabel}") is ${inLeft ? "TRUE" : "FALSE"} for ${candidate.display}. Now check the right rule!`,
        default: `Test "${candidate.display}" against "${spec.leftLabel}" AND "${spec.rightLabel}".`,
      },
      walkthrough_steps: [
        `Check Left ("${spec.leftLabel}") for ${candidate.display}: ${inLeft ? "YES" : "NO"}.`,
        `Check Right ("${spec.rightLabel}") for ${candidate.display}: ${inRight ? "YES" : "NO"}.`,
        `So "${candidate.display}" belongs in: ${answerVal}.`,
      ],
    };
  }

  const [setA, setB, setC, sampleX] = SET_NOUN_TRIPLES[randInt(rng, 0, SET_NOUN_TRIPLES.length - 1)];
  const choices: SyllogismAnswer[] = ["GUARANTEED", "POSSIBLE", "IMPOSSIBLE"];

  if (tier === 2) {
    const c = SYLLOGISM_2_CASES[randInt(rng, 0, SYLLOGISM_2_CASES.length - 1)];
    const rules = c.rules(setA, setB, sampleX);
    const targetItem = c.target(setA, setB, sampleX);
    const prompt = c.question(setA, setB, sampleX);

    return {
      node_id: "logic-venn-sets",
      card_seed: cardSeed,
      prompt,
      widget: {
        kind: "venn_logic",
        left_label: setA,
        right_label: setB,
        rules,
        target_item: targetItem,
        choices,
        prompt,
      },
      answer: { kind: "choice", value: c.answer },
      vocab_hints: ["all", "some", "none", "both", "neither", "set"],
      static_hints: {
        logic_converse_trap: `Careful! Just because ${setA} sits inside ${setB} does NOT mean every ${setB} must be inside ${setA}.`,
        logic_inverse_trap: `Careful! Being outside ${setA} does not lock an item out of ${setB}.`,
        default: `Draw the two bubbles on paper and check if there is a legal spot where the statement is TRUE and a legal spot where it is FALSE.`,
      },
      walkthrough_steps: c.explain(setA, setB, sampleX),
    };
  }

  // Tier 3: 3-set chain syllogism
  const c = SYLLOGISM_3_CASES[randInt(rng, 0, SYLLOGISM_3_CASES.length - 1)];
  const rules = c.rules(setA, setB, setC);
  const targetItem = c.target(setA, setB, setC);
  const prompt = `Using the two rules, is "${targetItem}" GUARANTEED, POSSIBLE, or IMPOSSIBLE?`;

  return {
    node_id: "logic-venn-sets",
    card_seed: cardSeed,
    prompt,
    widget: {
      kind: "venn_logic",
      left_label: setA,
      right_label: setC,
      rules,
      target_item: targetItem,
      choices,
      prompt,
    },
    answer: { kind: "choice", value: c.answer },
    vocab_hints: ["all", "some", "none", "both", "neither", "syllogism"],
    static_hints: {
      logic_converse_trap: `Watch the bubble direction! You cannot reverse "All X are Y" into "All Y are X".`,
      logic_contradiction: `Try sketching one diagram where "${targetItem}" is true and another where it is false.`,
      default: `Connect the middle set (${setB}) between ${setA} and ${setC}. Only answer GUARANTEED if every possible drawing forces it.`,
    },
    walkthrough_steps: c.explain(setA, setB, setC),
  };
}

export const FORMAL_LOGIC_GENERATORS: Record<
  string,
  (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput
> = {
  "logic-if-then-traps": generateIfThenTraps,
  "logic-knights-knaves": generateKnightsKnaves,
  "logic-venn-sets": generateVennSets,
};
