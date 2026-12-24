import type { GeneratorOutput } from "@/lib/types";
import type { TrackAGeneratorFn } from "../pack-types";
import { createRng, randInt } from "./prng";

export function generateQuadraticsSystems(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const r1 = randInt(rng, 1, tier === 1 ? 3 : 4);
  const r2 = r1 + randInt(rng, 1, 3);
  const sum = r1 + r2;
  const prod = r1 * r2;
  const larger = Math.max(r1, r2);

  return {
    node_id: "math-quadratics-systems",
    card_seed: cardSeed,
    prompt: `Find the larger x-intercept (root) of the quadratic y = x² − ${sum}x + ${prod}.`,
    widget: {
      kind: "coordinate_plotter",
      mode: "read_graph",
      x_range: [-1, r2 + 2],
      y_range: [-6, prod + 2],
      grid_step: 1,
      static_points: [
        { x: r1, y: 0, label: `(${r1}, 0)` },
        { x: r2, y: 0, label: `(${r2}, 0)` },
      ],
      static_curves: [
        { expr: `y = x^2 - ${sum}x + ${prod}`, label: "Parabola" },
      ],
      prompt: `Factor into (x − a)(x − b) = 0 or read the rightmost crossing on the x-axis.`,
    },
    answer: {
      kind: "number",
      value: String(larger),
    },
    vocab_hints: ["quadratic", "root", "x-intercept", "factor"],
    static_hints: {
      unfactored_form: `Find two numbers that multiply to ${prod} and add to ${sum}.`,
      missing_solution: `There are two roots (${r1} and ${r2}). Enter the larger one.`,
      default: `Factor x² − ${sum}x + ${prod} = (x − ${r1})(x − ${r2}) = 0.`,
    },
    walkthrough_steps: [
      `Look for two numbers with product ${prod} and sum ${sum}: ${r1} and ${r2}.`,
      `Write in factored form: (x − ${r1})(x − ${r2}) = 0, so x = ${r1} or x = ${r2}.`,
      `The larger root is ${larger}.`,
    ],
  };
}

export function generateBayesBaseRate(
  cardSeed: string,
  _tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const scenarios = [
    { tp: 18, fp: 82, fn: 2, tn: 898 }, // 18/100 = 18%
    { tp: 9, fp: 81, fn: 1, tn: 909 }, // 9/90 = 10%
    { tp: 24, fp: 56, fn: 1, tn: 919 }, // 24/80 = 30%
    { tp: 15, fp: 45, fn: 5, tn: 935 }, // 15/60 = 25%
  ];
  const s = scenarios[randInt(rng, 0, scenarios.length - 1)];
  const totalPos = s.tp + s.fp;
  const pct = Math.round((s.tp / totalPos) * 100);

  return {
    node_id: "math-bayes-base-rate",
    card_seed: cardSeed,
    prompt: `A screening test flags ${totalPos} people as positive in a town of 1,000. Using the 2×2 frequency grid, what percent of positive results are TRUE positives?`,
    widget: {
      kind: "data_distribution_lab",
      mode: "bayes_grid",
      title: "2×2 Screening Matrix (n = 1,000)",
      matrix: {
        row_labels: ["Test Positive", "Test Negative"],
        col_labels: ["Condition Present", "Condition Absent"],
        cells: [
          [s.tp, s.fp],
          [s.fn, s.tn],
        ],
      },
      prompt: `Divide True Positives by ALL Test Positives (row 1 total).`,
    },
    answer: {
      kind: "number",
      value: String(pct),
      format_hint: "percent",
      percent_mode: "literal",
      tolerance: 0.5,
    },
    vocab_hints: ["base rate", "false positive", "conditional probability", "Bayes"],
    static_hints: {
      percent_decimal_shift: `Answer as a percent (e.g., 18 for 18%).`,
      arithmetic_slip: `The denominator is ALL positive tests (${s.tp} + ${s.fp} = ${totalPos}), not 1,000.`,
      default: `True positives = ${s.tp}. Total flagged positive = ${s.tp} + ${s.fp} = ${totalPos}.`,
    },
    walkthrough_steps: [
      `Focus only on the "Test Positive" row: ${s.tp} + ${s.fp} = ${totalPos} people.`,
      `Of those ${totalPos}, only ${s.tp} truly have the condition.`,
      `Compute ${s.tp} ÷ ${totalPos} = ${(s.tp / totalPos).toFixed(2)} = ${pct}%.`,
    ],
  };
}

