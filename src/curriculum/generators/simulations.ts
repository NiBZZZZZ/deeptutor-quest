import type { GeneratorOutput } from "@/lib/types";
import { createRng, randInt } from "./prng";

type GateOp = "AND" | "OR" | "NOT";
type Bit = 0 | 1;

function evalGate(op: GateOp, vals: Bit[]): Bit {
  if (op === "NOT") return (vals[0] ?? 0) === 1 ? 0 : 1;
  if (op === "AND") return vals.every((v) => v === 1) ? 1 : 0;
  return vals.some((v) => v === 1) ? 1 : 0;
}

function evalCircuit(
  inputs: Record<string, Bit>,
  gates: Array<{ id: string; in_ids: string[]; op: GateOp }>,
): Bit {
  const wire: Record<string, Bit> = { ...inputs };
  for (const g of gates) {
    const inVals = g.in_ids.map((id) => wire[id] ?? 0);
    wire[g.id] = evalGate(g.op, inVals);
  }
  const last = gates[gates.length - 1];
  return last ? (wire[last.id] ?? 0) : 0;
}

function generateLogicGates(seed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(seed);

  if (tier === 1) {
    // 2 or 3 input switches feeding a fixed gate tree where EXACTLY 1 combo yields target_output.
    const useThree = rng() < 0.5;
    if (!useThree) {
      // 2 inputs: AND -> target 1 (only "1-1"), OR -> target 0 (only "0-0")
      const op: GateOp = rng() < 0.5 ? "AND" : "OR";
      const target_output: Bit = op === "AND" ? 1 : 0;
      const inputs = [
        { id: "A", label: "Switch A", value: 0 as Bit },
        { id: "B", label: "Switch B", value: 1 as Bit },
      ];
      const gates = [{ id: "G1", in_ids: ["A", "B"], op }];
      const answer = op === "AND" ? "1-1" : "0-0";
      const prompt = `Flip Switch A and Switch B so the final light turns ${target_output === 1 ? "ON (1)" : "OFF (0)"}.`;
      return {
        node_id: "eng-logic-gates",
        card_seed: seed,
        prompt,
        answer: { kind: "choice", value: answer },
        widget: {
          kind: "logic_circuit",
          mode: "toggle_inputs",
          inputs,
          gates,
          target_output,
          prompt,
        },
        vocab_hints: ["logic", "signal", "gate", "switch"],
      static_hints: {
        default: "Check one step at a time and trace the clue carefully.",
      },
      walkthrough_steps: [
          `The ${op} gate only outputs ${target_output} for one exact pair of switches.`,
          op === "AND"
            ? "An AND gate needs BOTH Switch A = 1 and Switch B = 1 to output 1."
            : "An OR gate only outputs 0 when BOTH Switch A = 0 and Switch B = 0.",
          `So the winning switch combo is ${answer}.`,
        ],
      };
    }

    // 3 inputs: G1 = op1(A, B), G2 = op2(G1, C). Pick combo guaranteed to have unique match.
    const templates: Array<{
      g1: GateOp;
      g2: GateOp;
      target: Bit;
      answer: string;
    }> = [
      { g1: "AND", g2: "AND", target: 1, answer: "1-1-1" },
      { g1: "OR", g2: "OR", target: 0, answer: "0-0-0" },
    ];
    const tpl = templates[randInt(rng, 0, templates.length - 1)];
    const inputs = [
      { id: "A", label: "Switch A", value: tpl.target === 1 ? (0 as Bit) : (1 as Bit) },
      { id: "B", label: "Switch B", value: tpl.target === 1 ? (1 as Bit) : (0 as Bit) },
      { id: "C", label: "Switch C", value: tpl.target === 1 ? (0 as Bit) : (1 as Bit) },
    ];
    const gates = [
      { id: "G1", in_ids: ["A", "B"], op: tpl.g1 },
      { id: "G2", in_ids: ["G1", "C"], op: tpl.g2 },
    ];
    const prompt = `Flip Switches A, B, and C so the final light turns ${tpl.target === 1 ? "ON (1)" : "OFF (0)"}.`;
    return {
      node_id: "eng-logic-gates",
      card_seed: seed,
      prompt,
      answer: { kind: "choice", value: tpl.answer },
      widget: {
        kind: "logic_circuit",
        mode: "toggle_inputs",
        inputs,
        gates,
        target_output: tpl.target,
        prompt,
      },
      vocab_hints: ["logic", "signal", "gate", "switch"],
      static_hints: {
        default: "Check one step at a time and trace the clue carefully.",
      },
      walkthrough_steps: [
        `Start at the final ${tpl.g2} gate: it needs to output ${tpl.target}.`,
        tpl.target === 1
          ? "For AND to output 1, both G1 and Switch C must be 1. And for G1 (AND) to be 1, both A and B must be 1."
          : "For OR to output 0, both G1 and Switch C must be 0. And for G1 (OR) to be 0, both A and B must be 0.",
        `So the only winning combo is ${tpl.answer}.`,
      ],
    };
  }

  if (tier === 2) {
    // Fixed inputs + 1 editable gate where EXACTLY 1 of ["AND", "OR", "NOT"] yields target_output.
    const candidates: Array<{
      a: Bit;
      b: Bit;
      target: Bit;
      answer: GateOp;
      note: string;
    }> = [
      { a: 1, b: 1, target: 0, answer: "NOT", note: "Both AND and OR give 1 for (1, 1); only NOT flips 1 to 0." },
      { a: 0, b: 0, target: 1, answer: "NOT", note: "Both AND and OR give 0 for (0, 0); only NOT flips 0 to 1." },
      { a: 1, b: 0, target: 1, answer: "OR", note: "For A=1, B=0: AND=0, NOT(A)=0, and only OR outputs 1." },
      { a: 1, b: 0, target: 0, answer: "AND", note: "Wait: NOT(1)=0 too, handled carefully below." },
    ];
    // Filter candidates to strictly unique winner among ["AND", "OR", "NOT"]
    const valid = candidates.filter((c) => {
      const winners = (["AND", "OR", "NOT"] as GateOp[]).filter(
        (op) => evalGate(op, op === "NOT" ? [c.a] : [c.a, c.b]) === c.target,
      );
      return winners.length === 1 && winners[0] === c.answer;
    });
    const pick = valid[randInt(rng, 0, valid.length - 1)];
    const prompt = `Pick the ONE gate that turns the final light ${pick.target === 1 ? "ON (1)" : "OFF (0)"} with A=${pick.a} and B=${pick.b}.`;
    return {
      node_id: "eng-logic-gates",
      card_seed: seed,
      prompt,
      answer: { kind: "choice", value: pick.answer },
      widget: {
        kind: "logic_circuit",
        mode: "pick_gate",
        inputs: [
          { id: "A", label: "Input A", value: pick.a, locked: true },
          { id: "B", label: "Input B", value: pick.b, locked: true },
        ],
        gates: [{ id: "G1", in_ids: ["A", "B"], op: "editable" }],
        target_output: pick.target,
          prompt,
      },
      vocab_hints: ["logic", "signal", "gate", "switch"],
      static_hints: {
        default: "Check one step at a time and trace the clue carefully.",
      },
      walkthrough_steps: [
        `Test each gate with A = ${pick.a} and B = ${pick.b}.`,
        `AND gives ${evalGate("AND", [pick.a, pick.b])}, OR gives ${evalGate("OR", [pick.a, pick.b])}, and NOT(A) gives ${evalGate("NOT", [pick.a])}.`,
        pick.note,
      ],
    };
  }

  // Tier 3: 2-gate circuit (1 fixed, 1 editable) verified to have a unique winning gate.
  const t3Cases: Array<{
    a: Bit;
    b: Bit;
    c: Bit;
    fixedOp: GateOp;
    target: Bit;
    answer: GateOp;
  }> = [];

  for (const a of [0, 1] as Bit[]) {
    for (const b of [0, 1] as Bit[]) {
      for (const c of [0, 1] as Bit[]) {
        for (const fixedOp of ["AND", "OR"] as GateOp[]) {
          for (const target of [0, 1] as Bit[]) {
            const winners = (["AND", "OR", "NOT"] as GateOp[]).filter((op) => {
              const out = evalCircuit({ A: a, B: b, C: c }, [
                { id: "G1", in_ids: ["A", "B"], op: fixedOp },
                { id: "G2", in_ids: ["G1", "C"], op },
              ]);
              return out === target;
            });
            if (winners.length === 1) {
              t3Cases.push({ a, b, c, fixedOp, target, answer: winners[0] });
            }
          }
        }
      }
    }
  }

  const pick = t3Cases[randInt(rng, 0, t3Cases.length - 1)];
  const g1Val = evalGate(pick.fixedOp, [pick.a, pick.b]);
  const prompt = `Gate 1 is fixed as ${pick.fixedOp}. Pick Gate 2 so the final light turns ${pick.target === 1 ? "ON (1)" : "OFF (0)"}.`;
  return {
    node_id: "eng-logic-gates",
    card_seed: seed,
    prompt,
    answer: { kind: "choice", value: pick.answer },
    widget: {
      kind: "logic_circuit",
      mode: "pick_gate",
      inputs: [
        { id: "A", label: "Input A", value: pick.a, locked: true },
        { id: "B", label: "Input B", value: pick.b, locked: true },
        { id: "C", label: "Input C", value: pick.c, locked: true },
      ],
      gates: [
        { id: "G1", in_ids: ["A", "B"], op: pick.fixedOp },
        { id: "G2", in_ids: ["G1", "C"], op: "editable" },
      ],
      target_output: pick.target,
      choices: ["AND", "OR", "NOT"],
      prompt,
    },
    vocab_hints: ["logic", "strategy", "trust", "fair test"],
    static_hints: {
      default: "Test one clue at a time and compare the outcomes carefully.",
    },
    walkthrough_steps: [
      `First compute Gate 1: ${pick.a} ${pick.fixedOp} ${pick.b} = ${g1Val}.`,
      `Now test Gate 2 with G1 = ${g1Val} and C = ${pick.c}: AND=${evalGate("AND", [g1Val, pick.c])}, OR=${evalGate("OR", [g1Val, pick.c])}, NOT(G1)=${evalGate("NOT", [g1Val])}.`,
      `Only ${pick.answer} gives the target output ${pick.target}.`,
    ],
  };
}

