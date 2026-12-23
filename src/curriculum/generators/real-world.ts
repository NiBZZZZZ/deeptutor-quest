import type { GeneratorOutput } from "@/lib/types";
import { createRng, randInt } from "./prng";

const SHOP_ITEMS: Array<{ name: string; min: number; max: number }> = [
  { name: "Notebook", min: 3, max: 9 },
  { name: "Comic Book", min: 4, max: 11 },
  { name: "Water Bottle", min: 6, max: 14 },
  { name: "Snack Pack", min: 3, max: 8 },
  { name: "Sketchpad", min: 5, max: 12 },
  { name: "Dice Set", min: 4, max: 10 },
  { name: "Cap", min: 8, max: 18 },
  { name: "Trail Mix", min: 3, max: 7 },
  { name: "Mini Lantern", min: 7, max: 16 },
  { name: "Sticker Pack", min: 2, max: 6 },
];

const CHART_THEMES: Array<{
  title: string;
  unit: string;
  bars: Array<{ label: string; color: string }>;
}> = [
  {
    title: "Guild Points This Week",
    unit: "points",
    bars: [
      { label: "Mon", color: "#6366f1" },
      { label: "Tue", color: "#0ea5e9" },
      { label: "Wed", color: "#10b981" },
      { label: "Thu", color: "#f59e0b" },
    ],
  },
  {
    title: "Books Read by Squad",
    unit: "books",
    bars: [
      { label: "Wolves", color: "#6366f1" },
      { label: "Falcons", color: "#0ea5e9" },
      { label: "Otters", color: "#10b981" },
      { label: "Lynx", color: "#f43f5e" },
    ],
  },
  {
    title: "Energy Cells Collected",
    unit: "cells",
    bars: [
      { label: "North", color: "#3b82f6" },
      { label: "East", color: "#10b981" },
      { label: "South", color: "#f59e0b" },
      { label: "West", color: "#8b5cf6" },
    ],
  },
  {
    title: "Goals Scored in Practice",
    unit: "goals",
    bars: [
      { label: "Red", color: "#f43f5e" },
      { label: "Blue", color: "#0ea5e9" },
      { label: "Green", color: "#10b981" },
      { label: "Gold", color: "#f59e0b" },
    ],
  },
];

function formatClock(totalMinutes: number): string {
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return `${hour}:${String(minute).padStart(2, "0")}`;
}

