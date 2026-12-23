import type { GeneratorOutput } from "@/lib/types";
import { createRng, randInt } from "./prng";

interface FermiStepSpec {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  anchor: number;
  default_value: number;
  anchor_hint: string;
}

interface FermiScenario {
  id: string;
  tier: 1 | 2 | 3;
  scenario: string;
  unit: string;
  prompt: string;
  steps: [FermiStepSpec, FermiStepSpec, FermiStepSpec];
}

const FERMI_SCENARIOS: readonly FermiScenario[] = [
  // Tier 1
  {
    id: "pizza-slices",
    tier: 1,
    scenario: "How many pizza slices does a small elementary school eat on Friday pizza day?",
    unit: "slices",
    prompt: "Estimate each factor, then multiply to find total slices.",
    steps: [
      { id: "classes", label: "Classes eating pizza", unit: "classes", min: 4, max: 30, step: 1, anchor: 12, default_value: 8, anchor_hint: "About 2 classes per grade (K–5)." },
      { id: "students", label: "Students per class", unit: "students", min: 10, max: 35, step: 1, anchor: 22, default_value: 15, anchor_hint: "A typical classroom has ~20–25 kids." },
      { id: "slices", label: "Slices per student", unit: "slices", min: 1, max: 5, step: 1, anchor: 2, default_value: 1, anchor_hint: "Most kids eat about 2 slices." },
    ],
  },
  {
    id: "cereal-bowls",
    tier: 1,
    scenario: "How many bowls of cereal does one class eat in a school month (4 weeks)?",
    unit: "bowls",
    prompt: "Break it into students, days per week, and weeks.",
    steps: [
      { id: "students", label: "Students in class", unit: "students", min: 10, max: 35, step: 1, anchor: 20, default_value: 14, anchor_hint: "A typical class is around 20 kids." },
      { id: "days", label: "Cereal mornings/week", unit: "days", min: 1, max: 7, step: 1, anchor: 3, default_value: 5, anchor_hint: "Many kids eat cereal ~3 days a week." },
      { id: "weeks", label: "Weeks in a month", unit: "weeks", min: 2, max: 6, step: 1, anchor: 4, default_value: 2, anchor_hint: "One month is about 4 weeks." },
    ],
  },
  {
    id: "pencil-boxes",
    tier: 1,
    scenario: "How many pencils are inside all the desks of one grade level?",
    unit: "pencils",
    prompt: "Multiply classes × desks per class × pencils per desk.",
    steps: [
      { id: "classes", label: "Classes in one grade", unit: "classes", min: 2, max: 10, step: 1, anchor: 4, default_value: 2, anchor_hint: "Most grades have 3–5 classes." },
      { id: "desks", label: "Desks per class", unit: "desks", min: 10, max: 35, step: 1, anchor: 24, default_value: 16, anchor_hint: "Around 20–25 desks in a room." },
      { id: "pencils", label: "Pencils per desk", unit: "pencils", min: 1, max: 10, step: 1, anchor: 4, default_value: 2, anchor_hint: "A small handful of ~4 pencils." },
    ],
  },
  {
    id: "water-bottles",
    tier: 1,
    scenario: "How many water bottles does a soccer team drink in one month of practices?",
    unit: "bottles",
    prompt: "Estimate players, practices per month, and bottles per practice.",
    steps: [
      { id: "players", label: "Players on team", unit: "players", min: 6, max: 25, step: 1, anchor: 14, default_value: 9, anchor_hint: "A youth team has ~12–16 players." },
      { id: "practices", label: "Practices in a month", unit: "practices", min: 2, max: 16, step: 1, anchor: 8, default_value: 5, anchor_hint: "Twice a week is ~8 per month." },
      { id: "bottles", label: "Bottles per player", unit: "bottles", min: 1, max: 4, step: 1, anchor: 2, default_value: 1, anchor_hint: "Usually 1–2 bottles per practice." },
    ],
  },
  // Tier 2
  {
    id: "soccer-heartbeats",
    tier: 2,
    scenario: "How many times does a soccer player's heart beat during a full 60-minute game?",
    unit: "beats",
    prompt: "Use minutes played, beats per minute while running, and game count.",
    steps: [
      { id: "games", label: "Games played", unit: "games", min: 1, max: 4, step: 1, anchor: 1, default_value: 2, anchor_hint: "Focus on 1 full game." },
      { id: "mins", label: "Minutes on the field", unit: "mins", min: 20, max: 90, step: 5, anchor: 60, default_value: 40, anchor_hint: "A youth match is about 60 minutes." },
      { id: "bpm", label: "Heartbeats per minute", unit: "bpm", min: 60, max: 180, step: 10, anchor: 140, default_value: 100, anchor_hint: "Running heart rate is ~130–150 bpm." },
    ],
  },
  {
    id: "library-books",
    tier: 2,
    scenario: "How many books fit on a row of school library bookcases?",
    unit: "books",
    prompt: "Multiply bookcases × shelves per case × books per shelf.",
    steps: [
      { id: "cases", label: "Bookcases in the row", unit: "cases", min: 2, max: 15, step: 1, anchor: 6, default_value: 3, anchor_hint: "A long wall fits ~6 bookcases." },
      { id: "shelves", label: "Shelves per bookcase", unit: "shelves", min: 2, max: 8, step: 1, anchor: 5, default_value: 3, anchor_hint: "Typical shelves are 5 rows tall." },
      { id: "books", label: "Books per shelf", unit: "books", min: 10, max: 60, step: 5, anchor: 30, default_value: 15, anchor_hint: "About 25–35 books fit across." },
    ],
  },
  {
    id: "steps-to-school",
    tier: 2,
    scenario: "How many steps does a kid take walking to and from school in one month?",
    unit: "steps",
    prompt: "Estimate steps per trip, trips per day, and school days per month.",
    steps: [
      { id: "steps", label: "Steps per one-way walk", unit: "steps", min: 200, max: 2500, step: 100, anchor: 1000, default_value: 600, anchor_hint: "About 1,000 steps for a half-mile walk." },
      { id: "trips", label: "Walks per day", unit: "trips", min: 1, max: 4, step: 1, anchor: 2, default_value: 1, anchor_hint: "To school and back = 2 trips." },
      { id: "days", label: "School days/month", unit: "days", min: 10, max: 25, step: 1, anchor: 20, default_value: 14, anchor_hint: "Roughly 4 weeks × 5 days = 20." },
    ],
  },
  {
    id: "reading-pages-year",
    tier: 2,
    scenario: "How many pages does a kid who reads before bed finish in a whole year?",
    unit: "pages",
    prompt: "Estimate pages per night, nights per week, and weeks per year.",
    steps: [
      { id: "pages", label: "Pages per night", unit: "pages", min: 5, max: 50, step: 5, anchor: 20, default_value: 10, anchor_hint: "About 15–20 minutes of reading." },
      { id: "nights", label: "Reading nights/week", unit: "nights", min: 1, max: 7, step: 1, anchor: 5, default_value: 3, anchor_hint: "Most weeknights (~5 nights)." },
      { id: "weeks", label: "Weeks in a year", unit: "weeks", min: 30, max: 52, step: 1, anchor: 50, default_value: 40, anchor_hint: "A year has 52 weeks (~50 counting breaks)." },
    ],
  },
  // Tier 3
  {
    id: "tree-leaves",
    tier: 3,
    scenario: "How many leaves are on all the big trees lining one neighborhood block?",
    unit: "leaves",
    prompt: "Multiply trees × main branches × leaves per branch.",
    steps: [
      { id: "trees", label: "Trees on the block", unit: "trees", min: 2, max: 20, step: 1, anchor: 10, default_value: 6, anchor_hint: "About 5 trees on each side." },
      { id: "branches", label: "Big branches per tree", unit: "branches", min: 5, max: 40, step: 5, anchor: 20, default_value: 10, anchor_hint: "Around 15–25 main branches." },
      { id: "leaves", label: "Leaves per branch", unit: "leaves", min: 100, max: 1000, step: 100, anchor: 500, default_value: 200, anchor_hint: "Hundreds of leaves cluster on each." },
    ],
  },
  {
    id: "piano-keys",
    tier: 3,
    scenario: "How many piano key presses happen in a year of daily practice?",
    unit: "presses",
    prompt: "Estimate presses per minute, minutes per day, and days per year.",
    steps: [
      { id: "ppm", label: "Key presses/minute", unit: "presses", min: 20, max: 200, step: 10, anchor: 80, default_value: 50, anchor_hint: "Steady playing is ~60–100 notes/min." },
      { id: "mins", label: "Minutes per day", unit: "mins", min: 5, max: 60, step: 5, anchor: 20, default_value: 10, anchor_hint: "A common practice session is 20 min." },
      { id: "days", label: "Practice days/year", unit: "days", min: 100, max: 365, step: 15, anchor: 250, default_value: 160, anchor_hint: "About 5 days a week all year." },
    ],
  },
  {
    id: "school-blinks",
    tier: 3,
    scenario: "How many times do you blink during a full 5-day school week?",
    unit: "blinks",
    prompt: "Estimate blinks per minute, minutes per school day, and days per week.",
    steps: [
      { id: "bpm", label: "Blinks per minute", unit: "blinks", min: 5, max: 30, step: 1, anchor: 15, default_value: 10, anchor_hint: "People blink ~15 times a minute." },
      { id: "mins", label: "Minutes in a school day", unit: "mins", min: 180, max: 480, step: 30, anchor: 360, default_value: 240, anchor_hint: "6 hours = 360 minutes." },
      { id: "days", label: "School days per week", unit: "days", min: 3, max: 7, step: 1, anchor: 5, default_value: 3, anchor_hint: "Monday through Friday is 5 days." },
    ],
  },
  {
    id: "basketball-dribbles",
    tier: 3,
    scenario: "How many dribbles does a basketball player make in one season of practices?",
    unit: "dribbles",
    prompt: "Estimate dribbles per minute, dribbling minutes per practice, and practices per season.",
    steps: [
      { id: "dpm", label: "Dribbles per minute", unit: "dribbles", min: 20, max: 120, step: 10, anchor: 60, default_value: 40, anchor_hint: "About 1 bounce per second = 60/min." },
      { id: "mins", label: "Minutes dribbling", unit: "mins", min: 10, max: 60, step: 5, anchor: 25, default_value: 15, anchor_hint: "Roughly 20–30 minutes of ball-handling." },
      { id: "practices", label: "Practices in season", unit: "practices", min: 6, max: 36, step: 2, anchor: 20, default_value: 12, anchor_hint: "Twice a week for 10 weeks = 20." },
    ],
  },
];

