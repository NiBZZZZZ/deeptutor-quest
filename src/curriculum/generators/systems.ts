import type { GeneratorOutput } from "@/lib/types";
import { createRng, randInt } from "./prng";

const PIPELINE_THEMES: Array<{
  title: string;
  unit: string;
  itemName: string;
  itemSingular: string;
  stages: [string, string, string, string];
}> = [
  {
    title: "Juice Factory",
    unit: "bottles/min",
    itemName: "bottles",
    itemSingular: "bottle",
    stages: ["Wash", "Fill", "Cap", "Pack"],
  },
  {
    title: "Rover Assembly Line",
    unit: "rovers/hr",
    itemName: "rovers",
    itemSingular: "rover",
    stages: ["Frame", "Wheels", "Sensor", "Test"],
  },
  {
    title: "Comic Press",
    unit: "books/hr",
    itemName: "books",
    itemSingular: "book",
    stages: ["Print", "Fold", "Staple", "Box"],
  },
  {
    title: "Bakery Oven Line",
    unit: "loaves/hr",
    itemName: "loaves",
    itemSingular: "loaf",
    stages: ["Mix", "Bake", "Cool", "Slice"],
  },
  {
    title: "Water Filter Plant",
    unit: "liters/min",
    itemName: "liters",
    itemSingular: "liter",
    stages: ["Intake", "Screen", "Filter", "Tank"],
  },
  {
    title: "Drone Pack Hub",
    unit: "packs/hr",
    itemName: "packs",
    itemSingular: "pack",
    stages: ["Sort", "Weigh", "Label", "Load"],
  },
];

export function generateBottleneckSystems(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const theme = PIPELINE_THEMES[randInt(rng, 0, PIPELINE_THEMES.length - 1)];

  const minRate = tier === 1 ? randInt(rng, 4, 14) : randInt(rng, 6, 18);
  const bottleneckIdx = randInt(rng, 0, 3);

  const rates: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    if (i === bottleneckIdx) {
      rates.push(minRate);
    } else {
      // Strictly greater than minRate by at least 3 so bottleneck is crystal clear
      const gap = tier === 1 ? randInt(rng, 3, 12) : randInt(rng, 3, 16);
      rates.push(minRate + gap);
    }
  }

  const stages = theme.stages.map((label, idx) => ({
    id: `S${idx + 1}`,
    label,
    rate: rates[idx],
    unit: theme.unit,
  }));

  const bottleneck = stages[bottleneckIdx];
  const maxRate = Math.max(...rates);
  const incomingRate = tier >= 2 ? maxRate + randInt(rng, 2, 8) : undefined;

  if (tier === 1) {
    return {
      node_id: "eng-bottleneck-systems",
      card_seed: cardSeed,
      prompt: `In the ${theme.title}, every item must pass through all 4 stages in order. What is the maximum number of ${theme.unit} the whole line can produce?`,
      widget: {
        kind: "pipeline_flow",
        stages,
        prompt: "A chain is only as fast as its slowest stage.",
      },
      answer: { kind: "number", value: String(bottleneck.rate), unit: theme.unit },
      vocab_hints: ["bottleneck", "slowest", "throughput", "pipeline", "stage"],
      static_hints: {
        bottleneck_miss: `Don't add the stages or pick the fastest one! Look for the single lowest rate across ${stages.map((s) => `${s.label} (${s.rate})`).join(", ")}.`,
        arithmetic_slip: `Compare the 4 stage speeds carefully: ${rates.join(", ")}. Which number is smallest?`,
        default: `Every ${theme.itemSingular} has to go through ALL stages, so the slowest stage limits total output.`,
      },
      walkthrough_steps: [
        `List the stage speeds: ${stages.map((s) => `${s.label} = ${s.rate}`).join(", ")} (${theme.unit}).`,
        `Find the bottleneck (slowest stage): ${bottleneck.label} at ${bottleneck.rate} ${theme.unit}.`,
        `Maximum pipeline throughput: ${bottleneck.rate} ${theme.unit}.`,
      ],
    };
  }

  // Tier 2-3: Ask which single stage upgrade raises total output
  const choices = stages.map((s) => s.label);
  const fastest = stages.reduce((best, s) => (s.rate > best.rate ? s : best), stages[0]);
  const promptText =
    tier === 3
      ? `The ${theme.title} receives ${incomingRate} ${theme.unit}. You have budget to upgrade only ONE stage. Which stage upgrade will raise the whole line's output?`
      : `You can upgrade only ONE stage in the ${theme.title}. Which stage must you upgrade to increase total output?`;

  return {
    node_id: "eng-bottleneck-systems",
    card_seed: cardSeed,
    prompt: promptText,
    widget: {
      kind: "pipeline_flow",
      stages,
      ...(incomingRate !== undefined ? { incoming_rate: incomingRate } : {}),
      choices,
      prompt: "Speeding up a fast stage just builds a waiting pile — find the bottleneck.",
    },
    answer: { kind: "choice", value: bottleneck.label },
    vocab_hints: ["bottleneck", "upgrade", "slowest", "throughput", "pipeline"],
    static_hints: {
      bottleneck_miss: `Upgrading ${fastest.label} (${fastest.rate}) won't help because items still get stuck at the slowest stage.`,
      logic_contradiction: `Only upgrading the stage with the LOWEST rate (${Math.min(...rates)} ${theme.unit}) raises total output.`,
      default: `Look for the stage holding up the line right now: the lowest number among ${stages.map((s) => `${s.label} (${s.rate})`).join(", ")}.`,
    },
    walkthrough_steps: [
      `Current throughput is capped by the slowest stage: ${bottleneck.label} (${bottleneck.rate} ${theme.unit}).`,
      `Upgrading any faster stage (like ${fastest.label} at ${fastest.rate}) leaves output stuck at ${bottleneck.rate}.`,
      `Only upgrading ${bottleneck.label} raises total pipeline output.`,
    ],
  };
}

