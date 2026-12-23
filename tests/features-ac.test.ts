import { describe, expect, it } from "vitest";
import { evaluateDeterministic } from "@/eval/deterministic";
import {
  checkKidPuzzleAnswer,
  validateAndBuildKidPuzzle,
} from "@/lib/puzzle-studio";
import {
  doesNodeMatchChapter,
  getCampaignForTheme,
} from "@/session/campaigns";
import { computeTrophiesFromTurns } from "@/session/trophies";

describe("Fermi range deterministic grading", () => {
  it("accepts values within min_acceptable..max_acceptable and rejects far off-scale values", () => {
    const canonical = {
      kind: "number" as const,
      value: "1000",
      min_acceptable: 400,
      max_acceptable: 2500,
      unit: "slices",
    };
    const hints = {
      estimation_off_scale: "Check your scale!",
      default: "Try again.",
    };

    expect(
      evaluateDeterministic({ submitted: "400", canonical, staticHints: hints })
        .correct,
    ).toBe(true);
    expect(
      evaluateDeterministic({ submitted: "2500", canonical, staticHints: hints })
        .correct,
    ).toBe(true);
    const bad = evaluateDeterministic({
      submitted: "50",
      canonical,
      staticHints: hints,
    });
    expect(bad.correct).toBe(false);
    expect(bad.error_code).toBe("estimation_off_scale");
  });
});

describe("Kid-Made Puzzle Studio validators", () => {
  it("builds and verifies balance_scale puzzles", () => {
    const built = validateAndBuildKidPuzzle({
      puzzle_type: "balance_scale",
      title: "Mystery Coin Scale",
      x: 7,
      count: 2,
      bonus: 4,
    });
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.data.canonical_answer).toBe("7");
      expect(
        checkKidPuzzleAnswer("balance_scale", built.data.canonical_answer, "7"),
      ).toBe(true);
      expect(
        checkKidPuzzleAnswer("balance_scale", built.data.canonical_answer, "8"),
      ).toBe(false);
    }
  });

  it("validates robot_maze and rejects wall collisions", () => {
    const good = validateAndBuildKidPuzzle({
      puzzle_type: "robot_maze",
      title: "Corner Sprint",
      start: { row: 2, col: 0, dir: "E" },
      walls: [{ row: 0, col: 0 }],
      commands: ["FORWARD 1", "FORWARD 1", "TURN RIGHT"],
    });
    expect(good.ok).toBe(true);
    if (good.ok) {
      expect(good.data.canonical_answer).toBe("C3");
      expect(
        checkKidPuzzleAnswer("robot_maze", good.data.canonical_answer, "c3"),
      ).toBe(true);
    }

    const hitWall = validateAndBuildKidPuzzle({
      puzzle_type: "robot_maze",
      title: "Boom",
      start: { row: 1, col: 0, dir: "E" },
      walls: [{ row: 1, col: 1 }],
      commands: ["FORWARD 1", "FORWARD 1", "TURN RIGHT"],
    });
    expect(hitWall.ok).toBe(false);
  });

  it("validates sneaky_claim puzzles", () => {
    const built = validateAndBuildKidPuzzle({
      puzzle_type: "sneaky_claim",
      title: "Super Juice Ad",
      claim_text: "Up to 10x faster!",
      options: ["Vague phrase", "Has real study", "Shows exact date"],
      correct_index: 0,
    });
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(
        checkKidPuzzleAnswer("sneaky_claim", built.data.canonical_answer, "0"),
      ).toBe(true);
      expect(
        checkKidPuzzleAnswer("sneaky_claim", built.data.canonical_answer, "2"),
      ).toBe(false);
    }
  });
});

describe("Story campaigns", () => {
  it("matches eligible node IDs per chapter for each theme", () => {
    const campaign = getCampaignForTheme("space_mechs");
    expect(campaign.chapters.length).toBe(5);
    const ch1Node = campaign.chapters[0].eligible_node_ids[0];
    expect(doesNodeMatchChapter(campaign, 1, ch1Node)).toBe(true);
    expect(doesNodeMatchChapter(campaign, 1, "not-a-real-node")).toBe(false);
  });
});

describe("Tricks I Beat trophy computation", () => {
  it("tames an error trick after 3 clean solves following its last miss", () => {
    const res = computeTrophiesFromTurns([
      { error_code: "sign_error", correct: false },
      { error_code: null, correct: true },
      { error_code: null, correct: true },
      { error_code: null, correct: true },
    ]);
    expect(res.tamed.some((t) => t.error_code === "sign_error")).toBe(true);

    const partial = computeTrophiesFromTurns([
      { error_code: "place_value", correct: false },
      { error_code: null, correct: true },
      { error_code: null, correct: true },
    ]);
    expect(partial.in_training.some((t) => t.error_code === "place_value")).toBe(
      true,
    );
  });
});