export function generateStatsInference(
  cardSeed: string,
  _tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const presets = [
    { values: [12, 14, 15, 16, 18, 95], median: 15.5, skew: "Median (less pulled by the outlier 95)" },
    { values: [20, 22, 23, 25, 26, 110], median: 24, skew: "Median (less pulled by the outlier 110)" },
    { values: [8, 9, 10, 11, 12, 80], median: 10.5, skew: "Median (less pulled by the outlier 80)" },
  ];
  const p = presets[randInt(rng, 0, presets.length - 1)];
  const choices = [
    p.skew,
    "Mean (it ignores extreme outliers)",
    "Range (it shows the typical center)",
  ];

  return {
    node_id: "math-stats-inference",
    card_seed: cardSeed,
    prompt: `This dataset has one extreme outlier. Which measure of center best describes a typical value?`,
    widget: {
      kind: "data_distribution_lab",
      mode: "box_histogram",
      title: "Skewed Sample Distribution",
      values: p.values,
      choices,
      prompt: `Compare how the outlier affects the mean vs. the median.`,
    },
    answer: {
      kind: "choice",
      value: p.skew,
    },
    vocab_hints: ["median", "mean", "outlier", "skew"],
    static_hints: {
      logic_contradiction: `Adding one huge number pulls the average (mean) way up, even though most values are small.`,
      default: `For skewed data with outliers, the median stays centered among the typical values.`,
    },
    walkthrough_steps: [
      `Notice that 5 of the 6 values are tightly clustered, while one extreme outlier sits far to the right.`,
      `The median (${p.median}) resists the outlier, whereas the mean is dragged upward.`,
    ],
  };
}

export function generateComplexityRecursion(
  cardSeed: string,
  _tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const cases = [
    {
      lines: [
        "def search(arr, target):",
        "    for item in arr:",
        "        if item == target: return True",
        "    return False",
      ],
      ans: "O(n) — linear time",
      choices: ["O(1) — constant time", "O(log n) — logarithmic", "O(n) — linear time", "O(n²) — quadratic"],
      why: "It checks each element one by one, so work grows linearly with array length n.",
    },
    {
      lines: [
        "def has_pair(arr):",
        "    for a in arr:",
        "        for b in arr:",
        "            if a + b == 10: return True",
        "    return False",
      ],
      ans: "O(n²) — quadratic",
      choices: ["O(1) — constant time", "O(log n) — logarithmic", "O(n) — linear time", "O(n²) — quadratic"],
      why: "Two nested loops each scan up to n items, doing n × n comparisons.",
    },
    {
      lines: [
        "def binary_search(sorted_arr, target):",
        "    lo, hi = 0, len(sorted_arr) - 1",
        "    while lo <= hi:",
        "        mid = (lo + hi) // 2",
        "        # cut search space in half",
      ],
      ans: "O(log n) — logarithmic",
      choices: ["O(1) — constant time", "O(log n) — logarithmic", "O(n) — linear time", "O(n²) — quadratic"],
      why: "Cutting the remaining search range in half each step gives O(log n) time.",
    },
  ];
  const c = cases[randInt(rng, 0, cases.length - 1)];

  return {
    node_id: "cs-complexity-recursion",
    card_seed: cardSeed,
    prompt: `What is the worst-case Big-O time complexity of this function?`,
    widget: {
      kind: "code_trace_debugger",
      mode: "complexity_match",
      language_label: "Python",
      lines: c.lines,
      choices: c.choices,
      prompt: `Count how the number of steps scales as input size n grows.`,
    },
    answer: {
      kind: "choice",
      value: c.ans,
    },
    vocab_hints: ["Big-O", "time complexity", "linear", "logarithmic", "quadratic"],
    static_hints: {
      default: c.why,
    },
    walkthrough_steps: [
      `Inspect the loop structure in the function.`,
      c.why,
    ],
  };
}

export function generateMacroInvestingRisk(
  cardSeed: string,
  _tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const nominal = randInt(rng, 5, 10);
  const inflation = randInt(rng, 2, 4);
  const real = nominal - inflation;

  return {
    node_id: "rw-macro-investing-risk",
    card_seed: cardSeed,
    prompt: `An investment earns a ${nominal}% nominal annual return, while inflation is ${inflation}%. Approximately what is your REAL return in purchasing power?`,
    widget: {
      kind: "real_world_card",
      variant: "growth_race",
      title: "Nominal vs. Real Return",
      tracks: [
        { label: "Nominal Return", values: [`+${nominal}%`] },
        { label: "Inflation Drag", values: [`−${inflation}%`] },
        { label: "Real Return", values: [`?`] },
      ],
      prompt: `Subtract inflation from the nominal return.`,
    },
    answer: {
      kind: "number",
      value: String(real),
      format_hint: "percent",
      percent_mode: "literal",
      tolerance: 0.2,
    },
    vocab_hints: ["nominal return", "inflation", "real return", "purchasing power"],
    static_hints: {
      sign_error: `Inflation erodes purchasing power, so subtract ${inflation}% from ${nominal}% instead of adding.`,
      default: `Approximate real return = nominal return (${nominal}%) − inflation (${inflation}%).`,
    },
    walkthrough_steps: [
      `Real return ≈ Nominal return − Inflation.`,
      `${nominal}% − ${inflation}% = ${real}% real purchasing-power gain.`,
    ],
  };
}

export const HIGH_GENERATORS: Record<string, TrackAGeneratorFn> = {
  "math-quadratics-systems": generateQuadraticsSystems,
  "math-bayes-base-rate": generateBayesBaseRate,
  "math-stats-inference": generateStatsInference,
  "cs-complexity-recursion": generateComplexityRecursion,
  "rw-macro-investing-risk": generateMacroInvestingRisk,
};