export function generateFermiEstimation(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const pool = FERMI_SCENARIOS.filter((s) => s.tier === tier);
  const scenario = pool[randInt(rng, 0, pool.length - 1)] ?? FERMI_SCENARIOS[0];

  const [a, b, c] = scenario.steps;
  const anchor = a.anchor * b.anchor * c.anchor;
  const minAcceptable = Math.max(1, Math.round(anchor * 0.4));
  const maxAcceptable = Math.round(anchor * 2.5);

  return {
    node_id: "math-fermi-estimation",
    card_seed: cardSeed,
    prompt: scenario.scenario,
    widget: {
      kind: "fermi_builder",
      scenario: scenario.scenario,
      unit: scenario.unit,
      steps: scenario.steps.map(({ id, label, unit, min, max, step, default_value, anchor_hint }) => ({
        id,
        label,
        unit,
        min,
        max,
        step,
        default_value,
        anchor_hint,
      })),
      prompt: scenario.prompt,
    },
    answer: {
      kind: "number",
      value: String(anchor),
      min_acceptable: minAcceptable,
      max_acceptable: maxAcceptable,
      unit: scenario.unit,
    },
    vocab_hints: ["estimate", "factor", "multiply", "order of magnitude"],
    static_hints: {
      estimation_off_scale: `Check if each slider is realistic! ${a.label} is usually near ${a.anchor}.`,
      default: `Break the big question into 3 easy estimates: ${a.label} × ${b.label} × ${c.label}.`,
    },
    walkthrough_steps: [
      `${a.label}: about ${a.anchor.toLocaleString()} ${a.unit} (${a.anchor_hint})`,
      `${b.label}: about ${b.anchor.toLocaleString()} ${b.unit} (${b.anchor_hint})`,
      `${c.label}: about ${c.anchor.toLocaleString()} ${c.unit} (${c.anchor_hint})`,
      `Multiply all three: ${a.anchor.toLocaleString()} × ${b.anchor.toLocaleString()} × ${c.anchor.toLocaleString()} = ${anchor.toLocaleString()} ${scenario.unit}.`,
      `Any Fermi estimate between ${minAcceptable.toLocaleString()} and ${maxAcceptable.toLocaleString()} ${scenario.unit} is right in the ballpark!`,
    ],
  };
}

export const FERMI_GENERATORS: Record<string, (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput> = {
  "math-fermi-estimation": generateFermiEstimation,
};
