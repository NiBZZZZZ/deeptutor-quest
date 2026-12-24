import type { ErrorCode } from "@/lib/types";

export interface TrophyDefinition {
  error_code: ErrorCode;
  title: string;
  emoji: string;
  description: string;
}

export interface TrophyView extends TrophyDefinition {
  clean_solves_since_last: number;
  last_seen_count: number;
  status: "tamed" | "in_training";
}

export const TROPHY_CATALOG: TrophyDefinition[] = [
  {
    error_code: "arithmetic_slip",
    title: "Number Gremlin",
    emoji: "👾",
    description: "Snuck a tiny plus or minus slip into your work.",
  },
  {
    error_code: "place_value",
    title: "Zero Shifter",
    emoji: "🌀",
    description: "Tried to slide ones, tens, or hundreds into the wrong slot.",
  },
  {
    error_code: "sign_error",
    title: "Flip-Flop Imp",
    emoji: "🔀",
    description: "Swapped a plus for a minus when balancing the sides.",
  },
  {
    error_code: "fraction_unreduced",
    title: "Chunky Fraction Blob",
    emoji: "🍕",
    description: "Left a fraction unsimplified instead of lowest terms.",
  },
  {
    error_code: "fraction_equiv",
    title: "Twin Slice Trickster",
    emoji: "⚖️",
    description: "Mixed up which fraction pieces are equal in size.",
  },
  {
    error_code: "remainder_invalid",
    title: "Leftover Goblin",
    emoji: "🧺",
    description: "Left too many leftovers inside the remainder pile.",
  },
  {
    error_code: "logic_contradiction",
    title: "Knot-Brain Beetle",
    emoji: "🪲",
    description: "Placed two clues that bumped straight into each other.",
  },
  {
    error_code: "logic_missing_constraint",
    title: "Sneaky Clue Ghost",
    emoji: "👻",
    description: "Skipped over one of the rules hiding in the list.",
  },
  {
    error_code: "missing_claim",
    title: "Mumble Moth",
    emoji: "🦋",
    description: "Shared details without stating your clear main claim.",
  },
  {
    error_code: "weak_reason",
    title: "Wobbly Bridge Troll",
    emoji: "🧌",
    description: "Connected your claim with a reason that needed more support.",
  },
  {
    error_code: "missing_evidence",
    title: "Blank Scroll Sprite",
    emoji: "📜",
    description: "Made a claim without pointing to a specific clue or detail.",
  },
  {
    error_code: "logic_converse_trap",
    title: "Mirror-Flip Fox",
    emoji: "🪞",
    description: "Tried to read an IF-THEN rule backwards as if it were always true.",
  },
  {
    error_code: "logic_inverse_trap",
    title: "Opposite-Day Ogre",
    emoji: "🙃",
    description: "Flipped both halves of a rule with NOT when it doesn't follow.",
  },
  {
    error_code: "unit_price_trap",
    title: "Sticker-Trick Bandit",
    emoji: "🏷️",
    description: "Fell for a shiny bundle sticker instead of checking price per unit.",
  },
  {
    error_code: "ignored_constraint",
    title: "Limit-Skipper Slime",
    emoji: "🫠",
    description: "Forgot to check the budget, weight, or power limit.",
  },
  {
    error_code: "bottleneck_miss",
    title: "Narrow-Pipe Crab",
    emoji: "🦀",
    description: "Missed the slowest stage choking the whole pipeline.",
  },
  {
    error_code: "sunk_cost_fallacy",
    title: "Sunk-Coin Dragon",
    emoji: "🐉",
    description: "Held onto a weaker choice just because time or coins were already spent.",
  },
  {
    error_code: "critical_path_slip",
    title: "Clock-Tangle Spider",
    emoji: "🕷️",
    description: "Counted parallel tasks end-to-end instead of the longest chain.",
  },
  {
    error_code: "estimation_off_scale",
    title: "Giant-Shrink Ray",
    emoji: "🔭",
    description: "Missed the order of magnitude on a big Fermi estimate.",
  },
  {
    error_code: "spatial_orientation",
    title: "Cube-Twister Imp",
    emoji: "🧊",
    description: "Flipped or rotated a 3D cube face the wrong way.",
  },
  {
    error_code: "confounded_variable",
    title: "Sneaky-Dial Gremlin",
    emoji: "🧪",
    description: "Changed more than one dial during a science test.",
  },
  {
    error_code: "short_term_greed",
    title: "Greedy-Coin Fox",
    emoji: "🦊",
    description: "Chased a quick coin grab and lost long-term trust.",
  },
  {
    error_code: "syntax_malformed",
    title: "Bracket Goblin",
    emoji: "🧩",
    description: "Left a parenthesis or symbol out of place.",
  },
  {
    error_code: "algebra_equivalence",
    title: "Term-Mixer Owl",
    emoji: "🦉",
    description: "Rearranged terms into a non-equivalent expression.",
  },
  {
    error_code: "unsimplified_form",
    title: "Extra-Terms Sloth",
    emoji: "🦥",
    description: "Stopped before combining like terms cleanly.",
  },
  {
    error_code: "unfactored_form",
    title: "Unpacked-Box Badger",
    emoji: "🦡",
    description: "Gave an expanded answer when factored form was needed.",
  },
  {
    error_code: "coordinate_swapped",
    title: "Axis-Flipper Bat",
    emoji: "🦇",
    description: "Mixed up horizontal (x) and vertical (y) order.",
  },
  {
    error_code: "inequality_direction",
    title: "Sign-Flipper Gecko",
    emoji: "🦎",
    description: "Forgot to flip an inequality sign when multiplying/dividing by a negative.",
  },
  {
    error_code: "inequality_boundary",
    title: "Open-Dot Raven",
    emoji: "🐦",
    description: "Mixed up < / > with ≤ / ≥ on the boundary.",
  },
  {
    error_code: "missing_solution",
    title: "Missing-Root Mole",
    emoji: "🐹",
    description: "Found one valid root and missed another.",
  },
  {
    error_code: "extraneous_solution",
    title: "Ghost-Root Moth",
    emoji: "🦋",
    description: "Included an extra solution that breaks the original equation.",
  },
  {
    error_code: "exponent_magnitude",
    title: "Zero-Shifter Hawk",
    emoji: "🦅",
    description: "Shifted a power-of-10 exponent off by one or more places.",
  },
  {
    error_code: "percent_decimal_shift",
    title: "Decimal-Hop Frog",
    emoji: "🐸",
    description: "Shifted between percent and decimal by a factor of 100.",
  },
];

