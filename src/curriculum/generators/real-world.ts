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
        ? pastEndHour === 0
          ? [
              `Jump from ${startStr} to ${hour + 1}:00: that is ${toNextHour} minutes.`,
              `Add ${fullExtraHours} full hour${fullExtraHours > 1 ? "s" : ""} (${fullExtraHours * 60} min) to reach ${endStr}.`,
              `Total elapsed time: ${toNextHour} + ${fullExtraHours * 60} = ${duration} minutes.`,
            ]
          : [
              `Jump from ${startStr} to ${hour + 1}:00: that is ${toNextHour} minutes.`,
              `Add ${fullExtraHours} full hour${fullExtraHours > 1 ? "s" : ""} (${fullExtraHours * 60} min) plus ${pastEndHour} minutes past ${endHour}:00.`,
              `Total elapsed time: ${toNextHour} + ${fullExtraHours * 60} + ${pastEndHour} = ${duration} minutes.`,
            ]
        : pastEndHour === 0
          ? [
              `Jump straight from ${startStr} to ${endStr}.`,
              `Count how many minutes remain in the hour: 60 − ${startMin} = ${toNextHour}.`,
              `Total elapsed time: ${duration} minutes.`,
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
          ? pastEndHour === 0
            ? fullExtraHours > 0
              ? `Jump from ${startStr} to ${hour + 1}:00 (+${toNextHour} min), then add ${fullExtraHours} full hour${fullExtraHours > 1 ? "s" : ""} to reach ${endStr}.`
              : `Count how many minutes are left in the hour from ${startStr} to ${endStr} (60 − ${startMin}).`
            : `Jump from ${startStr} to ${hour + 1}:00 (+${toNextHour} min), then continue counting to ${endStr}.`
          : `Both times are in the ${hour}:00 hour, so subtract the minutes: ${endTotal % 60} − ${startMin}.`,
        sign_error: "Count forward from the start time to the finish time.",
        default: crossesHour
          ? pastEndHour === 0 && fullExtraHours === 0
            ? `Count forward from ${startStr} straight to ${endStr}.`
            : `First find how many minutes until ${hour + 1}:00, then add the rest up to ${endStr}.`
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

  // Tier 2-3 Fermi/sanity-check variant: clean round values, check exact total of all 4 bars
  if (tier >= 2 && rng() < 0.25) {
    const mult = tier === 2 ? 10 : 20;
    const minFactor = tier === 2 ? 2 : 3;
    const maxFactor = tier === 2 ? 8 : 9;
    const chartBars = theme.bars.map((bar) => ({
      label: bar.label,
      value: randInt(rng, minFactor, maxFactor) * mult,
      color: bar.color,
    }));
    const exactTotal = chartBars.reduce((sum, b) => sum + b.value, 0);
    const fakeClaim = exactTotal + (rng() < 0.5 ? mult * 4 : -mult * 3);
    const partialSum = chartBars[0].value + chartBars[1].value;

    return {
      node_id: "math-charts-estimation",
      card_seed: cardSeed,
      prompt: `Sanity check on "${theme.title}": a poster claims the combined total is ${fakeClaim} ${theme.unit}. Add all 4 bars to find the true total.`,
      widget: {
        kind: "real_world_card",
        variant: "bar_chart",
        title: theme.title,
        chart_bars: chartBars,
        prompt: "Add every bar quickly to sanity-check the poster's claim.",
      },
      answer: { kind: "number", value: String(exactTotal), unit: theme.unit },
      vocab_hints: ["estimate", "total", "chart", "all bars", "check"],
      static_hints: {
        arithmetic_slip: `Pair them up: ${chartBars[0].label} + ${chartBars[1].label} = ${partialSum}. Now add ${chartBars[2].label} (${chartBars[2].value}) and ${chartBars[3].label} (${chartBars[3].value}).`,
        place_value: `Add the tens cleanly: ${chartBars.map((b) => b.value).join(" + ")}.`,
        default: `Sum all four bar values (${chartBars.map((b) => b.value).join(", ")}) instead of trusting the poster.`,
      },
      walkthrough_steps: [
        `Read all four bars: ${chartBars.map((b) => `${b.label} = ${b.value}`).join(", ")}.`,
        `Group in pairs: (${chartBars[0].value} + ${chartBars[1].value}) + (${chartBars[2].value} + ${chartBars[3].value}) = ${partialSum} + ${exactTotal - partialSum}.`,
        `True total: ${exactTotal} ${theme.unit} (so the poster's ${fakeClaim} is wrong).`,
      ],
    };
  }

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

function formatMoneyFromCents(cents: number): string {
  if (cents % 100 === 0) return `$${cents / 100}`;
  return `$${(cents / 100).toFixed(2)}`;
}

function shuffleInPlace<T>(rng: () => number, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = randInt(rng, 0, i);
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

const DEAL_THEMES: Array<{
  title: string;
  itemPlural: string;
  itemSingular: string;
  packNames: [string, string, string];
}> = [
  {
    title: "Juice Box Showdown",
    itemPlural: "boxes",
    itemSingular: "box",
    packNames: ["Mini Pack", "Family Pack", "Mega Crate"],
  },
  {
    title: "Sticker Bundle Check",
    itemPlural: "sheets",
    itemSingular: "sheet",
    packNames: ["Pocket Pack", "Club Pack", "Super Vault"],
  },
  {
    title: "Trail Bar Deals",
    itemPlural: "bars",
    itemSingular: "bar",
    packNames: ["Starter Box", "Hiker Pack", "Expedition Tub"],
  },
  {
    title: "Trading Card Packs",
    itemPlural: "packs",
    itemSingular: "pack",
    packNames: ["Duo Bundle", "Squad Bundle", "Champion Box"],
  },
  {
    title: "Pencil Pack Check",
    itemPlural: "pencils",
    itemSingular: "pencil",
    packNames: ["Desk Pack", "Studio Pack", "Classroom Bin"],
  },
];

const DECOY_STICKERS = ["MEGA DEAL!", "BEST VALUE!", "HOT PICK!", "TOP SELLER!", "SAVE BIG!"];

export function generateUnitPriceTraps(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const theme = DEAL_THEMES[randInt(rng, 0, DEAL_THEMES.length - 1)];

  type RawOffer = {
    title: string;
    sticker?: string;
    basePriceCents: number;
    feeCents: number;
    qty: number;
    footnote?: string;
  };

  // Pick clean unit prices (cents per item) that are strictly distinct
  const unitPool =
    tier === 1
      ? [100, 125, 150, 200, 250, 300]
      : tier === 2
        ? [75, 100, 125, 150, 175, 200, 250]
        : [50, 75, 100, 125, 150, 175, 200, 225, 250];

  const qtyPool = tier === 1 ? [2, 4, 6, 8] : tier === 2 ? [4, 6, 8, 10] : [4, 6, 8, 10, 12];

  const rawOffers: RawOffer[] = [];
  const offerCount = tier === 1 ? 2 : 3;

  // Choose strictly unique unit prices via random sampling without replacement
  const shuffledUnits = shuffleInPlace(rng, [...unitPool]);
  const chosenUnits = shuffledUnits.slice(0, offerCount);
  const minUnit = Math.min(...chosenUnits);

  // Pick distinct quantities
  const shuffledQtys = shuffleInPlace(rng, [...qtyPool]);
  const chosenQtys = shuffledQtys.slice(0, offerCount);

  // Decide which offer gets a shipping/fee footnote in tier >= 2 (bias toward a decoy)
  const nonWinnerIndices = chosenUnits
    .map((u, idx) => (u > minUnit ? idx : -1))
    .filter((idx) => idx >= 0);
  const decoyFeeIdx =
    tier >= 2 ? nonWinnerIndices[randInt(rng, 0, nonWinnerIndices.length - 1)] : -1;
  const secondFeeIdx =
    tier === 3 && nonWinnerIndices.length > 1
      ? nonWinnerIndices.find((idx) => idx !== decoyFeeIdx) ?? -1
      : -1;

  for (let i = 0; i < offerCount; i += 1) {
    const qty = chosenQtys[i];
    const targetUnitCents = chosenUnits[i];
    let totalCents = targetUnitCents * qty;
    // Keep total price a clean multiple of 50 cents or 25 cents; round up gently if odd
    if (totalCents % 25 !== 0) {
      totalCents = Math.ceil(totalCents / 25) * 25;
    }

    let feeCents = 0;
    let footnote: string | undefined;
    if (i === decoyFeeIdx || i === secondFeeIdx) {
      const feeDollars = tier === 2 ? randInt(rng, 2, 4) : randInt(rng, 2, 6);
      const candidateFee = feeDollars * 100;
      if (candidateFee < totalCents - 100) {
        feeCents = candidateFee;
        footnote = `+$${feeDollars} ${rng() < 0.5 ? "shipping" : "handling"}`;
      }
    }

    const basePriceCents = totalCents - feeCents;
    const isDecoy = i === nonWinnerIndices[0] || (tier === 3 && i === decoyFeeIdx);
    const sticker = isDecoy ? DECOY_STICKERS[randInt(rng, 0, DECOY_STICKERS.length - 1)] : undefined;

    rawOffers.push({
      title: theme.packNames[i],
      sticker,
      basePriceCents,
      feeCents,
      qty,
      footnote,
    });
  }

  // Shuffle display order so winning ID is evenly distributed across A, B, (C)
  shuffleInPlace(rng, rawOffers);

  const ids = ["A", "B", "C"];
  const offers = rawOffers.map((raw, idx) => ({
    id: ids[idx],
    title: raw.title,
    ...(raw.sticker ? { sticker: raw.sticker } : {}),
    price: formatMoneyFromCents(raw.basePriceCents),
    quantity: `${raw.qty} ${theme.itemPlural}`,
    ...(raw.footnote ? { footnote: raw.footnote } : {}),
  }));

  // Exact rational comparison: (totalCentsA * qtyB) vs (totalCentsB * qtyA)
  let winnerIdx = 0;
  for (let i = 1; i < rawOffers.length; i += 1) {
    const bestTotal = rawOffers[winnerIdx].basePriceCents + rawOffers[winnerIdx].feeCents;
    const bestQty = rawOffers[winnerIdx].qty;
    const curTotal = rawOffers[i].basePriceCents + rawOffers[i].feeCents;
    const curQty = rawOffers[i].qty;
    if (curTotal * bestQty < bestTotal * curQty) {
      winnerIdx = i;
    }
  }

  // Guarantee strict uniqueness; if a tie ever occurred, bump every non-winner by $1
  for (let i = 0; i < rawOffers.length; i += 1) {
    if (i === winnerIdx) continue;
    const bestTotal = rawOffers[winnerIdx].basePriceCents + rawOffers[winnerIdx].feeCents;
    const bestQty = rawOffers[winnerIdx].qty;
    const curTotal = rawOffers[i].basePriceCents + rawOffers[i].feeCents;
    const curQty = rawOffers[i].qty;
    if (curTotal * bestQty === bestTotal * curQty) {
      rawOffers[i].basePriceCents += 100;
      offers[i].price = formatMoneyFromCents(rawOffers[i].basePriceCents);
    }
  }

  const winningOffer = offers[winnerIdx];
  const winnerRaw = rawOffers[winnerIdx];
  const winnerUnit = (winnerRaw.basePriceCents + winnerRaw.feeCents) / winnerRaw.qty;

  const breakdown = offers
    .map((offer, i) => {
      const total = rawOffers[i].basePriceCents + rawOffers[i].feeCents;
      const unitCents = total / rawOffers[i].qty;
      const feeNote = rawOffers[i].feeCents > 0 ? ` (${offer.price} + ${formatMoneyFromCents(rawOffers[i].feeCents)})` : "";
      return `${offer.id}: ${formatMoneyFromCents(total)}${feeNote} ÷ ${rawOffers[i].qty} = ${formatMoneyFromCents(Math.round(unitCents))}/${theme.itemSingular}`;
    })
    .join(" · ");

  const hasFees = rawOffers.some((o) => o.feeCents > 0);
  const feeHintText = hasFees
    ? "Don't forget to add the shipping/handling footnote before dividing by the count!"
    : "Ignore the loud sticker and divide total price by the number of items.";

  return {
    node_id: "rw-unit-price-traps",
    card_seed: cardSeed,
    prompt: `Which offer gives the lowest price per ${theme.itemSingular}?`,
    widget: {
      kind: "real_world_card",
      variant: "deal_compare",
      title: theme.title,
      offers,
      choices: offers.map((o) => o.id),
      prompt: hasFees
        ? "Add any footnotes first, then compare the true cost per item."
        : "Compare the cost for 1 item in each offer — ignore hype stickers.",
    },
    answer: { kind: "choice", value: winningOffer.id },
    vocab_hints: ["unit price", "deal", "shipping", "each", "compare"],
    static_hints: {
      unit_price_trap: feeHintText,
      logic_contradiction: `Check the cost of ONE ${theme.itemSingular} in every offer: divide (price + fees) by quantity.`,
      default: feeHintText,
    },
    walkthrough_steps: [
      `Find the real total for each offer (price plus any shipping/handling fee).`,
      `Divide by quantity: ${breakdown}.`,
      `Offer ${winningOffer.id} (${winningOffer.title}) is cheapest at ${formatMoneyFromCents(Math.round(winnerUnit))} per ${theme.itemSingular}.`,
    ],
  };
}

const CONFOUNDER_SCENARIOS: Array<{
  title: string;
  unit: string;
  leftLabel: string;
  rightLabel: string;
  claim: string;
  leftVal: number;
  rightVal: number;
  baselineMin: number;
  correct: string;
  distractors: [string, string];
  explain: string;
}> = [
  {
    title: "Ice Cream & Sunburns",
    unit: "cases",
    leftLabel: "Spring",
    rightLabel: "Summer",
    claim: "A blog says ice cream causes sunburns because both rose in Summer.",
    leftVal: 82,
    rightVal: 88,
    baselineMin: 78,
    correct: "Hot sunny weather causes both",
    distractors: [
      "Ice cream melts sunscreen faster",
      "The chart has too few colors",
    ],
    explain: "Hot summer weather pushes up both ice cream sales and sunburns at the same time.",
  },
  {
    title: "Umbrellas & Puddle Splashes",
    unit: "count",
    leftLabel: "May",
    rightLabel: "June",
    claim: "A headline says umbrellas create rain because both jumped together.",
    leftVal: 46,
    rightVal: 51,
    baselineMin: 43,
    correct: "Rainy storms make both rise",
    distractors: [
      "Umbrellas pull clouds downward",
      "June always has longer names",
    ],
    explain: "Rainstorms are the hidden cause driving both umbrella sales and puddles.",
  },
  {
    title: "Helmets & Bike Trips",
    unit: "trips",
    leftLabel: "April",
    rightLabel: "July",
    claim: "A poster claims buying helmets makes roads busier with bikes.",
    leftVal: 90,
    rightVal: 96,
    baselineMin: 86,
    correct: "Warm weather brings more riders out",
    distractors: [
      "Bright helmets slow down cars",
      "Bike tires grow in July",
    ],
    explain: "Warm sunny days are the hidden cause behind both extra helmet sales and more bike rides.",
  },
  {
    title: "Hot Cocoa & Scarves",
    unit: "sales",
    leftLabel: "Oct",
    rightLabel: "Dec",
    claim: "An ad claims drinking cocoa makes people buy scarves.",
    leftVal: 60,
    rightVal: 66,
    baselineMin: 56,
    correct: "Cold winter weather causes both",
    distractors: [
      "Scarves make cocoa taste sweeter",
      "Cups shrink in colder months",
    ],
    explain: "Cold temperatures explain why both hot cocoa and scarf sales rise together.",
  },
];

const SNEAKY_CHART_THEMES: Array<{
  title: string;
  unit: string;
  leftLabel: string;
  rightLabel: string;
  colors: [string, string];
}> = [
  { title: "App Speed Score", unit: "points", leftLabel: "App A", rightLabel: "App B", colors: ["#6366f1", "#10b981"] },
  { title: "Battery Life Test", unit: "minutes", leftLabel: "Pack A", rightLabel: "Pack B", colors: ["#0ea5e9", "#f59e0b"] },
  { title: "Weekly Reading Score", unit: "pages", leftLabel: "Blue", rightLabel: "Gold", colors: ["#3b82f6", "#eab308"] },
  { title: "Club Attendance", unit: "kids", leftLabel: "Last Wk", rightLabel: "This Wk", colors: ["#8b5cf6", "#f43f5e"] },
];

export function generateSneakyChart(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);

  // Tier 3 (and occasionally Tier 2? Keep Tier 3 focused on confounder / correlation vs causation + cropped axis)
  if (tier === 3) {
    const scenario = CONFOUNDER_SCENARIOS[randInt(rng, 0, CONFOUNDER_SCENARIOS.length - 1)];
    const choices = shuffleInPlace(rng, [scenario.correct, ...scenario.distractors]);

    return {
      node_id: "math-chart-detective",
      card_seed: cardSeed,
      prompt: `${scenario.claim} Notice the axis starts at ${scenario.baselineMin}. What hidden cause best explains why both rose together?`,
      widget: {
        kind: "real_world_card",
        variant: "sneaky_chart",
        title: scenario.title,
        baseline_min: scenario.baselineMin,
        true_min: 0,
        chart_bars: [
          { label: scenario.leftLabel, value: scenario.leftVal, color: "#6366f1" },
          { label: scenario.rightLabel, value: scenario.rightVal, color: "#f43f5e" },
        ],
        choices,
        prompt: "Watch for correlation vs causation — find the third factor driving both.",
      },
      answer: { kind: "choice", value: scenario.correct },
      vocab_hints: ["hidden cause", "correlation", "causation", "axis", "baseline"],
      static_hints: {
        logic_contradiction: "Two things moving up together does not mean one causes the other. Look for a shared outside cause.",
        default: `Ask: what single outside change explains both ${scenario.leftLabel} and ${scenario.rightLabel} rising?`,
      },
      walkthrough_steps: [
        `Spot the cropped axis: starting at ${scenario.baselineMin} exaggerates a jump of only ${scenario.rightVal - scenario.leftVal} ${scenario.unit}.`,
        `Check the claim: moving together (correlation) does not prove one caused the other.`,
        `Hidden cause: ${scenario.explain}`,
      ],
    };
  }

  const theme = SNEAKY_CHART_THEMES[randInt(rng, 0, SNEAKY_CHART_THEMES.length - 1)];
  const basePairs: Array<{ low: number; high: number; baseline: number }> = [
    { low: 48, high: 50, baseline: 46 },
    { low: 48, high: 51, baseline: 45 },
    { low: 92, high: 95, baseline: 89 },
    { low: 90, high: 94, baseline: 86 },
    { low: 60, high: 64, baseline: 56 },
    { low: 76, high: 79, baseline: 73 },
  ];
  const pair = basePairs[randInt(rng, 0, basePairs.length - 1)];
  const diff = pair.high - pair.low;
  const swap = rng() < 0.5;

  const barA = {
    label: theme.leftLabel,
    value: swap ? pair.high : pair.low,
    color: theme.colors[0],
  };
  const barB = {
    label: theme.rightLabel,
    value: swap ? pair.low : pair.high,
    color: theme.colors[1],
  };
  const higher = barA.value > barB.value ? barA : barB;
  const lower = barA.value > barB.value ? barB : barA;

  const askIsDouble = tier === 1 && rng() < 0.5;
  if (askIsDouble) {
    const correct = `No, only ${diff} ${theme.unit} higher`;
    const distractor1 = "Yes, the bar is really double";
    const distractor2 = `No, it is ${lower.value} ${theme.unit} higher`;
    const choices = shuffleInPlace(rng, [correct, distractor1, distractor2]);

    return {
      node_id: "math-chart-detective",
      card_seed: cardSeed,
      prompt: `The chart starts at ${pair.baseline}, not 0. Is ${higher.label} (${higher.value}) really double ${lower.label} (${lower.value})?`,
      widget: {
        kind: "real_world_card",
        variant: "sneaky_chart",
        title: theme.title,
        baseline_min: pair.baseline,
        true_min: 0,
        chart_bars: [barA, barB],
        choices,
        prompt: "Reset the y-axis back to 0 in your head before comparing heights.",
      },
      answer: { kind: "choice", value: correct },
      vocab_hints: ["axis", "baseline", "double", "scale", "compare"],
      static_hints: {
        logic_contradiction: `Compare the actual values ${higher.value} and ${lower.value}. Double ${lower.value} would be ${lower.value * 2}!`,
        default: `Starting at ${pair.baseline} makes the gap look huge. Subtract ${higher.value} − ${lower.value}.`,
      },
      walkthrough_steps: [
        `Notice the y-axis starts at ${pair.baseline} instead of 0.`,
        `True difference: ${higher.value} − ${lower.value} = ${diff} ${theme.unit} (double ${lower.value} would be ${lower.value * 2}).`,
        `So the answer is: ${correct}.`,
      ],
    };
  }

  const fakeDiff = Math.round(((higher.value - pair.baseline) / (lower.value - pair.baseline)) * 10);
  const wrongVal = fakeDiff !== diff && fakeDiff > 0 ? fakeDiff : diff + 10;
  const correct = `${diff} ${theme.unit}`;
  const distractor1 = `${wrongVal} ${theme.unit}`;
  const distractor2 = `${diff + lower.value} ${theme.unit}`;
  const choices = shuffleInPlace(rng, [correct, distractor1, distractor2]);

  return {
    node_id: "math-chart-detective",
    card_seed: cardSeed,
    prompt: `This chart crops the bottom axis at ${pair.baseline}. After resetting the axis to 0, what is the true difference between ${higher.label} and ${lower.label}?`,
    widget: {
      kind: "real_world_card",
      variant: "sneaky_chart",
      title: theme.title,
      baseline_min: pair.baseline,
      true_min: 0,
      chart_bars: [barA, barB],
      choices,
      prompt: "Ignore the zoomed-in bar height and subtract the real numbers.",
    },
    answer: { kind: "choice", value: correct },
    vocab_hints: ["axis", "baseline", "difference", "true scale", "chart"],
    static_hints: {
      logic_contradiction: `Don't eyeball the cropped bar! Subtract the smaller real value (${lower.value}) from the larger (${higher.value}).`,
      arithmetic_slip: `Calculate ${higher.value} − ${lower.value}.`,
      default: `True difference = ${higher.value} − ${lower.value}.`,
    },
    walkthrough_steps: [
      `Read the real bar values: ${higher.label} = ${higher.value}, ${lower.label} = ${lower.value}.`,
      `Resetting the baseline to 0 keeps the exact gap: ${higher.value} − ${lower.value} = ${diff}.`,
      `True difference: ${diff} ${theme.unit}.`,
    ],
  };
}

export function generateCompoundOpportunity(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);

  // Use +50% integer rounds in Tier 3 half the time; ×2 doubling otherwise
  const useFiftyPercent = tier === 3 && rng() < 0.5;

  let linearValues: number[] = [];
  let snowballValues: number[] = [];
  let linearRule = "";
  let snowballRule = "";
  let crossWeek = 0;

  if (useFiftyPercent) {
    // Power-of-2 starts stay exact integers for multiple +50% rounds
    const starts = [16, 32, 64];
    const start = starts[randInt(rng, 0, starts.length - 1)];
    const rounds = start === 16 ? 5 : 6; // indices 0..rounds-1 -> Weeks 1..rounds
    snowballValues = [start];
    for (let i = 1; i < rounds; i += 1) {
      snowballValues.push((snowballValues[i - 1] * 3) / 2);
    }

    // Choose linearStart and step so linear leads early and snowball overtakes cleanly
    const step = start === 16 ? randInt(rng, 7, 10) : start === 32 ? randInt(rng, 16, 20) : randInt(rng, 32, 42);
    const linearStart = start + Math.round(step * 1.5);
    linearValues = [];
    for (let i = 0; i < rounds; i += 1) {
      linearValues.push(linearStart + i * step);
    }

    // Find exact first week (1-indexed) where snowball > linear
    for (let i = 0; i < rounds; i += 1) {
      if (snowballValues[i] > linearValues[i]) {
        crossWeek = i + 1;
        break;
      }
    }

    // Guarantee a clean crossover after Week 2
    if (crossWeek < 3) {
      const adjustedStep = Math.round(start * 0.55);
      const adjustedStart = start + adjustedStep;
      linearValues = Array.from({ length: rounds }, (_, i) => adjustedStart + i * adjustedStep);
      crossWeek = 0;
      for (let i = 0; i < rounds; i += 1) {
        if (snowballValues[i] > linearValues[i]) {
          crossWeek = i + 1;
          break;
        }
      }
    }

    // Fallback safe guaranteed +50% race if edge case occurs
    if (crossWeek < 3) {
      snowballValues = [32, 48, 72, 108, 162, 243];
      linearValues = [60, 80, 100, 120, 140, 160];
      crossWeek = 5;
    }

    const linStep = linearValues[1] - linearValues[0];
    linearRule = `+${linStep}/wk`;
    snowballRule = "+50%/wk";
  } else {
    // Doubling (×2) race with clean integers
    const compStart = randInt(rng, 2, 5);
    const rounds = 6; // Weeks 1..6
    snowballValues = [];
    for (let i = 0; i < rounds; i += 1) {
      snowballValues.push(compStart * Math.pow(2, i));
    }

    // Pick desired crossover week: 4 or 5 so early weeks feel like Linear dominates
    const targetCross = tier === 1 ? 4 : randInt(rng, 4, 5);
    const linearStep = Math.max(4, Math.round(snowballValues[targetCross - 2] * 0.45));
    const minLinStart = snowballValues[targetCross - 2] - linearStep * (targetCross - 2) + 2;
    const maxLinStart = snowballValues[targetCross - 1] - linearStep * (targetCross - 1) - 2;
    const linearStart =
      minLinStart <= maxLinStart
        ? randInt(rng, minLinStart, maxLinStart)
        : snowballValues[targetCross - 2] + 3;

    linearValues = Array.from({ length: rounds }, (_, i) => linearStart + i * linearStep);
    crossWeek = 0;
    for (let i = 0; i < rounds; i += 1) {
      if (snowballValues[i] > linearValues[i]) {
        crossWeek = i + 1;
        break;
      }
    }

    // Safety guarantee: Linear strictly leads early, Snowball strictly passes at crossWeek >= 3
    if (crossWeek < 3) {
      snowballValues = [2, 4, 8, 16, 32, 64];
      linearValues = [8, 12, 16, 20, 24, 28];
      crossWeek = 5;
    }

    const linStep = linearValues[1] - linearValues[0];
    linearRule = `+${linStep}/wk`;
    snowballRule = "×2/wk";
  }

  // Decide question mode:
  // ~55% "Which track finishes ahead at Week N?" (sometimes N < crossWeek so Linear wins!)
  // ~45% (Tier 2-3) "Which week does Snowball FIRST pass Linear?"
  const askCrossWeek = tier >= 2 && rng() < 0.45;

  if (askCrossWeek) {
    const shownCount = Math.max(2, crossWeek - 1);
    const correct = `Week ${crossWeek}`;
    const optWeeks = new Set<number>([crossWeek]);
    const candidates = [crossWeek - 1, crossWeek + 1, crossWeek + 2, crossWeek - 2].filter(
      (w) => w >= 2 && w <= snowballValues.length + 1,
    );
    for (const w of candidates) {
      if (optWeeks.size >= 3) break;
      optWeeks.add(w);
    }
    const choices = Array.from(optWeeks)
      .sort((a, b) => a - b)
      .map((w) => `Week ${w}`);

    return {
      node_id: "rw-compound-opportunity",
      card_seed: cardSeed,
      prompt: `Linear adds steady steps (${linearRule}) while Snowball compounds (${snowballRule}). In which week does the Snowball Track FIRST pass the Linear Track?`,
      widget: {
        kind: "real_world_card",
        variant: "growth_race",
        title: "Growth Race",
        tracks: [
          {
            label: `Linear Track (${linearRule})`,
            values: linearValues.slice(0, shownCount),
          },
          {
            label: `Snowball Track (${snowballRule})`,
            values: snowballValues.slice(0, shownCount),
          },
        ],
        choices,
        prompt: "Keep applying both rules week by week until Snowball beats Linear.",
      },
      answer: { kind: "choice", value: correct },
      vocab_hints: ["linear", "compound", "double", "snowball", "overtake"],
      static_hints: {
        logic_contradiction: `Continue past Week ${shownCount}: Linear is ${linearValues[shownCount - 1]} (${linearRule}) and Snowball is ${snowballValues[shownCount - 1]} (${snowballRule}).`,
        default: "Apply both rules forward one week at a time until Snowball exceeds Linear.",
      },
      walkthrough_steps: [
        `At Week ${crossWeek - 1}, Linear (${linearValues[crossWeek - 2]}) is still ahead of Snowball (${snowballValues[crossWeek - 2]}).`,
        `Step to Week ${crossWeek}: Linear = ${linearValues[crossWeek - 1]}, Snowball = ${snowballValues[crossWeek - 1]}.`,
        `Snowball first overtakes Linear in ${correct}.`,
      ],
    };
  }

  // "Who finishes ahead at Week N?" — mix early stops where Linear wins (~35%) and late finishes where Snowball wins
  const linearWinsShort = rng() < 0.35 && crossWeek >= 4;
  const targetWeek = linearWinsShort ? crossWeek - 1 : Math.min(snowballValues.length, crossWeek + 1);
  const shownCount = Math.max(2, Math.min(crossWeek - 1, targetWeek - 1));

  const linFinal = linearValues[targetWeek - 1];
  const snowFinal = snowballValues[targetWeek - 1];
  const winner = snowFinal > linFinal ? "Snowball Track" : "Linear Track";
  const choices = ["Linear Track", "Snowball Track"];

  return {
    node_id: "rw-compound-opportunity",
    card_seed: cardSeed,
    prompt: `Linear grows steadily (${linearRule}) and Snowball compounds (${snowballRule}). Which track has the higher total in Week ${targetWeek}?`,
    widget: {
      kind: "real_world_card",
      variant: "growth_race",
      title: "Growth Race",
      tracks: [
        {
          label: `Linear Track (${linearRule})`,
          values: linearValues.slice(0, shownCount),
        },
        {
          label: `Snowball Track (${snowballRule})`,
          values: snowballValues.slice(0, shownCount),
        },
      ],
      choices,
      prompt: `Extend both tracks to Week ${targetWeek} — don't just guess!`,
    },
    answer: { kind: "choice", value: winner },
    vocab_hints: ["linear", "compound", "growth", "snowball", "compare"],
    static_hints: {
      logic_contradiction: `Check Week ${targetWeek} exactly: apply ${linearRule} to Linear and ${snowballRule} to Snowball one week at a time.`,
      default: `Starting from Week ${shownCount}, push Linear (${linearValues[shownCount - 1]}) and Snowball (${snowballValues[shownCount - 1]}) to Week ${targetWeek}.`,
    },
    walkthrough_steps: [
      `Extend Linear (${linearRule}) to Week ${targetWeek}: ${linFinal}.`,
      `Extend Snowball (${snowballRule}) to Week ${targetWeek}: ${snowFinal}.`,
      `${winner} is ahead in Week ${targetWeek} (${Math.max(linFinal, snowFinal)} vs ${Math.min(linFinal, snowFinal)}).`,
    ],
  };
}

