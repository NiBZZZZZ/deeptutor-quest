import { describe, expect, it } from "vitest";
import { buildCardReadAloudText } from "@/lib/read-aloud-text";
import {
  getExtraWrittenWidgetPrompt,
  sanitizePublicWidget,
  widgetHasDedicatedInput,
  widgetIsTapOnly,
} from "@/lib/widget-helpers";

describe("buildCardReadAloudText", () => {
  it("includes Track A prompt and logic_grid clues", () => {
    const text = buildCardReadAloudText({
      track: "A",
      prompt: "Who sits in the front row?",
      widget: {
        kind: "logic_grid",
        rows: ["A", "B"],
        cols: ["Front", "Back"],
        clues: ["A is not in the back.", "B sits behind A."],
      },
    });
    expect(text).toBe(
      "Who sits in the front row? Clues: A is not in the back. B sits behind A.",
    );
  });

  it("appends distinct ten_frame widget prompt without duplicating identical text", () => {
    const distinct = buildCardReadAloudText({
      track: "A",
      prompt: "How many more to make 10?",
      widget: {
        kind: "ten_frame",
        mode: "bonds",
        filled: 6,
        target: 10,
        prompt: "Fill the empty spots to reach 10.",
      },
    });
    expect(distinct).toBe(
      "How many more to make 10? Fill the empty spots to reach 10.",
    );

    const duplicate = buildCardReadAloudText({
      track: "A",
      prompt: "How many more to make 10?",
      widget: {
        kind: "ten_frame",
        mode: "bonds",
        filled: 6,
        target: 10,
        prompt: "How many more to make 10?",
      },
    });
    expect(duplicate).toBe("How many more to make 10?");
  });

  it("returns passage and prompt for Track B Rung 1", () => {
    const text = buildCardReadAloudText({
      track: "B",
      card: {
        node_id: "read-evidence-tap",
        card_seed: "tb-r1-bridge",
        rung: 1,
        title: "The Old Rope Bridge",
        passage: "Maya checked the bridge. Two ropes were frayed.",
        sentences: ["Maya checked the bridge.", "Two ropes were frayed."],
        prompt: "Tap the clue sentence.",
        vocab_hints: [],
      },
    });
    expect(text).toBe(
      "Maya checked the bridge. Two ropes were frayed. Tap the clue sentence.",
    );
  });

  it("includes Verified Field Log and AI Summary for source_check cards", () => {
    const text = buildCardReadAloudText({
      track: "B",
      card: {
        node_id: "ai-hallucination-hunter",
        card_seed: "ai-r1-museum",
        rung: 1,
        card_mode: "source_check",
        title: "Museum Trip",
        source_log: ["Closed Mondays.", "Tickets cost $6."],
        passage: "Open Tuesday–Sunday. Free laser show Monday.",
        sentences: ["Open Tuesday–Sunday.", "Free laser show Monday."],
        prompt: "Tap the hallucinated sentence.",
        vocab_hints: [],
      },
    });
    expect(text).toBe(
      "Verified Field Log. Closed Mondays. Tickets cost $6. AI Summary. Open Tuesday–Sunday. Free laser show Monday. Tap the hallucinated sentence.",
    );
  });

  it("includes numbered statements for stamp_sort cards", () => {
    const text = buildCardReadAloudText({
      track: "B",
      card: {
        node_id: "logic-fact-opinion",
        card_seed: "tb-ss-1",
        rung: 1,
        card_mode: "stamp_sort",
        title: "Park Bench",
        passage: "The bench is green.",
        sentences: ["The bench is green."],
        statements: [
          { text: "It is painted green.", expected: "FACT" },
          { text: "Green is the best color.", expected: "OPINION" },
        ],
        prompt: "Stamp each statement.",
        vocab_hints: [],
      },
    });
    expect(text).toBe(
      "The bench is green. Stamp each statement. Statement 1: It is painted green. Statement 2: Green is the best color.",
    );
  });

  it("includes rookie_bot problem_prompt in Read Aloud text", () => {
    const text = buildCardReadAloudText({
      track: "A",
      prompt: "Rookie Bot made exactly ONE mistake below. Which step has the bug?",
      widget: {
        kind: "rookie_bot",
        problem_prompt: "Solve 34 + 19.",
        rookie_steps: [{ step_num: 1, text: "30 + 10 = 40" }],
        choices: ["Step 1"],
        prompt: "Rookie Bot made exactly ONE mistake below. Which step has the bug?",
      },
    });
    expect(text).toBe(
      "Rookie Bot made exactly ONE mistake below. Which step has the bug? Solve 34 + 19.",
    );
  });
});

describe("widget-helpers", () => {
  it("returns extra written prompt only for widgets that do not render their own prompt", () => {
    expect(
      getExtraWrittenWidgetPrompt("Find the answer.", {
        kind: "robot_grid",
        size: 3,
        walls: [],
        start: { row: 0, col: 0, dir: "E" },
        goal: { row: 2, col: 2 },
        commands: ["R"],
        choices: ["A", "B"],
        prompt: "Watch where the bot turns.",
      }),
    ).toBe("Watch where the bot turns.");

    expect(
      getExtraWrittenWidgetPrompt("Find the answer.", {
        kind: "ten_frame",
        mode: "bonds",
        filled: 6,
        target: 10,
        prompt: "Fill the empty spots.",
      }),
    ).toBeNull();
  });

  it("classifies K-12 choice widgets as dedicated input and tap-only", () => {
    const tenFrameWithChoices = {
      kind: "ten_frame" as const,
      mode: "pattern" as const,
      pattern_items: ["⭐", "🌙"],
      choices: ["⭐", "🌙"],
      prompt: "What comes next?",
    };
    const tenFrameOpen = {
      kind: "ten_frame" as const,
      mode: "bonds" as const,
      filled: 4,
      target: 10,
      prompt: "Fill to 10.",
    };
    expect(widgetHasDedicatedInput(tenFrameWithChoices)).toBe(true);
    expect(widgetIsTapOnly(tenFrameWithChoices)).toBe(true);
    expect(widgetHasDedicatedInput(tenFrameOpen)).toBe(false);
    expect(widgetIsTapOnly(tenFrameOpen)).toBe(false);
  });

  it("sanitizes number_line_bar max without stripping trust_arena bot_rules", () => {
    const bar = sanitizePublicWidget({
      kind: "number_line_bar",
      min: 10,
      max: 50,
      step: 10,
      segments: [20, 20],
      hide_max_label: true,
      prompt: "Find the total.",
    });
    expect(bar.kind === "number_line_bar" && bar.max).toBe(110);

    const trust = sanitizePublicWidget({
      kind: "trust_arena",
      mode: "deduce_bot",
      rounds: 5,
      hide_bot_type: true,
      payoffs: { cc: 3, cd: 0, dc: 5, dd: 1 },
      bot_rules: { start: "C", after_c: "C", after_d: "D" },
      choices: ["Copycat", "Cheater"],
      prompt: "Which bot is this?",
    });
    expect(trust.kind === "trust_arena" && trust.bot_rules?.start).toBe("C");
  });
});