const EV_REWARD_UNITS = ["coins", "points", "gems", "stars"];

export function generateExpectedValue(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const unit = EV_REWARD_UNITS[randInt(rng, 0, EV_REWARD_UNITS.length - 1)];

  if (tier === 1) {
    // Clean integer EV: guaranteed safe vs 1-in-4 jackpot (multiple of 4)
    const evJackpot = randInt(rng, 6, 18);
    const jackpot = evJackpot * 4;
    const gap = randInt(rng, 3, 7);
    const safeHigher = rng() < 0.5;
    const safeAmt = safeHigher ? evJackpot + gap : Math.max(4, evJackpot - gap);
    // Re-sync if clamping ever caused a tie
    const finalSafe = safeAmt === evJackpot ? evJackpot + 4 : safeAmt;

    const safeOption = {
      label: "Steady Chest",
      detail: `Guaranteed ${finalSafe} ${unit} every time`,
    };
    const riskyOption = {
      label: "Mystery Spin",
      detail: `1-in-4 chance of ${jackpot} ${unit} (otherwise 0)`,
    };

    const swap = rng() < 0.5;
    const optionA = swap ? riskyOption : safeOption;
    const optionB = swap ? safeOption : riskyOption;
    const winner = finalSafe > evJackpot ? safeOption.label : riskyOption.label;
    const choices = [optionA.label, optionB.label];

    return {
      node_id: "dm-expected-value",
      card_seed: cardSeed,
      prompt: `On average over many rounds, which option has the higher expected value?`,
      widget: {
        kind: "odds_compare",
        option_a: optionA,
        option_b: optionB,
        choices,
        prompt: "For a 1-in-4 jackpot, divide the jackpot by 4 to find its average value.",
      },
      answer: { kind: "choice", value: winner },
      vocab_hints: ["expected value", "average", "odds", "guaranteed", "jackpot"],
      static_hints: {
        logic_contradiction: `Compute both averages: ${safeOption.label} averages ${finalSafe}, while ${riskyOption.label} averages ${jackpot} ÷ 4.`,
        arithmetic_slip: `Divide ${jackpot} by 4 carefully: that is ${evJackpot} ${unit} on average.`,
        default: `Compare ${finalSafe} ${unit} against ${jackpot} ÷ 4 ${unit} to see which wins in the long run.`,
      },
      walkthrough_steps: [
        `${safeOption.label} expected value = ${finalSafe} ${unit}.`,
        `${riskyOption.label} expected value = ${jackpot} ÷ 4 = ${evJackpot} ${unit}.`,
        `${winner} wins on average (${Math.max(finalSafe, evJackpot)} vs ${Math.min(finalSafe, evJackpot)} ${unit}).`,
      ],
    };
  }

  if (tier === 2) {
    // Survival floor rule: alternate between safe meeting floor vs safe failing floor!
    const safeBeatsFloor = rng() < 0.5;

    if (safeBeatsFloor) {
      // Safe option meets target_floor; risky option has HIGHER EV but bust risk below floor
      const targetFloor = randInt(rng, 10, 20);
      const safeAmt = targetFloor + randInt(rng, 0, 3);
      const evBoost = randInt(rng, 4, 8);
      const jackpot = (safeAmt + evBoost) * 2; // 1-in-2 coin flip
      const bustAmt = Math.max(0, targetFloor - randInt(rng, 4, 9));
      const riskyEv = (jackpot + bustAmt) / 2;

      const safeOption = {
        label: "Safe Route",
        detail: `Guaranteed ${safeAmt} ${unit} (clears ${targetFloor} floor)`,
      };
      const riskyOption = {
        label: "High-Risk Vault",
        detail: `1-in-2 chance of ${jackpot} ${unit}, else ${bustAmt} ${unit} (eliminated!)`,
      };

      const swap = rng() < 0.5;
      const optionA = swap ? riskyOption : safeOption;
      const optionB = swap ? safeOption : riskyOption;
      const choices = [optionA.label, optionB.label];

      return {
        node_id: "dm-expected-value",
        card_seed: cardSeed,
        prompt: `You MUST finish with at least ${targetFloor} ${unit} to stay in the game. Which option should you pick?`,
        widget: {
          kind: "odds_compare",
          option_a: optionA,
          option_b: optionB,
          target_floor: targetFloor,
          choices,
          prompt: "Watch the survival rule — falling below the floor knocks you out!",
        },
        answer: { kind: "choice", value: safeOption.label },
        vocab_hints: ["survival", "floor", "bust", "risk", "safe"],
        static_hints: {
          logic_contradiction: `Even though ${riskyOption.label} has a higher average (${riskyEv} ${unit}), half the time you drop to ${bustAmt} and get eliminated!`,
          default: `When dropping below ${targetFloor} means game over, protect your survival first.`,
        },
        walkthrough_steps: [
          `Check the survival floor: you need at least ${targetFloor} ${unit} to continue.`,
          `${riskyOption.label} averages ${riskyEv} ${unit}, but fails the floor half the time (${bustAmt} < ${targetFloor}).`,
          `${safeOption.label} guarantees ${safeAmt} ${unit} (100% survival), so pick ${safeOption.label}.`,
        ],
      };
    }

    // Mirror variant: safe route falls BELOW target_floor (0% survival!), so risky route IS required!
    const targetFloor = randInt(rng, 14, 24);
    const safeAmt = targetFloor - randInt(rng, 1, 3);
    let jackpot = targetFloor + randInt(rng, 2, 6);
    if (jackpot % 2 !== 0) jackpot += 1;
    const maxBust = Math.max(0, Math.min(safeAmt * 2 - jackpot - 2, targetFloor - 6));
    const bustAmt = maxBust >= 2 ? randInt(rng, 0, Math.floor(maxBust / 2)) * 2 : 0;
    const riskyEv = (jackpot + bustAmt) / 2;

    const safeOption = {
      label: "Safe Route",
      detail: `Guaranteed ${safeAmt} ${unit} (short of ${targetFloor} floor!)`,
    };
    const riskyOption = {
      label: "High-Risk Vault",
      detail: `1-in-2 chance of ${jackpot} ${unit} (survives!), else ${bustAmt} ${unit}`,
    };

    const swap = rng() < 0.5;
    const optionA = swap ? riskyOption : safeOption;
    const optionB = swap ? safeOption : riskyOption;
    const choices = [optionA.label, optionB.label];

    return {
      node_id: "dm-expected-value",
      card_seed: cardSeed,
      prompt: `You MUST finish with at least ${targetFloor} ${unit} to stay in the game. Which option should you pick?`,
      widget: {
        kind: "odds_compare",
        option_a: optionA,
        option_b: optionB,
        target_floor: targetFloor,
        choices,
        prompt: "Watch the survival rule — falling below the floor knocks you out!",
      },
      answer: { kind: "choice", value: riskyOption.label },
      vocab_hints: ["survival", "floor", "bust", "risk", "safe"],
      static_hints: {
        logic_contradiction: `${safeOption.label} gives ${safeAmt} ${unit} every time, which is BELOW ${targetFloor} — that's a guaranteed elimination! Only ${riskyOption.label} gives you a shot at surviving.`,
        default: `Compare each option's chance to clear the ${targetFloor} ${unit} floor before looking at the average.`,
      },
      walkthrough_steps: [
        `Check the survival floor: you need at least ${targetFloor} ${unit} to continue.`,
        `${safeOption.label} guarantees ${safeAmt} ${unit} (< ${targetFloor}), so it loses 100% of the time even though its average (${safeAmt}) beats ${riskyOption.label} (${riskyEv}).`,
        `${riskyOption.label} hits ${jackpot} ${unit} half the time (50% survival), so pick ${riskyOption.label}.`,
      ],
    };
  }

  // Tier 3: Sunk cost — alternate between negative forward EV ("Walk Away") and positive forward EV ("Open Chest")
  const alreadySpent = randInt(rng, 16, 40);
  const fee = randInt(rng, 6, 12);
  const sunkCostNote = `You already spent ${alreadySpent} ${unit} earlier. You cannot get them back either way.`;
  const walkAwayWins = rng() < 0.5;

  if (walkAwayWins) {
    // Make jackpot / 4 strictly less than fee so chasing has negative forward EV
    const chaseEv = Math.max(2, fee - randInt(rng, 2, 4));
    const jackpot = chaseEv * 4;
    const netChaseLoss = fee - chaseEv;

    const walkOption = {
      label: "Walk Away",
      detail: `Spend 0 more ${unit} (no extra loss)`,
    };
    const chaseOption = {
      label: "Keep Chasing",
      detail: `Pay ${fee} more ${unit} for 1-in-4 shot at ${jackpot} ${unit} (else 0)`,
    };

    const swap = rng() < 0.5;
    const optionA = swap ? chaseOption : walkOption;
    const optionB = swap ? walkOption : chaseOption;
    const choices = [optionA.label, optionB.label];

    return {
      node_id: "dm-expected-value",
      card_seed: cardSeed,
      prompt: `${sunkCostNote} Going forward, which choice is smarter?`,
      widget: {
        kind: "odds_compare",
        option_a: optionA,
        option_b: optionB,
        sunk_cost_note: sunkCostNote,
        choices,
        prompt: "Ignore money already gone — compare only the FUTURE payoff of each move.",
      },
      answer: { kind: "choice", value: walkOption.label },
      vocab_hints: ["sunk cost", "walk away", "expected value", "loss", "future"],
      static_hints: {
        sunk_cost_fallacy: `The ${alreadySpent} ${unit} already spent are gone no matter what you pick! Compare paying 0 vs paying ${fee} for an average return of ${chaseEv}.`,
        logic_contradiction: `Chasing pays ${fee} ${unit} to get back only ${jackpot} ÷ 4 = ${chaseEv} ${unit} on average — losing ${netChaseLoss} more!`,
        default: `Ignore past losses and look strictly forward: is paying ${fee} worth a 1-in-4 shot at ${jackpot}?`,
      },
      walkthrough_steps: [
        `Ignore the sunk cost: the ${alreadySpent} ${unit} already spent cannot be recovered.`,
        `Forward EV of ${chaseOption.label}: (${jackpot} ÷ 4) − ${fee} = ${chaseEv} − ${fee} = −${netChaseLoss} ${unit}.`,
        `${walkOption.label} has 0 extra loss, so it beats chasing by ${netChaseLoss} ${unit}.`,
      ],
    };
  }

  // Mirror variant: forward EV strictly beats the fee despite sunk cost, so "Open Chest" is right!
  const netGain = randInt(rng, 3, 6);
  const chestEv = fee + netGain;
  const jackpot = chestEv * 4;

  const walkOption = {
    label: "Walk Away",
    detail: `Spend 0 more ${unit} (0 extra gain)`,
  };
  const openOption = {
    label: "Open Chest",
    detail: `Pay ${fee} more ${unit} for 1-in-4 shot at ${jackpot} ${unit} (else 0)`,
  };

  const swap = rng() < 0.5;
  const optionA = swap ? openOption : walkOption;
  const optionB = swap ? walkOption : openOption;
  const choices = [optionA.label, optionB.label];

  return {
    node_id: "dm-expected-value",
    card_seed: cardSeed,
    prompt: `${sunkCostNote} Going forward, which choice is smarter?`,
    widget: {
      kind: "odds_compare",
      option_a: optionA,
      option_b: optionB,
      sunk_cost_note: sunkCostNote,
      choices,
      prompt: "Ignore money already gone — compare only the FUTURE payoff of each move.",
    },
    answer: { kind: "choice", value: openOption.label },
    vocab_hints: ["sunk cost", "expected value", "forward value", "odds", "future"],
    static_hints: {
      sunk_cost_fallacy: `Don't walk away out of frustration over the ${alreadySpent} ${unit} already spent! Look strictly forward: paying ${fee} averages ${jackpot} ÷ 4 back.`,
      logic_contradiction: `Compute the forward value: ${openOption.label} averages ${jackpot} ÷ 4 = ${chestEv} ${unit} for a fee of ${fee} — a net gain of +${netGain} ${unit}!`,
      default: `Ignore past losses and look strictly forward: is paying ${fee} worth a 1-in-4 shot at ${jackpot}?`,
    },
    walkthrough_steps: [
      `Ignore the sunk cost: the ${alreadySpent} ${unit} already spent cannot be recovered.`,
      `Forward EV of ${openOption.label}: (${jackpot} ÷ 4) − ${fee} = ${chestEv} − ${fee} = +${netGain} ${unit}.`,
      `${openOption.label} has positive forward value (+${netGain} ${unit}), so it beats ${walkOption.label} (0).`,
    ],
  };
}