export function generateMoneyTime(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const useMoney = rng() < 0.5;

  if (useMoney) {
    const paid =
      tier === 1
        ? rng() < 0.5
          ? 20
          : 50
        : tier === 2
          ? rng() < 0.5
            ? 50
            : 100
          : rng() < 0.5
            ? 100
            : 200;
    const priceScale = tier === 1 ? 1 : tier === 2 ? 2 : 4;

    const idxA = randInt(rng, 0, SHOP_ITEMS.length - 1);
    let idxB = randInt(rng, 0, SHOP_ITEMS.length - 1);
    if (idxB === idxA) idxB = (idxA + 1) % SHOP_ITEMS.length;

    const itemA = SHOP_ITEMS[idxA];
    const itemB = SHOP_ITEMS[idxB];

    const scaledMinA = itemA.min * priceScale;
    const scaledMaxA = Math.min(itemA.max * priceScale, Math.floor(paid * 0.5));
    const priceA = randInt(rng, Math.min(scaledMinA, scaledMaxA), scaledMaxA);

    const maxAllowedB = Math.min(itemB.max * priceScale, paid - priceA - 2);
    const minPriceB = Math.min(itemB.min * priceScale, maxAllowedB);
    const priceB = randInt(rng, Math.max(1, minPriceB), Math.max(1, maxAllowedB));

    const totalCost = priceA + priceB;
    const change = paid - totalCost;

    return {
      node_id: "math-money-time",
      card_seed: cardSeed,
      prompt: `You buy a ${itemA.name} ($${priceA}) and a ${itemB.name} ($${priceB}). You pay $${paid}. How many dollars in change do you get back?`,
      widget: {
        kind: "real_world_card",
        variant: "money",
        title: "Market Counter",
        items: [
          { label: itemA.name, value: `$${priceA}` },
          { label: itemB.name, value: `$${priceB}` },
          { label: "You pay", value: `$${paid}` },
        ],
        prompt: "Add both prices, then subtract from the bill you paid.",
      },
      answer: { kind: "number", value: String(change), unit: "dollars" },
      vocab_hints: ["change", "dollars", "total", "subtract", "minus"],
      static_hints: {
        arithmetic_slip: `First check $${priceA} + $${priceB} = $${totalCost}. Now subtract $${totalCost} from $${paid}.`,
        sign_error: "Change is what is left over, so subtract the total cost from the amount you paid.",
        place_value: `Count up from $${totalCost} to $${paid} using tens and ones.`,
        default: `Add $${priceA} + $${priceB} first, then find how much more is needed to reach $${paid}.`,
      },
      walkthrough_steps: [
        `Add the two items: $${priceA} + $${priceB} = $${totalCost}.`,
        `Subtract the total from what you paid: $${paid} − $${totalCost} = $${change}.`,
        `Answer: $${change} in change.`,
      ],
    };
  }

  // Time variant: clean integer minutes
  const hour = randInt(rng, 1, 6);
  const askMinutesUntil = rng() < 0.5;

  if (!askMinutesUntil) {
    const startMin = randInt(rng, 0, 9) * 5; // 0..45
    const duration =
      tier === 1
        ? randInt(rng, 4, 11) * 5 // 20..55 min
        : tier === 2
          ? randInt(rng, 7, 17) * 5 // 35..85 min
          : randInt(rng, 9, 23) * 5; // 45..115 min
    const startTotal = hour * 60 + startMin;
    const endTotal = startTotal + duration;
    const startStr = formatClock(startTotal);
    const endStr = formatClock(endTotal);
    const endHour = Math.floor(endTotal / 60);
    const crossesHour = endHour > hour;
    const toNextHour = 60 - startMin;
    const fullExtraHours = endHour - (hour + 1);
    const pastEndHour = endTotal - endHour * 60;

    const walkthroughSteps = crossesHour
      ? fullExtraHours > 0
        ? [
            `Jump from ${startStr} to ${hour + 1}:00: that is ${toNextHour} minutes.`,
            `Add ${fullExtraHours} full hour (${fullExtraHours * 60} min) plus ${pastEndHour} minutes past ${endHour}:00.`,
            `Total elapsed time: ${toNextHour} + ${fullExtraHours * 60} + ${pastEndHour} = ${duration} minutes.`,
          ]
        : [
            `Jump from ${startStr} to ${endHour}:00: that is ${toNextHour} minutes.`,
            `Add the extra minutes from ${endHour}:00 to ${endStr}: ${pastEndHour} minutes.`,
            `Total elapsed time: ${toNextHour} + ${pastEndHour} = ${duration} minutes.`,
          ]
      : [
          `Both times are in the ${hour}:00 hour.`,
          `Subtract the minutes: ${endTotal % 60} − ${startMin} = ${duration}.`,
          `Total elapsed time: ${duration} minutes.`,
        ];

    return {
      node_id: "math-money-time",
      card_seed: cardSeed,
      prompt: `Quest training starts at ${startStr} and finishes at ${endStr}. How many minutes passed?`,
      widget: {
        kind: "real_world_card",
        variant: "time",
        title: "Clock Checkpoint",
        start_time: startStr,
        end_time: endStr,
        unknown_slot: "duration",
        items: [
          { label: "Start", value: startStr },
          { label: "Finish", value: endStr },
        ],
        prompt: "Count the elapsed minutes from start to finish.",
      },
      answer: { kind: "number", value: String(duration), unit: "minutes" },
      vocab_hints: ["minutes", "elapsed", "start", "finish", "clock"],
      static_hints: {
        arithmetic_slip: crossesHour
          ? `Jump from ${startStr} to ${hour + 1}:00 (+${toNextHour} min), then continue counting to ${endStr}.`
          : `Both times are in the ${hour}:00 hour, so subtract the minutes: ${endTotal % 60} − ${startMin}.`,
        sign_error: "Count forward from the start time to the finish time.",
        default: crossesHour
          ? `First find how many minutes until ${hour + 1}:00, then add the rest up to ${endStr}.`
          : `Skip-count by 5s from ${startStr} up to ${endStr}.`,
      },
      walkthrough_steps: walkthroughSteps,
    };
  }

  // Minutes left until target time after a timed activity
  const startMin = randInt(rng, 0, tier === 1 ? 4 : 7) * 5;
  const activityMins =
    tier === 1 ? randInt(rng, 4, 7) * 5 : tier === 2 ? randInt(rng, 5, 10) * 5 : randInt(rng, 7, 13) * 5;
  const startTotal = hour * 60 + startMin;
  const finishTotal = startTotal + activityMins;
  const finishHour = Math.floor(finishTotal / 60);
  const targetHour = Math.max(hour + (tier === 3 ? 2 : 1), finishHour + 1);
  const targetTotal = targetHour * 60;
  const minutesLeft = targetTotal - finishTotal;

  const startStr = formatClock(startTotal);
  const finishStr = formatClock(finishTotal);
  const targetStr = formatClock(targetTotal);

  return {
    node_id: "math-money-time",
    card_seed: cardSeed,
    prompt: `You start at ${startStr} and spend ${activityMins} minutes reading. How many minutes are left until ${targetStr}?`,
    widget: {
      kind: "real_world_card",
      variant: "time",
      title: "Deadline Timer",
      start_time: startStr,
      duration_minutes: activityMins,
      target_time: targetStr,
      unknown_slot: "remaining",
      items: [
        { label: "Start", value: startStr },
        { label: "Reading", value: `${activityMins} min` },
        { label: "Target", value: targetStr },
      ],
      prompt: "Find when reading ends, then count the minutes left until the target.",
    },
    answer: { kind: "number", value: String(minutesLeft), unit: "minutes" },
    vocab_hints: ["minutes", "elapsed", "total", "target", "clock"],
    static_hints: {
      arithmetic_slip: `Add ${activityMins} min to ${startStr} to get ${finishStr}, then count forward to ${targetStr}.`,
      default: `First find what time it is after ${activityMins} minutes past ${startStr}.`,
    },
    walkthrough_steps: [
      `Add ${activityMins} minutes to ${startStr}: reading ends at ${finishStr}.`,
      `Count from ${finishStr} to ${targetStr}: that is ${minutesLeft} minutes.`,
      `Answer: ${minutesLeft} minutes left.`,
    ],
  };
}