function generateTrustArena(seed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(seed);
  const payoffs = { cc: 2, cd: -1, dc: 3, dd: 0 };

  if (tier === 1) {
    const bots: Array<{
      name: string;
      bot_rules: { start: "C" | "D"; after_c: "C" | "D"; after_d: "C" | "D"; sticky_d?: boolean };
      explain: string;
    }> = [
      {
        name: "Copycat",
        bot_rules: { start: "C", after_c: "C", after_d: "D" },
        explain: "It starts by sharing, then copies whatever you played on the previous round.",
      },
      {
        name: "Always Cheat",
        bot_rules: { start: "D", after_c: "D", after_d: "D" },
        explain: "It keeps coins on every single round, even when you share.",
      },
      {
        name: "Always Share",
        bot_rules: { start: "C", after_c: "C", after_d: "C" },
        explain: "It shares on every round, no matter what you do.",
      },
      {
        name: "Grudger",
        bot_rules: { start: "C", after_c: "C", after_d: "D", sticky_d: true },
        explain: "It shares until you cheat once — then it keeps coins forever after.",
      },
    ];
    const bot = bots[randInt(rng, 0, bots.length - 1)];
    const rounds = randInt(rng, 4, 8);
    const prompt = `Play up to ${rounds} rounds against the mystery bot, then figure out which bot it is!`;
    return {
      node_id: "dm-trust-arena",
      card_seed: seed,
      prompt,
      answer: { kind: "choice", value: bot.name },
      widget: {
        kind: "trust_arena",
        mode: "deduce_bot",
        rounds,
        payoffs,
        bot_rules: bot.bot_rules,
        hide_bot_type: true,
        choices: ["Copycat", "Always Cheat", "Always Share", "Grudger"],
        prompt,
      },
      vocab_hints: ["strategy", "trust", "payoff", "pattern"],
      static_hints: {
        default: "Check one step at a time and trace how the bot responds after you share or cheat.",
      },
      walkthrough_steps: [
        "Try sharing first, then cheating once, then sharing again to test how the bot reacts.",
        bot.explain,
        `That behavior matches ${bot.name}.`,
      ],
    };
  }

  if (tier === 2) {
    const scenarios = [
      {
        bot: "Always Cheat",
        roundLabel: "6 rounds",
        rounds: 6,
        answer: "Always Keep",
        choices: ["Always Share", "Always Keep", "Copycat"],
        explain: "Against Always Cheat, sharing only gives them +3 and you -1. Keeping ties at 0 every round.",
      },
      {
        bot: "Always Cheat",
        roundLabel: "10 rounds",
        rounds: 10,
        answer: "Always Keep",
        choices: ["Always Share", "Always Keep", "Copycat"],
        explain: "Even over 10 rounds, Always Cheat never shares, so Always Keep avoids losing -1 per round.",
      },
      {
        bot: "Copycat",
        roundLabel: "6 rounds",
        rounds: 6,
        answer: "Always Share",
        choices: ["Always Share", "Always Keep", "Cheat then Share"],
        explain: "Over 6 rounds, sharing every time earns +2 per round (+12 total). Cheating triggers retaliation.",
      },
      {
        bot: "Copycat",
        roundLabel: "8 rounds",
        rounds: 8,
        answer: "Always Share",
        choices: ["Always Share", "Always Keep", "Cheat then Share"],
        explain: "Over 8 rounds, cooperating with Copycat yields +16 total without retaliation.",
      },
      {
        bot: "Always Share",
        roundLabel: "1 round",
        rounds: 1,
        answer: "Always Keep",
        choices: ["Always Share", "Always Keep", "Copycat"],
        explain: "In a single 1-round game there is no future punishment, so Keep earns +3 instead of +2.",
      },
    ];
    const s = scenarios[randInt(rng, 0, scenarios.length - 1)];
    const prompt = `You are playing ${s.bot} for ${s.roundLabel}. Which strategy scores the most coins?`;
    return {
      node_id: "dm-trust-arena",
      card_seed: seed,
      prompt,
      answer: { kind: "choice", value: s.answer },
      widget: {
        kind: "trust_arena",
        mode: "counter_strategy",
        rounds: s.rounds,
        payoffs,
        visible_bot_name: s.bot,
        choices: s.choices,
        prompt,
      },
      vocab_hints: ["strategy", "counterplay", "payoff", "trust"],
      static_hints: {
        default: "Compare the total payoff across all rounds for each strategy.",
      },
      walkthrough_steps: [
        `Check the payoff table: Share+Share = +2 each, Keep+Share = +3 / -1, Keep+Keep = 0 each.`,
        s.explain,
        `So ${s.answer} wins this matchup.`,
      ],
    };
  }

  // Tier 3: tournament with varied rounds and noise
  const roundOptions = [8, 10, 12, 15];
  const rounds = roundOptions[randInt(rng, 0, roundOptions.length - 1)];
  const tournaments = [
    {
      noise_pct: 0,
      answer: "Copycat",
      explain: "In a zero-noise repeated tournament, Copycat earns +2/round against friendly bots and limits losses to cheats.",
    },
    {
      noise_pct: 2,
      answer: "Copycat",
      explain: "With low noise (2%), Copycat recovers quickly from rare mistakes while staying safe against cheats.",
    },
    {
      noise_pct: 5,
      answer: "Copycat",
      explain: "With small noise (5%), Copycat recovers quickly from accidental cheats and cooperates with other friendly bots.",
    },
    {
      noise_pct: 8,
      answer: "Copycat",
      explain: "With moderate noise (8%), Grudger gets stuck cheating forever, while Copycat can still recover.",
    },
  ];
  const t = tournaments[randInt(rng, 0, tournaments.length - 1)];
  const prompt = `In a ${rounds}-round repeated tournament with ${t.noise_pct}% mistake noise, which strategy usually finishes #1?`;
  return {
    node_id: "dm-trust-arena",
    card_seed: seed,
    prompt,
    answer: { kind: "choice", value: t.answer },
    widget: {
      kind: "trust_arena",
      mode: "tournament",
      rounds,
      payoffs,
      noise_pct: t.noise_pct,
      choices: ["Copycat", "Always Cheat", "Always Share", "Grudger"],
      prompt,
    },
    vocab_hints: ["logic", "strategy", "trust", "fair test"],
    static_hints: {
      default: "Test one clue at a time and compare the outcomes carefully.",
    },
    walkthrough_steps: [
      "Always Share gets exploited by Cheaters, and Always Cheat fails to earn +2/+2 bonuses in repeated games.",
      "Grudger holds permanent grudges even after a single accidental mistake.",
      t.explain,
    ],
  };
}

