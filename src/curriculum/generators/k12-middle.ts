import type { GeneratorOutput } from "@/lib/types";
import type { TrackAGeneratorFn } from "../pack-types";
import { createRng, randInt } from "./prng";

export function generateRatiosProportions(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const unitPrice = randInt(rng, 2, 6) + (tier === 3 ? 0.5 : 0);
  const baseQty = randInt(rng, 3, 6);
  const targetQty = baseQty + randInt(rng, 2, 5);
  const baseCost = Math.round(unitPrice * baseQty * 100) / 100;
  const targetCost = Math.round(unitPrice * targetQty * 100) / 100;

  return {
    node_id: "math-ratios-proportions",
    card_seed: cardSeed,
    prompt: `${baseQty} identical notebooks cost $${baseCost.toFixed(2)}. At the same unit rate, how much do ${targetQty} notebooks cost?`,
    widget: {
      kind: "real_world_card",
      variant: "money",
      title: "Unit Rate & Proportional Scaling",
      items: [
        { label: "Known Bundle", value: `${baseQty} notebooks = $${baseCost.toFixed(2)}` },
        { label: "Target Bundle", value: `${targetQty} notebooks = ?` },
      ],
      prompt: `Find the price of 1 notebook first, then multiply by ${targetQty}.`,
    },
    answer: {
      kind: "number",
      value: String(targetCost),
      tolerance: 0.01,
      unit: "$",
    },
    vocab_hints: ["unit rate", "ratio", "proportion", "scale factor"],
    static_hints: {
      unit_price_trap: `Divide $${baseCost.toFixed(2)} by ${baseQty} to get the price of 1 notebook first.`,
      arithmetic_slip: `Once you have the unit price, multiply it by ${targetQty} (not ${baseQty}).`,
      default: `Step 1: $${baseCost.toFixed(2)} ÷ ${baseQty}. Step 2: multiply by ${targetQty}.`,
    },
    walkthrough_steps: [
      `Find the unit rate: $${baseCost.toFixed(2)} ÷ ${baseQty} = $${unitPrice.toFixed(2)} per notebook.`,
      `Scale up to ${targetQty} notebooks: $${unitPrice.toFixed(2)} × ${targetQty} = $${targetCost.toFixed(2)}.`,
    ],
  };
}

export function generateLinearEquations(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const x = tier === 1 ? randInt(rng, 2, 9) : randInt(rng, -7, 9) || 3;
  const c = randInt(rng, 1, 3);
  const a = c + randInt(rng, 1, 3);
  const b = randInt(rng, -8, 10);
  const d = (a - c) * x + b;

  const fmtTerm = (coeff: number, constant: number) => {
    const cPart = coeff === 1 ? "x" : `${coeff}x`;
    if (constant === 0) return cPart;
    return constant > 0 ? `${cPart} + ${constant}` : `${cPart} - ${Math.abs(constant)}`;
  };

  return {
    node_id: "math-linear-equations",
    card_seed: cardSeed,
    prompt: `Solve for x: ${fmtTerm(a, b)} = ${fmtTerm(c, d)}`,
    widget: {
      kind: "balance_scale",
      left: [fmtTerm(a, b)],
      right: [fmtTerm(c, d)],
      unknown_label: "x",
    },
    answer: {
      kind: "number",
      value: String(x),
      sign_distractor: -x,
    },
    vocab_hints: ["balance", "inverse operation", "isolate x", "integer"],
    static_hints: {
      sign_error: `When moving a term across the equals sign, flip its sign (+ becomes −, − becomes +).`,
      algebra_equivalence: `Subtract ${c}x from both sides first so x is only on the left.`,
      default: `Collect x-terms on the left (${a - c}x) and constants on the right (${d - b}).`,
    },
    walkthrough_steps: [
      `Subtract ${c}x from both sides: ${a - c}x ${b >= 0 ? "+" : "-"} ${Math.abs(b)} = ${d}.`,
      `Subtract ${b} from both sides: ${a - c}x = ${d - b}.`,
      `Divide both sides by ${a - c}: x = ${x}.`,
    ],
  };
}

export function generateLinearFunctionsSlope(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const m = tier === 1 ? randInt(rng, 1, 4) : (rng() < 0.5 ? -1 : 1) * randInt(rng, 1, 4);
  const b = randInt(rng, -4, 4);
  const askSlope = tier === 1 ? true : rng() < 0.6;
  const x1 = 0;
  const y1 = b;
  const x2 = 2;
  const y2 = 2 * m + b;
  const expr = `${m === 1 ? "" : m === -1 ? "-" : m}x${b === 0 ? "" : b > 0 ? ` + ${b}` : ` - ${Math.abs(b)}`}`;

  return {
    node_id: "math-linear-functions-slope",
    card_seed: cardSeed,
    prompt: askSlope
      ? `A line passes through (${x1}, ${y1}) and (${x2}, ${y2}). What is its slope m?`
      : `A line is plotted through (${x1}, ${y1}) and (${x2}, ${y2}). What is its y-intercept b?`,
    widget: {
      kind: "coordinate_plotter",
      mode: "read_graph",
      x_range: [-5, 5],
      y_range: [-10, 10],
      grid_step: 1,
      static_points: [
        { x: x1, y: y1, label: `(${x1}, ${y1})` },
        { x: x2, y: y2, label: `(${x2}, ${y2})` },
      ],
      static_curves: [{ expr: expr.replace(/[−–—]/g, "-"), label: "Line" }],
      prompt: askSlope ? "Compute rise / run between the two labeled points." : "Read the y-value where the line crosses x = 0.",
    },
    answer: {
      kind: "number",
      value: String(askSlope ? m : b),
      sign_distractor: askSlope ? -m : -b,
    },
    vocab_hints: ["slope", "rise over run", "y-intercept", "linear function"],
    static_hints: {
      sign_error: `Check whether the line goes up (+) or down (−) as you move from left to right.`,
      coordinate_swapped: `Slope is (y₂ − y₁) / (x₂ − x₁), not x divided by y.`,
      default: askSlope
        ? `Rise = ${y2} − (${y1}) = ${y2 - y1}, Run = ${x2} − ${x1} = ${x2 - x1}.`
        : `Look directly at the point where x = 0.`,
    },
    walkthrough_steps: [
      `Use the two points (${x1}, ${y1}) and (${x2}, ${y2}).`,
      askSlope
        ? `Slope m = (${y2} − (${y1})) / (${x2} − ${x1}) = ${y2 - y1} / ${x2 - x1} = ${m}.`
        : `At x = 0, the line crosses the y-axis at y = ${b}, so the y-intercept is ${b}.`,
    ],
  };
}