export const TROPHY_BY_CODE = new Map<ErrorCode, TrophyDefinition>(
  TROPHY_CATALOG.map((item) => [item.error_code, item]),
);

/**
 * Given recent turns ordered oldest -> newest (or newest -> oldest; we accept
 * turns in chronological order where the tail is the most recent turn),
 * compute each encountered error_code's clean solve count after its last occurrence.
 * A trick is `"tamed"` once `clean_solves_since_last >= 3`.
 */
export function computeTrophiesFromTurns(
  turns: Array<{ error_code: ErrorCode | string | null; correct: boolean | null }>,
): { tamed: TrophyView[]; in_training: TrophyView[] } {
  const counts = new Map<ErrorCode, number>();
  const lastIndex = new Map<ErrorCode, number>();

  for (let i = 0; i < turns.length; i++) {
    const rawCode = turns[i].error_code;
    if (!rawCode) continue;
    const code = rawCode as ErrorCode;
    if (!TROPHY_BY_CODE.has(code)) continue;
    counts.set(code, (counts.get(code) ?? 0) + 1);
    lastIndex.set(code, i);
  }

  const tamed: TrophyView[] = [];
  const in_training: TrophyView[] = [];

  for (const def of TROPHY_CATALOG) {
    const idx = lastIndex.get(def.error_code);
    if (idx === undefined) continue;

    let cleanSolves = 0;
    for (let j = idx + 1; j < turns.length; j++) {
      if (turns[j].correct === true) {
        cleanSolves += 1;
      }
    }

    const view: TrophyView = {
      ...def,
      clean_solves_since_last: cleanSolves,
      last_seen_count: counts.get(def.error_code) ?? 1,
      status: cleanSolves >= 3 ? "tamed" : "in_training",
    };

    if (view.status === "tamed") {
      tamed.push(view);
    } else {
      in_training.push(view);
    }
  }

  return { tamed, in_training };
}