interface FeedScenario {
  title: string;
  question: string;
  history: string[];
  correct: string;
  distractors: [string, string];
  why: string;
  tier: 1 | 2 | 3;
}

const FEED_SCENARIOS: FeedScenario[] = [
  {
    title: "Next-Up Video Lab",
    question: "An engagement-maximizing feed wants maximum watch time. Which video will it push next?",
    history: [
      "Rewatched a loud prank clip twice",
      "Skipped a calm science build after 1 second",
      "Replayed a cliffhanger fail moment 3 times",
    ],
    correct: "SHOCKING PRANK GONE WILD (Part 2)!",
    distractors: [
      "Calm 10-minute origami tutorial",
      "Quiet library book recommendation",
    ],
    why: "Rewatching loud prank clips tells the algorithm high-energy cliffhangers keep you glued longest.",
    tier: 1,
  },
  {
    title: "Gamer Clip Feed",
    question: "The app only optimizes for keeping you scrolling. Which clip shows up next?",
    history: [
      "Watched an intense boss-rage clip to the end",
      "Closed a cozy farming guide after 2 seconds",
      "Commented on a heated tier-list argument",
    ],
    correct: "MOST UNFAIR BOSS EVER (You Won't Believe #1!)",
    distractors: [
      "Relaxing garden layout ideas",
      "How to take healthy screen breaks",
    ],
    why: "Watching rage clips and commenting on arguments signals strong engagement, so the feed serves more outrage.",
    tier: 1,
  },
  {
    title: "Short-Clip Simulator",
    question: "Which Next-Up item matches what the recommendation engine predicts will hold attention longest?",
    history: [
      "Finished 3 fast skateboard crash reels",
      "Skipped a slow documentary intro immediately",
      "Saved a 'wait until the end!' trick shot",
    ],
    correct: "100mph Trick Shot — Wait For The Twist!",
    distractors: [
      "History of bridge blueprints",
      "Gentle stretching routine for wrists",
    ],
    why: "Completing fast stunt reels and cliffhangers teaches the feed to serve more suspense hooks.",
    tier: 1,
  },
  {
    title: "Dark Pattern Detector",
    question: "Which app feature is a dark pattern designed to keep players hooked instead of respecting their choice?",
    history: [
      "Opened the game for a quick 5-minute round",
      "Tried to close the app before dinner",
      "Got flagged for losing a '7-day login streak'",
    ],
    correct: "Red countdown: 'Lose your 7-day streak in 2 min!'",
    distractors: [
      "Clear button labeled 'Save & Quit'",
      "Honest timer showing 20 min played",
    ],
    why: "Urgent streak-loss countdowns use fear of missing out (FOMO) to pull players back in.",
    tier: 2,
  },
  {
    title: "Scroll Trap Check",
    question: "Which design choice traps a viewer in endless watching?",
    history: [
      "Meant to watch just 1 tutorial video",
      "Video ended and another started instantly",
      "Lost track of time for 45 minutes",
    ],
    correct: "Autoplay starts the next clip with no pause",
    distractors: [
      "Stop button after each video finishes",
      "Simple playlist showing total length",
    ],
    why: "Removing natural stopping points with instant autoplay overrides your intention to pause.",
    tier: 2,
  },
  {
    title: "Outrage Loop Lab",
    question: "The feed saw you argue in comments. What will a watch-time algorithm test next?",
    history: [
      "Replied twice to a spicy hot-take post",
      "Scrolled straight past two balanced summaries",
      "Spent 4 minutes reading angry replies",
    ],
    correct: "An even spicier hot-take on the same debate",
    distractors: [
      "A calm summary showing both sides",
      "A reminder to take a break",
    ],
    why: "The algorithm mistakes angry replies for happiness because both create high time-on-screen.",
    tier: 3,
  },
  {
    title: "Loot Timer Audit",
    question: "Which mechanic uses unpredictable rewards to make stopping feel hardest?",
    history: [
      "Finished the daily puzzle with 100%",
      "Clicked 'One More Spin' four times in a row",
      "Almost won a rare badge twice",
    ],
    correct: "Mystery chest with flashing 'almost won!' wheel",
    distractors: [
      "Fixed badge earned after finishing level 5",
      "Plain settings menu to mute alerts",
    ],
    why: "Variable mystery rewards and 'near-miss' flashes hijack curiosity to keep you tapping.",
    tier: 3,
  },
];