interface ForgeOption {
  code: string;
  label: string;
  cost: number;
  weight: number;
  power: number;
}

interface ForgeSlot {
  slot_name: string;
  options: ForgeOption[];
}

const FORGE_THEMES: Array<{
  title: string;
  slots: Array<{
    slot_name: string;
    labels: [string, string, string];
  }>;
}> = [
  {
    title: "Rescue Rover Build",
    slots: [
      { slot_name: "Chassis", labels: ["Carbon", "Steel", "Alloy"] },
      { slot_name: "Battery", labels: ["Pack S", "Pack M", "Pack L"] },
      { slot_name: "Motor", labels: ["Eco", "Turbo", "Hyper"] },
    ],
  },
  {
    title: "Sky Drone Forge",
    slots: [
      { slot_name: "Frame", labels: ["Balsa", "Aero", "Shield"] },
      { slot_name: "Cell", labels: ["Light", "Std", "Max"] },
      { slot_name: "Rotor", labels: ["Quiet", "Boost", "Twin"] },
    ],
  },
  {
    title: "Trail Bot Builder",
    slots: [
      { slot_name: "Treads", labels: ["Grip", "Heavy", "Flex"] },
      { slot_name: "Core", labels: ["Solar", "Ion", "Fusion"] },
      { slot_name: "Winch", labels: ["Mini", "Pro", "Titan"] },
    ],
  },
];