export function generateChartsEstimation(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const theme = CHART_THEMES[randInt(rng, 0, CHART_THEMES.length - 1)];
  const [minVal, maxVal] = tier === 1 ? [4, 28] : tier === 2 ? [15, 65] : [35, 120];

  const chartBars = theme.bars.map((bar) => ({
    label: bar.label,
    value: randInt(rng, minVal, maxVal),
    color: bar.color,
  }));

  const idxA = randInt(rng, 0, 3);
  let idxB = randInt(rng, 0, 3);
  if (idxB === idxA) idxB = (idxA + 1) % 4;

  // Ensure distinct values when comparing
  if (chartBars[idxA].value === chartBars[idxB].value) {
    chartBars[idxB].value =
      chartBars[idxB].value < maxVal ? chartBars[idxB].value + 2 : chartBars[idxB].value - 2;
  }

  const barA = chartBars[idxA];
  const barB = chartBars[idxB];
  const askTotal = rng() < 0.5;

  if (askTotal) {
    const total = barA.value + barB.value;
    return {
      node_id: "math-charts-estimation",
      card_seed: cardSeed,
      prompt: `Look at "${theme.title}". How many ${theme.unit} did ${barA.label} and ${barB.label} earn in total?`,
      widget: {
        kind: "real_world_card",
        variant: "bar_chart",
        title: theme.title,
        chart_bars: chartBars,
        prompt: `Add the bars for ${barA.label} and ${barB.label}.`,
      },
      answer: { kind: "number", value: String(total), unit: theme.unit },
      vocab_hints: ["chart", "total", "bar", "add", "compare"],
      static_hints: {
        arithmetic_slip: `Check both bar heights: ${barA.label} is ${barA.value} and ${barB.label} is ${barB.value}.`,
        sign_error: "To find a total of two bars, add them instead of subtracting.",
        default: `Read the value of ${barA.label} and ${barB.label}, then add them together.`,
      },
      walkthrough_steps: [
        `Read the two bars: ${barA.label} = ${barA.value}, ${barB.label} = ${barB.value}.`,
        `Add them together: ${barA.value} + ${barB.value} = ${total}.`,
        `Answer: ${total} ${theme.unit}.`,
      ],
    };
  }

  const high = barA.value > barB.value ? barA : barB;
  const low = barA.value > barB.value ? barB : barA;
  const diff = high.value - low.value;

  return {
    node_id: "math-charts-estimation",
    card_seed: cardSeed,
    prompt: `Look at "${theme.title}". How many more ${theme.unit} does ${high.label} have than ${low.label}?`,
    widget: {
      kind: "real_world_card",
      variant: "bar_chart",
      title: theme.title,
      chart_bars: chartBars,
      prompt: `Compare ${high.label} and ${low.label} to find the difference.`,
    },
    answer: { kind: "number", value: String(diff), unit: theme.unit },
    vocab_hints: ["chart", "difference", "compare", "bar", "subtract"],
    static_hints: {
      arithmetic_slip: `Double-check the heights: ${high.label} is ${high.value} and ${low.label} is ${low.value}.`,
      sign_error: `"How many more" means subtract the smaller bar (${low.value}) from the larger bar (${high.value}).`,
      default: `Find ${high.value} − ${low.value} to measure the gap between the two bars.`,
    },
    walkthrough_steps: [
      `Read the two bars: ${high.label} = ${high.value}, ${low.label} = ${low.value}.`,
      `Subtract the smaller bar from the larger bar: ${high.value} − ${low.value} = ${diff}.`,
      `Answer: ${diff} more ${theme.unit}.`,
    ],
  };
}

export const REAL_WORLD_GENERATORS: Record<
  string,
  (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput
> = {
  "math-money-time": generateMoneyTime,
  "math-charts-estimation": generateChartsEstimation,
};