export function generatePseudocodeState(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const start = randInt(rng, 1, 5);
  const step = randInt(rng, 2, 4);
  const n = tier === 1 ? 3 : randInt(rng, 3, 5);
  const threshold = start + step * 2;
  let total = start;
  for (let i = 1; i <= n; i += 1) {
    total += step;
    if (tier >= 2 && total > threshold) {
      total -= 1;
    }
  }

  const lines =
    tier === 1
      ? [
          `total = ${start}`,
          `for i = 1 to ${n}:`,
          `    total = total + ${step}`,
          `print(total)`,
        ]
      : [
          `total = ${start}`,
          `for i = 1 to ${n}:`,
          `    total = total + ${step}`,
          `    if total > ${threshold}:`,
          `        total = total - 1`,
          `print(total)`,
        ];

  return {
    node_id: "cs-pseudocode-state",
    card_seed: cardSeed,
    prompt: `Trace the pseudocode line by line. What value is printed at the end?`,
    widget: {
      kind: "code_trace_debugger",
      mode: "predict_output",
      language_label: "Pseudocode",
      lines,
      watched_vars: ["i", "total"],
      prompt: `Track total after each loop iteration.`,
    },
    answer: {
      kind: "number",
      value: String(total),
    },
    vocab_hints: ["loop", "variable", "state trace", "condition"],
    static_hints: {
      arithmetic_slip: `Start with total = ${start} and update it carefully for each i from 1 to ${n}.`,
      ignored_constraint:
        tier >= 2
          ? `Don't forget the if-check: whenever total > ${threshold}, subtract 1.`
          : `The loop runs ${n} times inclusive (1 through ${n}).`,
      default: `Write down the value of total after every single iteration of the loop.`,
    },
    walkthrough_steps: [
      `Initialize total = ${start}.`,
      `Run the loop for i = 1..${n}, adding ${step} each time${tier >= 2 ? ` (and subtracting 1 whenever total > ${threshold})` : ""}.`,
      `After the final iteration, print(total) outputs ${total}.`,
    ],
  };
}

export function generateBudgetInterestTax(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const basePrice = randInt(rng, 2, 12) * 10;
  const taxPct = tier === 1 ? 10 : [5, 8, 10][randInt(rng, 0, 2)];
  const total = Math.round(basePrice * (1 + taxPct / 100) * 100) / 100;

  return {
    node_id: "rw-budget-interest-tax",
    card_seed: cardSeed,
    prompt: `An item has a sticker price of $${basePrice}. With ${taxPct}% sales tax, what is the final checkout total?`,
    widget: {
      kind: "real_world_card",
      variant: "money",
      title: "Sales Tax & Checkout Total",
      items: [
        { label: "Subtotal", value: `$${basePrice.toFixed(2)}` },
        { label: "Sales Tax Rate", value: `${taxPct}%` },
        { label: "Total Due", value: `?` },
      ],
      prompt: `Calculate ${taxPct}% of $${basePrice} and add it to the subtotal.`,
    },
    answer: {
      kind: "number",
      value: String(total),
      tolerance: 0.01,
      unit: "$",
    },
    vocab_hints: ["sales tax", "percent", "subtotal", "net total"],
    static_hints: {
      percent_decimal_shift: `Convert ${taxPct}% to a decimal (${taxPct / 100}) before multiplying by ${basePrice}.`,
      arithmetic_slip: `Remember to add the tax amount back onto $${basePrice}.`,
      default: `Tax = $${basePrice} × ${taxPct / 100} = $${((basePrice * taxPct) / 100).toFixed(2)}. Add that to $${basePrice}.`,
    },
    walkthrough_steps: [
      `Convert ${taxPct}% to decimal form: ${taxPct / 100}.`,
      `Compute sales tax: $${basePrice} × ${taxPct / 100} = $${((basePrice * taxPct) / 100).toFixed(2)}.`,
      `Add tax to subtotal: $${basePrice} + $${((basePrice * taxPct) / 100).toFixed(2)} = $${total.toFixed(2)}.`,
    ],
  };
}

export const MIDDLE_GENERATORS: Record<string, TrackAGeneratorFn> = {
  "math-ratios-proportions": generateRatiosProportions,
  "math-linear-equations": generateLinearEquations,
  "math-linear-functions-slope": generateLinearFunctionsSlope,
  "cs-pseudocode-state": generatePseudocodeState,
  "rw-budget-interest-tax": generateBudgetInterestTax,
};