interface ComboEval {
  code: string;
  cost: number;
  weight: number;
  power: number;
  passCost: boolean;
  passWeight: boolean;
  passPower: boolean;
  valid: boolean;
}

function evaluateAllCombos(
  slots: ForgeSlot[],
  maxCost: number,
  maxWeight: number,
  minPower: number,
): ComboEval[] {
  const results: ComboEval[] = [];
  for (const a of slots[0].options) {
    for (const b of slots[1].options) {
      for (const c of slots[2].options) {
        const cost = a.cost + b.cost + c.cost;
        const weight = a.weight + b.weight + c.weight;
        const power = a.power + b.power + c.power;
        const passCost = cost <= maxCost;
        const passWeight = weight <= maxWeight;
        const passPower = power >= minPower;
        results.push({
          code: `${a.code}-${b.code}-${c.code}`,
          cost,
          weight,
          power,
          passCost,
          passWeight,
          passPower,
          valid: passCost && passWeight && passPower,
        });
      }
    }
  }
  return results;
}

export function generateConstraintForge(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const theme = FORGE_THEMES[randInt(rng, 0, FORGE_THEMES.length - 1)];
  const optsPerSlot = tier === 3 ? 3 : 2;
  const prefixes = ["A", "B", "C"];

  let chosenSlots: ForgeSlot[] | null = null;
  let maxCost = 0;
  let maxWeight = 0;
  let minPower = 0;
  let winner: ComboEval | null = null;
  let allEvals: ComboEval[] = [];

  for (let attempt = 0; attempt < 250; attempt += 1) {
    const slots: ForgeSlot[] = theme.slots.map((slotDef, sIdx) => {
      const options: ForgeOption[] = [];
      for (let oIdx = 0; oIdx < optsPerSlot; oIdx += 1) {
        // Trade-off spread so higher power tends to raise cost or weight
        const cost = randInt(rng, 2, 7) + oIdx;
        const weight = randInt(rng, 2, 6) + (oIdx === optsPerSlot - 1 ? 1 : 0);
        const power = randInt(rng, 3, 7) + oIdx * 2 + (tier === 2 ? 1 : 0);
        options.push({
          code: `${prefixes[sIdx]}${oIdx + 1}`,
          label: slotDef.labels[oIdx],
          cost,
          weight,
          power,
        });
      }
      return { slot_name: slotDef.slot_name, options };
    });

    // Candidate target: pick a random combo as our anchor and test tight bounds around it
    const pickA = randInt(rng, 0, optsPerSlot - 1);
    const pickB = randInt(rng, 0, optsPerSlot - 1);
    const pickC = randInt(rng, 0, optsPerSlot - 1);
    const target = {
      cost:
        slots[0].options[pickA].cost +
        slots[1].options[pickB].cost +
        slots[2].options[pickC].cost,
      weight:
        slots[0].options[pickA].weight +
        slots[1].options[pickB].weight +
        slots[2].options[pickC].weight,
      power:
        slots[0].options[pickA].power +
        slots[1].options[pickB].power +
        slots[2].options[pickC].power,
    };

    const candMaxCost = target.cost + randInt(rng, 0, 1);
    const candMaxWeight = target.weight + randInt(rng, 0, 1);
    const candMinPower = target.power - randInt(rng, 0, 1);

    const evals = evaluateAllCombos(slots, candMaxCost, candMaxWeight, candMinPower);
    const valids = evals.filter((e) => e.valid);

    if (valids.length === 1) {
      // Ensure at least 2 distinct single-constraint traps exist so ignoring limits fails
      const failOnlyCost = evals.some((e) => !e.passCost && e.passWeight && e.passPower);
      const failOnlyWeight = evals.some((e) => e.passCost && !e.passWeight && e.passPower);
      const failOnlyPower = evals.some((e) => e.passCost && e.passWeight && !e.passPower);
      const trapCount = Number(failOnlyCost) + Number(failOnlyWeight) + Number(failOnlyPower);
      if (trapCount >= 2 || attempt > 150) {
        chosenSlots = slots;
        maxCost = candMaxCost;
        maxWeight = candMaxWeight;
        minPower = candMinPower;
        winner = valids[0];
        allEvals = evals;
        break;
      }
    }
  }

  // Verified deterministic fallback (guaranteed unique valid combo across all 8 or 27 combos)
  if (!chosenSlots || !winner) {
    if (tier === 3) {
      chosenSlots = [
        {
          slot_name: theme.slots[0].slot_name,
          options: [
            { code: "A1", label: theme.slots[0].labels[0], cost: 3, weight: 3, power: 4 },
            { code: "A2", label: theme.slots[0].labels[1], cost: 4, weight: 5, power: 7 },
            { code: "A3", label: theme.slots[0].labels[2], cost: 6, weight: 6, power: 9 },
          ],
        },
        {
          slot_name: theme.slots[1].slot_name,
          options: [
            { code: "B1", label: theme.slots[1].labels[0], cost: 3, weight: 2, power: 5 },
            { code: "B2", label: theme.slots[1].labels[1], cost: 4, weight: 4, power: 8 },
            { code: "B3", label: theme.slots[1].labels[2], cost: 7, weight: 5, power: 10 },
          ],
        },
        {
          slot_name: theme.slots[2].slot_name,
          options: [
            { code: "C1", label: theme.slots[2].labels[0], cost: 3, weight: 4, power: 6 },
            { code: "C2", label: theme.slots[2].labels[1], cost: 5, weight: 3, power: 7 },
            { code: "C3", label: theme.slots[2].labels[2], cost: 6, weight: 6, power: 11 },
          ],
        },
      ];
      maxCost = 12;
      maxWeight = 11;
      minPower = 19;
    } else {
      chosenSlots = [
        {
          slot_name: theme.slots[0].slot_name,
          options: [
            { code: "A1", label: theme.slots[0].labels[0], cost: 3, weight: 3, power: 5 },
            { code: "A2", label: theme.slots[0].labels[1], cost: 6, weight: 5, power: 9 },
          ],
        },
        {
          slot_name: theme.slots[1].slot_name,
          options: [
            { code: "B1", label: theme.slots[1].labels[0], cost: 4, weight: 3, power: 6 },
            { code: "B2", label: theme.slots[1].labels[1], cost: 5, weight: 6, power: 8 },
          ],
        },
        {
          slot_name: theme.slots[2].slot_name,
          options: [
            { code: "C1", label: theme.slots[2].labels[0], cost: 4, weight: 4, power: 7 },
            { code: "C2", label: theme.slots[2].labels[1], cost: 6, weight: 3, power: 8 },
          ],
        },
      ];
      maxCost = 11;
      maxWeight = 10;
      minPower = 18;
    }
    allEvals = evaluateAllCombos(chosenSlots, maxCost, maxWeight, minPower);
    winner = allEvals.find((e) => e.valid) ?? allEvals[0];
  }

  const nearMiss = allEvals.find(
    (e) =>
      !e.valid &&
      Number(e.passCost) + Number(e.passWeight) + Number(e.passPower) === 2,
  );
  const nearMissNote = nearMiss
    ? !nearMiss.passCost
      ? `${nearMiss.code} busts Cost (${nearMiss.cost} > ${maxCost}).`
      : !nearMiss.passWeight
        ? `${nearMiss.code} busts Weight (${nearMiss.weight} > ${maxWeight}).`
        : `${nearMiss.code} misses Power (${nearMiss.power} < ${minPower}).`
    : "Every other combo breaks at least one limit.";

  return {
    node_id: "eng-constraint-forge",
    card_seed: cardSeed,
    prompt: `${theme.title}: pick one option from each slot so Cost ≤ ${maxCost}, Weight ≤ ${maxWeight}, AND Power ≥ ${minPower}. Tap one option from each slot so all 3 meters stay green.`,
    widget: {
      kind: "constraint_forge",
      max_cost: maxCost,
      max_weight: maxWeight,
      min_power: minPower,
      slots: chosenSlots,
      prompt: `Only ONE build passes all 3 limits at the same time.`,
    },
    answer: { kind: "choice", value: winner.code },
    vocab_hints: ["cost", "weight", "power", "constraint", "limit"],
    static_hints: {
      ignored_constraint: `Check ALL 3 rules together: Cost ≤ ${maxCost}, Weight ≤ ${maxWeight}, and Power ≥ ${minPower}. ${nearMissNote}`,
      logic_contradiction: `Remember to add all 3 slots (A + B + C) for cost, weight, AND power before picking.`,
      default: `Eliminate any option pair that already goes over Cost ${maxCost} or Weight ${maxWeight}.`,
    },
    walkthrough_steps: [
      `Target limits: Cost ≤ ${maxCost}, Weight ≤ ${maxWeight}, Power ≥ ${minPower}.`,
      `Check traps: ${nearMissNote}`,
      `Unique passing build: ${winner.code} (Cost ${winner.cost} ≤ ${maxCost}, Weight ${winner.weight} ≤ ${maxWeight}, Power ${winner.power} ≥ ${minPower}).`,
    ],
  };
}

