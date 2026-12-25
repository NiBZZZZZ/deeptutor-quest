import type { GeneratorOutput } from "@/lib/types";
import type { TrackAGeneratorFn } from "../pack-types";
import { createRng, randInt } from "./prng";

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = randInt(rng, 0, i);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function generateQuadraticsSystems(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const r1 = tier === 1 ? randInt(rng, 1, 3) : randInt(rng, -5, 4);
  const r2 = r1 + randInt(rng, 1, 5);
  const sum = r1 + r2;
  const prod = r1 * r2;
  const bTerm = sum === 0 ? "" : sum > 0 ? ` − ${sum}x` : ` + ${Math.abs(sum)}x`;
  const cTerm = prod === 0 ? "" : prod > 0 ? ` + ${prod}` : ` − ${Math.abs(prod)}`;
  const targetMode = tier === 1 ? "larger" : (["larger", "smaller", "sum"] as const)[randInt(rng, 0, 2)];
  const answerVal =
    targetMode === "larger"
      ? Math.max(r1, r2)
      : targetMode === "smaller"
        ? Math.min(r1, r2)
        : sum;
  const targetLabel =
    targetMode === "larger"
      ? "the larger x-intercept (root)"
      : targetMode === "smaller"
        ? "the smaller x-intercept (root)"
        : "the sum of the two x-intercepts (roots)";
  const fmtFactor = (r: number) => (r >= 0 ? `(x − ${r})` : `(x + ${Math.abs(r)})`);
  const minX = Math.min(r1, r2) - 2;
  const maxX = Math.max(r1, r2) + 2;
  const vertexY = -Math.pow((r2 - r1) / 2, 2);

  return {
    node_id: "math-quadratics-systems",
    card_seed: cardSeed,
    prompt: `Find ${targetLabel} of the quadratic y = x²${bTerm}${cTerm}.`,
    widget: {
      kind: "coordinate_plotter",
      mode: "read_graph",
      x_range: [minX, maxX],
      y_range: [Math.min(-6, Math.floor(vertexY) - 2), Math.max(8, Math.abs(prod) + 2)],
      grid_step: 1,
      static_points: [
        { x: r1, y: 0, label: `(${r1}, 0)` },
        { x: r2, y: 0, label: `(${r2}, 0)` },
      ],
      static_curves: [
        { expr: `x^2${bTerm.replace(/[−–—]/g, "-")}${cTerm.replace(/[−–—]/g, "-")}`, label: "Parabola" },
      ],
      prompt: `Factor into (x − a)(x − b) = 0 or read the crossings on the x-axis.`,
    },
    answer: {
      kind: "number",
      value: String(answerVal),
    },
    vocab_hints: ["quadratic", "root", "x-intercept", "factor"],
    static_hints: {
      unfactored_form: `Find two numbers p and q that multiply to ${prod} and add to ${-sum} (the coefficient of x).`,
      missing_solution: `There are two roots (${r1} and ${r2}). Check which value the question asks for.`,
      default: `Set y = 0 and factor x²${bTerm}${cTerm} = 0 into two binomials.`,
    },
    walkthrough_steps: [
      `Find two numbers p and q that multiply to c = ${prod} and add to b = ${-sum}: ${-r1} and ${-r2}.`,
      `Write in factored form: ${fmtFactor(r1)}${fmtFactor(r2)} = 0. Set each factor to 0 → x = ${r1} or x = ${r2}.`,
      `The ${targetMode === "sum" ? "sum of the roots" : `${targetMode} root`} is ${answerVal}.`,
    ],
  };
}