interface LabThemeSpec {
  theme: "plant" | "rocket" | "gear_cart";
  unit: string;
  vocab_hints: string[];
  variables: Array<{ id: string; label: string; emoji: string; options: string[] }>;
}

const LAB_THEMES: LabThemeSpec[] = [
  {
    theme: "plant",
    unit: "cm",
    vocab_hints: ["variable", "control", "fair test", "growth"],
    variables: [
      { id: "sun", label: "Sunlight", emoji: "☀️", options: ["Shade", "Medium", "Bright"] },
      { id: "water", label: "Water", emoji: "💧", options: ["Low", "High"] },
      { id: "soil", label: "Soil", emoji: "🪴", options: ["Sand", "Compost"] },
    ],
  },
  {
    theme: "rocket",
    unit: "m",
    vocab_hints: ["thrust", "drag", "variable", "fair test"],
    variables: [
      { id: "fuel", label: "Fuel Mix", emoji: "⛽", options: ["Low", "Turbo"] },
      { id: "fins", label: "Fin Size", emoji: "🪽", options: ["Small", "Large"] },
      { id: "nose", label: "Nose Cone", emoji: "🔺", options: ["Blunt", "Pointy"] },
    ],
  },
  {
    theme: "gear_cart",
    unit: "m/s",
    vocab_hints: ["friction", "slope", "variable", "fair test"],
    variables: [
      { id: "wheel", label: "Wheel Size", emoji: "🛞", options: ["Small", "Large"] },
      { id: "ramp", label: "Ramp Angle", emoji: "📐", options: ["Flat", "Steep"] },
      { id: "weight", label: "Load", emoji: "⚖️", options: ["Light", "Heavy"] },
    ],
  },
  {
    theme: "plant",
    unit: "g",
    vocab_hints: ["yeast", "temperature", "fair test", "control"],
    variables: [
      { id: "temp", label: "Warmth", emoji: "🌡️", options: ["Cool", "Warm"] },
      { id: "sugar", label: "Sugar", emoji: "🍬", options: ["Pinch", "Spoon"] },
      { id: "flour", label: "Flour", emoji: "🌾", options: ["White", "Whole"] },
    ],
  },
  {
    theme: "rocket",
    unit: "sec",
    vocab_hints: ["wing", "lift", "variable", "fair test"],
    variables: [
      { id: "paper", label: "Paper Weight", emoji: "📄", options: ["Light", "Heavy"] },
      { id: "wings", label: "Wing Width", emoji: "✈️", options: ["Narrow", "Wide"] },
      { id: "clip", label: "Nose Clip", emoji: "📎", options: ["Off", "On"] },
    ],
  },
  {
    theme: "gear_cart",
    unit: "cm",
    vocab_hints: ["bounce", "elasticity", "variable", "fair test"],
    variables: [
      { id: "drop", label: "Drop Height", emoji: "📏", options: ["Low", "High"] },
      { id: "surface", label: "Floor Type", emoji: "🧱", options: ["Carpet", "Tile"] },
      { id: "air", label: "Air Pressure", emoji: "💨", options: ["Soft", "Firm"] },
    ],
  },
  {
    theme: "plant",
    unit: "min",
    vocab_hints: ["dissolve", "solution", "variable", "fair test"],
    variables: [
      { id: "heat", label: "Water Temp", emoji: "♨️", options: ["Cold", "Warm"] },
      { id: "stir", label: "Stirring", emoji: "🥄", options: ["None", "Fast"] },
      { id: "size", label: "Crystal Size", emoji: "🧊", options: ["Fine", "Chunky"] },
    ],
  },
  {
    theme: "gear_cart",
    unit: "m",
    vocab_hints: ["magnet", "force", "variable", "fair test"],
    variables: [
      { id: "coils", label: "Wire Coils", emoji: "🌀", options: ["Few", "Many"] },
      { id: "battery", label: "Battery", emoji: "🔋", options: ["Single", "Double"] },
      { id: "core", label: "Core Metal", emoji: "🔩", options: ["Wood", "Iron"] },
    ],
  },
];