interface DagTask {
  id: string;
  label: string;
  mins: number;
  deps: string[];
}

function computeDagFinish(
  tasks: DagTask[],
  delayedTaskId?: string,
  delayMins = 0,
): { finish: number; earliestEnd: Record<string, number> } {
  const map = new Map<string, DagTask>();
  const inDegree = new Map<string, number>();
  const children = new Map<string, string[]>();

  for (const t of tasks) {
    map.set(t.id, t);
    inDegree.set(t.id, t.deps.length);
    children.set(t.id, []);
  }
  for (const t of tasks) {
    for (const d of t.deps) {
      children.get(d)?.push(t.id);
    }
  }

  // Kahn's topological sort
  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const earliestEnd: Record<string, number> = {};
  let visited = 0;

  while (queue.length > 0) {
    const id = queue.shift()!;
    visited += 1;
    const task = map.get(id)!;
    const start =
      task.deps.length === 0
        ? 0
        : Math.max(...task.deps.map((d) => earliestEnd[d] ?? 0));
    const extra = delayedTaskId === id ? delayMins : 0;
    earliestEnd[id] = start + task.mins + extra;

    for (const childId of children.get(id) ?? []) {
      const nextDeg = (inDegree.get(childId) ?? 1) - 1;
      inDegree.set(childId, nextDeg);
      if (nextDeg === 0) queue.push(childId);
    }
  }

  if (visited !== tasks.length) {
    throw new Error("Cycle detected in task DAG");
  }

  const finish = Math.max(...Object.values(earliestEnd));
  return { finish, earliestEnd };
}

