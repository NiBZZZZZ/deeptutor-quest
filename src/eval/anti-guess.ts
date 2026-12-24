import type { WidgetPayload } from "@/lib/types";

export type AntiGuessPolicyKind =
  | "choice_lock_2"
  | "choice_lock_small"
  | "grid_limited_retry"
  | "open_retry";

export interface AntiGuessPolicy {
  policy: AntiGuessPolicyKind;
  choiceLock: boolean;
  maxAttempts: 1 | 2 | 3;
  streakTarget: 3 | 4;
  minThinkMs: number;
  rapidThresholdMs: number;
}

function getChoiceCount(widget: WidgetPayload | undefined): number {
  if (!widget) return 0;
  if ("choices" in widget && Array.isArray(widget.choices)) {
    return widget.choices.length;
  }
  return 0;
}

export function classifyCardAntiGuessPolicy(params: {
  track: "A" | "B";
  cardMode?: string;
  rung?: 1 | 2 | 3;
  widget?: WidgetPayload;
  isGauntlet?: boolean;
  isTeachRookie?: boolean;
  isBossAttempt?: boolean;
  debateRound?: 1 | 2;
}): AntiGuessPolicy {
  const {
    track,
    cardMode,
    rung,
    widget,
    isGauntlet,
    isTeachRookie,
    isBossAttempt,
    debateRound,
  } = params;

  if (isGauntlet || isBossAttempt) {
    return {
      policy: "choice_lock_small",
      choiceLock: true,
      maxAttempts: 1,
      streakTarget: 3,
      minThinkMs: track === "B" ? 2000 : 1200,
      rapidThresholdMs: track === "B" ? 3500 : 2000,
    };
  }

  if (isTeachRookie || cardMode === "teach_rookie") {
    return {
      policy: "choice_lock_small",
      choiceLock: true,
      maxAttempts: 1,
      streakTarget: 3,
      minThinkMs: 2000,
      rapidThresholdMs: 2500,
    };
  }

  if (track === "B") {
    const isDeterministicChoice =
      rung === 1 ||
      cardMode === "tap_sentence" ||
      cardMode === "source_check" ||
      cardMode === "weasel_xray" ||
      cardMode === "stamp_sort" ||
      (cardMode === "debate_spar" && !debateRound);

    if (isDeterministicChoice) {
      return {
        policy: "choice_lock_small",
        choiceLock: true,
        maxAttempts: 1,
        streakTarget: 3,
        minThinkMs: 2500,
        rapidThresholdMs: 4000,
      };
    }

    return {
      policy: "open_retry",
      choiceLock: false,
      maxAttempts: 3,
      streakTarget: 3,
      minThinkMs: 1200,
      rapidThresholdMs: 1500,
    };
  }

  // Track A
  if (!widget) {
    return {
      policy: "open_retry",
      choiceLock: false,
      maxAttempts: 3,
      streakTarget: 3,
      minThinkMs: 1200,
      rapidThresholdMs: 1500,
    };
  }

  const choicesCount = getChoiceCount(widget);

  // 2-choice widgets (50% blind guess odds -> 1-shot lock + streakTarget 4)
  if (
    widget.kind === "odds_compare" ||
    (widget.kind === "logic_grid" && choicesCount === 2) ||
    (widget.kind === "real_world_card" && choicesCount === 2) ||
    (widget.kind === "task_dag" && choicesCount === 2)
  ) {
    return {
      policy: "choice_lock_2",
      choiceLock: true,
      maxAttempts: 1,
      streakTarget: 4,
      minThinkMs: 2000,
      rapidThresholdMs: 2500,
    };
  }

  // 3-4 choice finite widgets
  if (
    widget.kind === "rule_cards" ||
    widget.kind === "truth_island" ||
    widget.kind === "venn_logic" ||
    widget.kind === "cube_net" ||
    widget.kind === "switch_track" ||
    widget.kind === "radar_mines" ||
    widget.kind === "trust_arena" ||
    widget.kind === "rookie_bot" ||
    widget.kind === "logic_circuit" ||
    (widget.kind === "binary_beacon" && widget.mode === "parity_glitch") ||
    (widget.kind === "logic_grid" && choicesCount >= 3) ||
    (widget.kind === "variable_lab" && choicesCount >= 2) ||
    (widget.kind === "real_world_card" && choicesCount >= 3) ||
    ((widget.kind === "pipeline_flow" ||
      widget.kind === "task_dag" ||
      widget.kind === "ten_frame" ||
      widget.kind === "coordinate_plotter" ||
      widget.kind === "code_trace_debugger" ||
      widget.kind === "data_distribution_lab") &&
      choicesCount >= 2)
  ) {
    return {
      policy: "choice_lock_small",
      choiceLock: true,
      maxAttempts: 1,
      streakTarget: choicesCount === 2 ? 4 : 3,
      minThinkMs: 2000,
      rapidThresholdMs: 2500,
    };
  }

  // High-cardinality interactive builders
  if (
    widget.kind === "robot_grid" ||
    widget.kind === "constraint_forge" ||
    widget.kind === "variable_lab"
  ) {
    return {
      policy: "grid_limited_retry",
      choiceLock: false,
      maxAttempts: 2,
      streakTarget: 3,
      minThinkMs: 1500,
      rapidThresholdMs: 2000,
    };
  }

  return {
    policy: "open_retry",
    choiceLock: false,
    maxAttempts: 3,
    streakTarget: 3,
    minThinkMs: 1200,
    rapidThresholdMs: 1500,
  };
}