function comboKey(vals: Record<string, number>, vars: LabThemeSpec["variables"]): string {
  return vars.map((v) => vals[v.id] ?? 0).join("-");
}

function generateVariableLab(seed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(seed);
  const spec = LAB_THEMES[randInt(rng, 0, LAB_THEMES.length - 1)];
  const targetIdx = randInt(rng, 0, spec.variables.length - 1);
  const targetVar = spec.variables[targetIdx];

  const pod_a: Record<string, number> = {};
  for (const v of spec.variables) {
    pod_a[v.id] = 0;
  }

  if (tier === 1) {
    // Configure fair test: Pod B must match Pod A on every variable EXCEPT targetVar.
    const desiredTargetOption = spec.variables[targetIdx].options.length - 1;
    const expected: Record<string, number> = { ...pod_a, [targetVar.id]: desiredTargetOption };
    const canonicalStr = comboKey(expected, spec.variables);
    const pod_b: Record<string, number> = {};
    for (const v of spec.variables) {
      pod_b[v.id] = v.id === targetVar.id ? 0 : 1 % v.options.length;
    }
    const prompt = `Make a FAIR TEST for ${targetVar.label}: set Pod B so ONLY ${targetVar.label} is changed to "${targetVar.options[desiredTargetOption]}".`;
    return {
      node_id: "sci-variable-lab",
      card_seed: seed,
      prompt,
      answer: { kind: "choice", value: canonicalStr },
      widget: {
        kind: "variable_lab",
        theme: spec.theme,
        mode: "configure_fair_test",
        target_variable: targetVar.id,
        variables: spec.variables,
        pod_a,
        pod_b,
        prompt,
      },
      vocab_hints: spec.vocab_hints,
      static_hints: {
        default: "Check one step at a time and keep every other dial identical to Pod A.",
      },
      walkthrough_steps: [
        "In a fair test, you change ONLY ONE variable and keep everything else identical.",
        `Keep every dial in Pod B the same as Pod A except ${targetVar.label}.`,
        `Set ${targetVar.label} to "${targetVar.options[desiredTargetOption]}", giving dial code ${canonicalStr}.`,
      ],
    };
  }

  if (tier === 2) {
    // Spot the confounder: Pod B changes targetVar AND one extra variable.
    const otherIndices = spec.variables
      .map((_, i) => i)
      .filter((i) => i !== targetIdx);
    const confounderIdx = otherIndices[randInt(rng, 0, otherIndices.length - 1)];
    const confounderVar = spec.variables[confounderIdx];
    const pod_b: Record<string, number> = {
      ...pod_a,
      [targetVar.id]: (pod_a[targetVar.id] + 1) % targetVar.options.length,
      [confounderVar.id]: (pod_a[confounderVar.id] + 1) % confounderVar.options.length,
    };
    const prompt = `We want to test ${targetVar.label}. Which EXTRA variable broke the fair test between Pod A and Pod B?`;
    const choices = spec.variables.map((v) => v.label);
    return {
      node_id: "sci-variable-lab",
      card_seed: seed,
      prompt,
      answer: { kind: "choice", value: confounderVar.label },
      widget: {
        kind: "variable_lab",
        theme: spec.theme,
        mode: "spot_confounder",
        target_variable: targetVar.id,
        variables: spec.variables,
        pod_a,
        pod_b,
        choices,
        prompt,
      },
      vocab_hints: spec.vocab_hints,
      static_hints: {
        default: "Compare Pod A and Pod B dial by dial to find the extra variable that changed.",
      },
      walkthrough_steps: [
        `Compare each dial in Pod A and Pod B one by one.`,
        `${targetVar.label} is supposed to change because that is what we are testing.`,
        `${confounderVar.label} ALSO changed — so it is the confounder that broke the fair test!`,
      ],
    };
  }

  // Tier 3: Discover the cause. Randomize pod_a and DO NOT leak winning state on pod_b.
  const winningIdx = randInt(rng, 0, spec.variables.length - 1);
  const winningVar = spec.variables[winningIdx];
  const test_outcomes: Record<string, number> = {};

  for (const v of spec.variables) {
    pod_a[v.id] = randInt(rng, 0, v.options.length - 1);
  }

  const buildCombos = (idx: number, current: Record<string, number>) => {
    if (idx === spec.variables.length) {
      const key = comboKey(current, spec.variables);
      const winVal = current[winningVar.id] ?? 0;
      const base = 18 + winVal * 32;
      const tinyNoise = ((key.split("").reduce((a, ch) => a + ch.charCodeAt(0), 0) % 5) - 2);
      test_outcomes[key] = Math.max(8, base + tinyNoise);
      return;
    }
    const v = spec.variables[idx];
    for (let opt = 0; opt < v.options.length; opt += 1) {
      buildCombos(idx + 1, { ...current, [v.id]: opt });
    }
  };
  buildCombos(0, {});

  const pod_b: Record<string, number> = { ...pod_a };
  const prompt = "Run fair tests in Pod A and Pod B! Which single variable causes the big boost?";
  const choices = spec.variables.map((v) => v.label);
  return {
    node_id: "sci-variable-lab",
    card_seed: seed,
    prompt,
    answer: { kind: "choice", value: winningVar.label },
    widget: {
      kind: "variable_lab",
      theme: spec.theme,
      mode: "discover_cause",
      target_variable: targetVar.id,
      variables: spec.variables,
      pod_a,
      pod_b,
      test_outcomes,
      choices,
      prompt,
    },
    vocab_hints: spec.vocab_hints,
    static_hints: {
      default: "Change one dial in Pod B at a time and compare the test outcomes.",
    },
    walkthrough_steps: [
      "Change only ONE dial in Pod B at a time and click RUN TEST to compare the bars.",
      `When you flip ${winningVar.label}, the result bar jumps way up compared to the other dials.`,
      `So ${winningVar.label} is the real cause!`,
    ],
  };
}

export const SIMULATION_GENERATORS: Record<
  string,
  (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput
> = {
  "eng-logic-gates": generateLogicGates,
  "dm-trust-arena": generateTrustArena,
  "sci-variable-lab": generateVariableLab,
};