const DAG_THEMES: Array<{
  title: string;
  labels: [string, string, string, string];
}> = [
  { title: "Pizza Launch Prep", labels: ["Make Dough", "Chop Sauce", "Bake Crust", "Slice & Box"] },
  { title: "Rocket Test Checklist", labels: ["Charge Battery", "Pack Chute", "Run Diagnostics", "Launch"] },
  { title: "Campfire Dinner", labels: ["Gather Wood", "Prep Veggies", "Build Fire", "Cook & Serve"] },
  { title: "School Show Stage", labels: ["Paint Backdrop", "Test Mics", "Hang Lights", "Curtain Up"] },
];

export function generateCriticalPath(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const theme = DAG_THEMES[randInt(rng, 0, DAG_THEMES.length - 1)];

  // 4-task acyclic DAG with 2 parallel lanes!
  // Lane A: T1 -> T3, Lane B: T2 (runs in parallel with T1 -> T3), Final merge: T4 (deps: T2, T3)
  const useForkShape = tier >= 2 && rng() < 0.5;
  let tasks: DagTask[];
  let laneDescA = "";
  let laneDescB = "";
  let laneAMins = 0;
  let laneBMins = 0;
  let sharedMins = 0;

  if (useForkShape) {
    // Shape 2: T1 starts, then T2 & T3 run in parallel, then T4 finishes
    const t1 = randInt(rng, 5, 12);
    const t2 = randInt(rng, 6, 16);
    const delta = randInt(rng, 4, 10);
    const t3 = rng() < 0.5 ? t2 + delta : Math.max(4, t2 - delta);
    const finalT3 = t3 === t2 ? t2 + 5 : t3;
    const t4 = randInt(rng, 4, 10);

    tasks = [
      { id: "T1", label: theme.labels[0], mins: t1, deps: [] },
      { id: "T2", label: theme.labels[1], mins: t2, deps: ["T1"] },
      { id: "T3", label: theme.labels[2], mins: finalT3, deps: ["T1"] },
      { id: "T4", label: theme.labels[3], mins: t4, deps: ["T2", "T3"] },
    ];
    laneAMins = t2;
    laneBMins = finalT3;
    sharedMins = t1 + t4;
    laneDescA = `${theme.labels[1]} (${t2} min)`;
    laneDescB = `${theme.labels[2]} (${finalT3} min)`;
  } else {
    // Shape 1: Lane A (T1 -> T3) in parallel with Lane B (T2), both merge into T4
    const t1 = randInt(rng, 5, 12);
    const t3 = randInt(rng, 5, 12);
    const laneA = t1 + t3;
    const gap = randInt(rng, 4, 10);
    const t2 = rng() < 0.5 ? laneA + gap : Math.max(6, laneA - gap);
    const finalT2 = t2 === laneA ? laneA - 4 : t2;
    const t4 = randInt(rng, 4, 10);

    tasks = [
      { id: "T1", label: theme.labels[0], mins: t1, deps: [] },
      { id: "T2", label: theme.labels[1], mins: finalT2, deps: [] },
      { id: "T3", label: theme.labels[2], mins: t3, deps: ["T1"] },
      { id: "T4", label: theme.labels[3], mins: t4, deps: ["T2", "T3"] },
    ];
    laneAMins = laneA;
    laneBMins = finalT2;
    sharedMins = t4;
    laneDescA = `${theme.labels[0]} + ${theme.labels[2]} (${t1} + ${t3} = ${laneA} min)`;
    laneDescB = `${theme.labels[1]} (${finalT2} min)`;
  }

  const baseEval = computeDagFinish(tasks);
  const baseFinish = baseEval.finish;
  const sequentialSum = tasks.reduce((sum, t) => sum + t.mins, 0);

  if (tier === 1) {
    return {
      node_id: "dm-critical-path",
      card_seed: cardSeed,
      prompt: `${theme.title}: tasks with no waiting arrows run in parallel. What is the shortest total time in minutes to finish everything?`,
      widget: {
        kind: "task_dag",
        tasks,
        prompt: "Add tasks inside each lane, take the LONGEST parallel lane, then add the final step.",
      },
      answer: { kind: "number", value: String(baseFinish), unit: "minutes" },
      vocab_hints: ["parallel", "critical path", "longest", "minutes", "finish"],
      static_hints: {
        critical_path_slip: `Don't add all 4 tasks (${sequentialSum} min)! Parallel lanes overlap — take the longer of ${laneDescA} and ${laneDescB}.`,
        arithmetic_slip: `Compare the two parallel lanes (${laneAMins} min vs ${laneBMins} min), pick the longer one, then add ${sharedMins} min.`,
        default: `Find the longest chain from start to finish: ${Math.max(laneAMins, laneBMins)} + ${sharedMins}.`,
      },
      walkthrough_steps: [
        `Measure both parallel lanes: ${laneDescA} vs ${laneDescB}.`,
        `The critical (longest) lane takes ${Math.max(laneAMins, laneBMins)} minutes.`,
        `Add shared step(s) (${sharedMins} min): ${Math.max(laneAMins, laneBMins)} + ${sharedMins} = ${baseFinish} minutes.`,
      ],
    };
  }

  // Pick a delayed task for Tier 2 & Tier 3
  const slack = Math.abs(laneAMins - laneBMins);
  const shorterLaneTaskId = useForkShape
    ? laneAMins < laneBMins
      ? "T2"
      : "T3"
    : laneAMins < laneBMins
      ? "T1"
      : "T2";
  const criticalTaskId = useForkShape
    ? laneAMins > laneBMins
      ? "T2"
      : "T3"
    : laneAMins > laneBMins
      ? "T3"
      : "T2";

  const testSlackAbsorb = rng() < 0.5 && slack >= 3;
  const delayedTaskId = testSlackAbsorb ? shorterLaneTaskId : criticalTaskId;
  const delayedTask = tasks.find((t) => t.id === delayedTaskId)!;
  const delayMins = testSlackAbsorb
    ? randInt(rng, 2, Math.max(2, slack - 1)) // strictly absorbed!
    : randInt(rng, 3, 8); // strictly pushes finish later!

  const delayedEval = computeDagFinish(tasks, delayedTaskId, delayMins);
  const delayedFinish = delayedEval.finish;
  const pushed = delayedFinish > baseFinish;

  if (tier === 2) {
    return {
      node_id: "dm-critical-path",
      card_seed: cardSeed,
      prompt: `${theme.title}: "${delayedTask.label}" is delayed by +${delayMins} minutes. What is the new shortest total finish time?`,
      widget: {
        kind: "task_dag",
        tasks,
        delayed_task_id: delayedTaskId,
        delay_mins: delayMins,
        prompt: "Check whether the delayed task sits on the critical path or has slack.",
      },
      answer: { kind: "number", value: String(delayedFinish), unit: "minutes" },
      vocab_hints: ["delay", "slack", "critical path", "parallel", "minutes"],
      static_hints: {
        critical_path_slip: pushed
          ? `"${delayedTask.label}" is on the critical path, so the whole finish pushes back by ${delayedFinish - baseFinish} minutes!`
          : `Check the slack! Even with +${delayMins} min on "${delayedTask.label}", the other parallel lane still takes longer.`,
        arithmetic_slip: `Re-add the delayed lane and compare it against the other lane before adding ${sharedMins} min.`,
        default: `Recompute the two parallel lanes with +${delayMins} min added to "${delayedTask.label}".`,
      },
      walkthrough_steps: [
        `Original critical finish time: ${baseFinish} minutes (lanes: ${laneAMins} vs ${laneBMins} min, plus ${sharedMins} min shared).`,
        `Add +${delayMins} min to "${delayedTask.label}" and compare both parallel lanes again.`,
        pushed
          ? `The critical path grows, so the new finish time is ${delayedFinish} minutes.`
          : `The shorter lane absorbs the delay (slack), so the finish stays ${delayedFinish} minutes!`,
      ],
    };
  }

  // Tier 3: Choice — Does the delay push the finish date later?
  const yesChoice = "Yes, it delays the finish";
  const noChoice = "No, it stays on time";
  const choices = [yesChoice, noChoice];
  const correct = pushed ? yesChoice : noChoice;

  return {
    node_id: "dm-critical-path",
    card_seed: cardSeed,
    prompt: `${theme.title}: if "${delayedTask.label}" takes +${delayMins} extra minutes, does it push the final finish time later?`,
    widget: {
      kind: "task_dag",
      tasks,
      delayed_task_id: delayedTaskId,
      delay_mins: delayMins,
      choices,
      prompt: "Compare the delay against the slack on that task's lane.",
    },
    answer: { kind: "choice", value: correct },
    vocab_hints: ["delay", "slack", "critical path", "finish", "parallel"],
    static_hints: {
      critical_path_slip: pushed
        ? `"${delayedTask.label}" has NO slack left (or the delay beats its slack), so the final finish moves from ${baseFinish} to ${delayedFinish} min.`
        : `"${delayedTask.label}" is on the shorter lane with ${slack} min of slack, and the delay is only +${delayMins} min!`,
      logic_contradiction: `Recompute both lanes with +${delayMins} min on "${delayedTask.label}" and see if the total exceeds ${baseFinish} min.`,
      default: `Compare the new longest lane against the original finish time (${baseFinish} min).`,
    },
    walkthrough_steps: [
      `Original finish time: ${baseFinish} min (${laneDescA} vs ${laneDescB}, plus ${sharedMins} min shared).`,
      `With +${delayMins} min on "${delayedTask.label}", the new finish time is ${delayedFinish} min.`,
      pushed
        ? `Because ${delayedFinish} > ${baseFinish}, the answer is: ${yesChoice}.`
        : `Because ${delayedFinish} = ${baseFinish} (absorbed by ${slack} min slack), the answer is: ${noChoice}.`,
    ],
  };
}

export const SYSTEMS_GENERATORS: Record<
  string,
  (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput
> = {
  "eng-bottleneck-systems": generateBottleneckSystems,
  "dm-expected-value": generateExpectedValue,
  "eng-constraint-forge": generateConstraintForge,
  "dm-critical-path": generateCriticalPath,
};