export function generateBayesBaseRate(
  cardSeed: string,
  _tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const scenarios = [
    { tp: 18, fp: 82, fn: 2, tn: 898, n: 1000, context: "screening test" },
    { tp: 9, fp: 81, fn: 1, tn: 909, n: 1000, context: "rapid clinic test" },
    { tp: 24, fp: 56, fn: 1, tn: 919, n: 1000, context: "fraud alert" },
    { tp: 15, fp: 45, fn: 5, tn: 935, n: 1000, context: "quality sensor" },
    { tp: 12, fp: 48, fn: 3, tn: 937, n: 1000, context: "spam filter" },
    { tp: 30, fp: 70, fn: 5, tn: 895, n: 1000, context: "storm warning" },
    { tp: 20, fp: 80, fn: 4, tn: 896, n: 1000, context: "allergy screen" },
    { tp: 14, fp: 56, fn: 6, tn: 924, n: 1000, context: "defect detector" },
  ];
  const s = scenarios[randInt(rng, 0, scenarios.length - 1)];
  const totalPos = s.tp + s.fp;
  const pct = Math.round((s.tp / totalPos) * 100);

  return {
    node_id: "math-bayes-base-rate",
    card_seed: cardSeed,
    prompt: `A ${s.context} flags ${totalPos} cases as positive out of ${s.n.toLocaleString()}. Using the 2×2 frequency grid, what percent of positive results are TRUE positives?`,
    widget: {
      kind: "data_distribution_lab",
      mode: "bayes_grid",
      title: `2×2 ${s.context} Matrix (n = ${s.n.toLocaleString()})`,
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
      percent_decimal_shift: `Answer as a percent (e.g., ${pct} for ${pct}%).`,
      arithmetic_slip: `The denominator is ALL positive tests (${s.tp} + ${s.fp} = ${totalPos}), not ${s.n.toLocaleString()}.`,
      default: `True positives = ${s.tp}. Total flagged positive = ${s.tp} + ${s.fp} = ${totalPos}.`,
    },
    walkthrough_steps: [
      `Focus only on the "Test Positive" row: ${s.tp} + ${s.fp} = ${totalPos} cases.`,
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
    { values: [12, 14, 15, 16, 18, 95], median: 15.5, skew: "Median (less pulled by the outlier 95)", title: "Daily Commute Minutes" },
    { values: [20, 22, 23, 25, 26, 110], median: 24, skew: "Median (less pulled by the outlier 110)", title: "Store Checkout Wait (sec)" },
    { values: [8, 9, 10, 11, 12, 80], median: 10.5, skew: "Median (less pulled by the outlier 80)", title: "Reading Minutes per Night" },
    { values: [30, 32, 34, 35, 36, 150], median: 34.5, skew: "Median (less pulled by the outlier 150)", title: "House Plant Heights (cm)" },
    { values: [4, 5, 5, 6, 7, 45], median: 5.5, skew: "Median (less pulled by the outlier 45)", title: "Books Checked Out" },
    { values: [50, 52, 54, 55, 58, 220], median: 54.5, skew: "Median (less pulled by the outlier 220)", title: "Ticket Prices ($)" },
  ];
  const p = presets[randInt(rng, 0, presets.length - 1)];
  const choices = shuffle(
    [
      p.skew,
      "Mean (it ignores extreme outliers)",
      "Range (it shows the typical center)",
    ],
    rng,
  );

  return {
    node_id: "math-stats-inference",
    card_seed: cardSeed,
    prompt: `This dataset (${p.title}) has one extreme outlier. Which measure of center best describes a typical value?`,
    widget: {
      kind: "data_distribution_lab",
      mode: "box_histogram",
      title: p.title,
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
  const allChoices = [
    "O(1) — constant time",
    "O(log n) — logarithmic",
    "O(n) — linear time",
    "O(n²) — quadratic",
  ];
  const cases = [
    {
      lines: [
        "def get_first(arr):",
        "    return arr[0] if arr else None",
      ],
      ans: "O(1) — constant time",
      why: "Indexing the first element takes the same number of steps no matter how large n is.",
    },
    {
      lines: [
        "def search(arr, target):",
        "    for item in arr:",
        "        if item == target: return True",
        "    return False",
      ],
      ans: "O(n) — linear time",
      why: "It checks each element one by one, so work grows linearly with array length n.",
    },
    {
      lines: [
        "def sum_all(nums):",
        "    total = 0",
        "    for x in nums: total += x",
        "    return total",
      ],
      ans: "O(n) — linear time",
      why: "A single pass over all n items does O(n) additions.",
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
      why: "Two nested loops each scan up to n items, doing n × n comparisons.",
    },
    {
      lines: [
        "def print_grid(items):",
        "    for i in range(len(items)):",
        "        for j in range(len(items)):",
        "            print(items[i], items[j])",
      ],
      ans: "O(n²) — quadratic",
      why: "Every element is paired with every other element, giving n² steps.",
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
      why: "Cutting the remaining search range in half each step gives O(log n) time.",
    },
    {
      lines: [
        "def count_halvings(n):",
        "    steps = 0",
        "    while n > 1:",
        "        n = n // 2",
        "        steps += 1",
        "    return steps",
      ],
      ans: "O(log n) — logarithmic",
      why: "Dividing n by 2 on every iteration finishes in log₂(n) steps.",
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
      choices: shuffle(allChoices, rng),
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