export function generateFeedSimulator(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const matching = FEED_SCENARIOS.filter((s) => (tier === 1 ? s.tier === 1 : s.tier <= tier));
  const pool = matching.length > 0 ? matching : FEED_SCENARIOS;
  const scenario = pool[randInt(rng, 0, pool.length - 1)];
  const choices = shuffleInPlace(rng, [scenario.correct, ...scenario.distractors]);

  return {
    node_id: "ai-feed-sim",
    card_seed: cardSeed,
    prompt: scenario.question,
    widget: {
      kind: "real_world_card",
      variant: "feed_sim",
      title: scenario.title,
      feed_history: scenario.history,
      choices,
      prompt: "Follow the signal the app actually rewards (attention & clicks), not what's calmest.",
    },
    answer: { kind: "choice", value: scenario.correct },
    vocab_hints: ["algorithm", "engagement", "watch time", "autoplay", "dark pattern"],
    static_hints: {
      logic_contradiction: "Ignore what is healthiest or calmest — pick what matches the strong rewatch/click signals above.",
      default: "Look at which action kept the user on screen longest, then pick the choice that exploits that pattern.",
    },
    walkthrough_steps: [
      `Read the signals: "${scenario.history[0]}" and "${scenario.history[1]}".`,
      scenario.why,
      `Best match: "${scenario.correct}".`,
    ],
  };
}

export const REAL_WORLD_GENERATORS: Record<
  string,
  (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput
> = {
  "math-money-time": generateMoneyTime,
  "math-charts-estimation": generateChartsEstimation,
  "rw-unit-price-traps": generateUnitPriceTraps,
  "math-chart-detective": generateSneakyChart,
  "rw-compound-opportunity": generateCompoundOpportunity,
  "ai-feed-sim": generateFeedSimulator,
};
