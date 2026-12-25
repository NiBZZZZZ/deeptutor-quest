import { z } from "zod";

export const ErrorCodeSchema = z.enum([
  "arithmetic_slip",
  "place_value",
  "sign_error",
  "fraction_unreduced",
  "fraction_equiv",
  "remainder_invalid",
  "logic_contradiction",
  "logic_missing_constraint",
  "missing_claim",
  "weak_reason",
  "missing_evidence",
  "logic_converse_trap",
  "logic_inverse_trap",
  "unit_price_trap",
  "ignored_constraint",
  "bottleneck_miss",
  "sunk_cost_fallacy",
  "critical_path_slip",
  "estimation_off_scale",
  "spatial_orientation",
  "confounded_variable",
  "short_term_greed",
  "syntax_malformed",
  "algebra_equivalence",
  "unsimplified_form",
  "unfactored_form",
  "coordinate_swapped",
  "inequality_direction",
  "inequality_boundary",
  "missing_solution",
  "extraneous_solution",
  "exponent_magnitude",
  "percent_decimal_shift",
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export type ArcPhase = "warmup" | "frontier" | "closer" | "wrapped";
export type SkillStatus = "attempted" | "practicing" | "mastered";
export type SpendBucket = "llm" | "stt" | "rubric" | "gen";
export type InputMode = "text" | "stt_batch" | "stt_browser";
export type ThemeId =
  | "anime_guild"
  | "space_mechs"
  | "animal_rescue"
  | "sports"
  | "studio_slate"
  | "studio_paper";
export type AgeBand = "7-8" | "9-11";
export type GradeBand = "g1-2" | "g3-5" | "g6-8" | "g9-12";
export type UxSkin = "early_reader" | "explorer" | "studio";
export type TranscriptSharing = "full" | "summary_only" | "opt_in";

export function ageBandToGradeBand(ageBand?: AgeBand | null): GradeBand {
  return ageBand === "9-11" ? "g3-5" : "g1-2";
}

export function gradeBandToLegacyAgeBand(gradeBand?: GradeBand | null): AgeBand {
  return gradeBand === "g1-2" ? "7-8" : "9-11";
}

export function gradeBandToDefaultSkin(gradeBand?: GradeBand | null): UxSkin {
  if (gradeBand === "g1-2") return "early_reader";
  if (gradeBand === "g6-8" || gradeBand === "g9-12") return "studio";
  return "explorer";
}

export function gradeBandRange(gradeBand: GradeBand): [number, number] {
  if (gradeBand === "g1-2") return [1, 2];
  if (gradeBand === "g3-5") return [3, 5];
  if (gradeBand === "g6-8") return [6, 8];
  return [9, 12];
}

export interface ChildProfile {
  id: string;
  display_name: string;
  avatar: string;
  theme: ThemeId;
  xp: number;
  placement_completed: boolean;
  age_band?: AgeBand;
  grade_band?: GradeBand;
  grade_level?: number | null;
  ux_skin?: UxSkin;
  auto_read_aloud?: boolean;
  transcript_sharing?: TranscriptSharing;
}

export interface SkillNode {
  id: string;
  title: string;
  mission: string;
  domain_tag: "math" | "logic" | "reading" | "rhetoric" | "science" | "engineering";
  track: "A" | "B";
  rung: 1 | 2 | 3;
  prerequisite_ids: string[];
  foundation_ids?: string[];
  difficulty_band: number;
  evaluator_type: "deterministic" | "rubric";
  min_operand: number | null;
  max_operand: number | null;
  vocab_hints: string[];
  pack_id?: string;
  grade_min?: number;
  grade_max?: number;
  tags?: string[];
  placement_anchor?: boolean;
  placement_strand?: "quant" | "reasoning" | "literacy";
}

export interface DiagnosticContext {
  skill_status: SkillStatus;
  recent_error_codes: ErrorCode[]; // max 2
  pacing_state: {
    arc_phase: "warmup" | "frontier" | "closer";
    hint_count: 0 | 1 | 2;
    strike_count: 0 | 1;
  };
}

export const CoachTurnResultSchema = z.object({
  intent: z.enum(["on_task", "off_topic", "give_me_answer"]),
  reply: z.string().min(1).max(1200),
});
export type CoachTurnResult = z.infer<typeof CoachTurnResultSchema>;

export const TrackBRubricResultSchema = z.object({
  has_claim: z.boolean(),
  reason_supports_claim: z.boolean(),
  cites_specific_detail: z.boolean(),
  addresses_opposing_concern: z
    .boolean()
    .nullish()
    .transform((v) => (v === null ? undefined : v)),
  matches_audience: z
    .boolean()
    .nullish()
    .transform((v) => (v === null ? undefined : v)),
  names_source_flaw: z
    .boolean()
    .nullish()
    .transform((v) => (v === null ? undefined : v)),
  coach_hint: z.string().max(600).nullable(),
});
export type TrackBRubricResult = z.infer<typeof TrackBRubricResultSchema>;

export type WidgetPayload =
  | {
      kind: "number_line_bar";
      min: number;
      max: number;
      step: number;
      segments: number[];
      prompt: string;
      hidden_segment_index?: number;
      hide_max_label?: boolean;
      sequence_labels?: string[];
    }
  | {
      kind: "logic_grid";
      rows: string[];
      cols: string[];
      clues: string[];
    }
  | {
      kind: "fraction_remainder";
      mode: "fraction" | "remainder";
      allow_unreduced: boolean;
      prompt: string;
      charged?: number;
      total?: number;
    }
  | {
      kind: "balance_scale";
      left: string[];
      right: string[];
      unknown_label: string;
    }
  | {
      kind: "robot_grid";
      size: number;
      start: { row: number; col: number; dir: "N" | "E" | "S" | "W" };
      walls: Array<{ row: number; col: number }>;
      commands: string[];
      prompt: string;
      goal?: { row: number; col: number };
      choices?: string[];
      mode?: "trace" | "debug_fix";
    }
  | {
      kind: "fermi_builder";
      scenario: string;
      unit: string;
      steps: Array<{
        id: string;
        label: string;
        unit: string;
        min: number;
        max: number;
        step: number;
        default_value: number;
        anchor_hint: string;
      }>;
      prompt: string;
    }
  | {
      kind: "real_world_card";
      variant:
        | "money"
        | "time"
        | "bar_chart"
        | "deal_compare"
        | "growth_race"
        | "sneaky_chart"
        | "feed_sim";
      title: string;
      items?: Array<{ label: string; value: string }>;
      chart_bars?: Array<{ label: string; value: number; color?: string }>;
      start_time?: string;
      end_time?: string;
      target_time?: string;
      duration_minutes?: number;
      unknown_slot?: "duration" | "end" | "remaining";
      baseline_min?: number;
      true_min?: number;
      offers?: Array<{
        id: string;
        title: string;
        sticker?: string;
        price: string;
        quantity: string;
        footnote?: string;
      }>;
      tracks?: Array<{ label: string; values: Array<number | string> }>;
      choices?: string[];
      feed_history?: string[];
      prompt: string;
    }
  | {
      kind: "rule_cards";
      rule_text: string;
      mode: "counterexample" | "deduce" | "wason";
      cards: Array<{ id: string; label: string; badge: string; sub?: string }>;
      choices?: string[];
      prompt: string;
    }
  | {
      kind: "truth_island";
      characters: Array<{ id: string; name: string; quote: string }>;
      choices: string[];
      prompt: string;
    }
  | {
      kind: "venn_logic";
      left_label: string;
      right_label: string;
      rules: string[];
      target_item?: string;
      choices: string[];
      prompt: string;
    }
  | {
      kind: "pipeline_flow";
      stages: Array<{ id: string; label: string; rate: number; unit: string }>;
      incoming_rate?: number;
      choices?: string[];
      prompt: string;
    }
  | {
      kind: "odds_compare";
      option_a: { label: string; detail: string };
      option_b: { label: string; detail: string };
      target_floor?: number;
      sunk_cost_note?: string;
      choices: string[];
      prompt: string;
    }
  | {
      kind: "constraint_forge";
      max_cost: number;
      max_weight: number;
      min_power: number;
      slots: Array<{
        slot_name: string;
        options: Array<{
          code: string;
          label: string;
          cost: number;
          weight: number;
          power: number;
        }>;
      }>;
      prompt: string;
    }
  | {
      kind: "task_dag";
      tasks: Array<{ id: string; label: string; mins: number; deps: string[] }>;
      delayed_task_id?: string;
      delay_mins?: number;
      choices?: string[];
      prompt: string;
    }
  | {
      kind: "rookie_bot";
      problem_prompt: string;
      rookie_steps: Array<{ step_num: number; text: string }>;
      choices: string[];
      prompt: string;
    }
  | {
      kind: "cube_net";
      mode: "fold" | "tumble";
      cells?: Array<{ r: number; c: number; label: string; highlight?: boolean }>;
      grid_size?: { rows: number; cols: number };
      start?: { r: number; c: number };
      path?: Array<"N" | "E" | "S" | "W">;
      initial_faces?: {
        top: string;
        front: string;
        right: string;
        bottom: string;
        back: string;
        left: string;
      };
      choices: string[];
      prompt: string;
    }
  | {
      kind: "binary_beacon";
      mode: "decode" | "parity_glitch";
      bits?: number[];
      weights?: number[];
      grid?: number[][];
      row_parity?: number[];
      col_parity?: number[];
      choices?: string[];
      prompt: string;
    }
  | {
      kind: "switch_track";
      switches: Array<{
        id: string;
        x: number;
        y: number;
        initial: "L" | "R";
        left_target: string;
        right_target: string;
      }>;
      stations: Array<{ id: string; label: string; x: number; y: number }>;
      pod_count: number;
      mode: "trace" | "fix_switch";
      target_station?: string;
      choices: string[];
      prompt: string;
    }
  | {
      kind: "radar_mines";
      rows: number;
      cols: number;
      cells: Array<{ r: number; c: number; clue?: number; label?: string }>;
      mode: "find_mine" | "find_safe";
      choices: string[];
      prompt: string;
    }
  | {
      kind: "logic_circuit";
      mode: "toggle_inputs" | "pick_gate";
      inputs: Array<{ id: string; label: string; value: 0 | 1; locked?: boolean }>;
      gates: Array<{ id: string; in_ids: string[]; op: "AND" | "OR" | "NOT" | "editable" }>;
      target_output: 0 | 1;
      choices?: string[];
      prompt: string;
    }
  | {
      kind: "trust_arena";
      mode: "deduce_bot" | "counter_strategy" | "tournament";
      rounds: number;
      payoffs: { cc: number; cd: number; dc: number; dd: number };
      noise_pct?: number;
      bot_rules?: { start: "C" | "D"; after_c: "C" | "D"; after_d: "C" | "D"; sticky_d?: boolean };
      bot_reactive?: "copycat" | "cheater" | "cooperator" | "grudger";
      hide_bot_type?: boolean;
      visible_bot_name?: string;
      choices: string[];
      prompt: string;
    }
  | {
      kind: "variable_lab";
      theme: "plant" | "rocket" | "gear_cart";
      mode: "configure_fair_test" | "spot_confounder" | "discover_cause";
      target_variable: string;
      variables: Array<{ id: string; label: string; emoji: string; options: string[] }>;
      pod_a: Record<string, number>;
      pod_b: Record<string, number>;
      test_outcomes?: Record<string, number>;
      winning_var_id?: string;
      choices?: string[];
      prompt: string;
    }
  | {
      kind: "ten_frame";
      mode: "bonds" | "place_value" | "pattern";
      filled?: number;
      target?: number;
      tens?: number;
      ones?: number;
      pattern_items?: string[];
      choices?: string[];
      prompt: string;
    }
  | {
      kind: "coordinate_plotter";
      mode: "plot_points" | "read_graph" | "draw_line" | "transform_curve";
      x_range: [number, number];
      y_range: [number, number];
      grid_step?: number;
      static_points?: Array<{ x: number; y: number; label?: string; open?: boolean }>;
      static_curves?: Array<{ expr: string; label?: string; color?: string }>;
      choices?: string[];
      prompt: string;
    }
  | {
      kind: "code_trace_debugger";
      mode: "predict_output" | "fix_bug_line" | "complexity_match";
      language_label: "Pseudocode" | "Python" | "SQL";
      lines: string[];
      watched_vars?: string[];
      choices?: string[];
      prompt: string;
    }
  | {
      kind: "data_distribution_lab";
      mode: "box_histogram" | "scatter_regression" | "bayes_grid" | "probability_sim";
      title: string;
      values?: number[];
      points?: Array<{ x: number; y: number }>;
      matrix?: {
        row_labels: [string, string];
        col_labels: [string, string];
        cells: [[number, number], [number, number]];
      };
      choices?: string[];
      prompt: string;
    };

export interface CanonicalAnswer {
  kind:
    | "number"
    | "fraction"
    | "remainder"
    | "choice"
    | "expression"
    | "coordinate"
    | "inequality"
    | "solution_set";
  value: string;
  numerator?: number;
  denominator?: number;
  quotient?: number;
  remainder?: number;
  divisor?: number;
  sign_distractor?: number;
  allow_unreduced?: boolean;
  unit?: string;
  min_acceptable?: number;
  max_acceptable?: number;
  tolerance?: number;
  format_hint?: "standard" | "percent" | "scientific";
  percent_mode?: "literal" | "decimal_equiv";
  variables?: string[];
  require_simplified?: boolean;
  require_factored?: boolean;
  domain_constraints?: Array<{ var: string; min: number; max: number; exclude?: number[] }>;
  coords?: number[];
  variable?: string;
  lower?: { value: number; inclusive: boolean } | null;
  upper?: { value: number; inclusive: boolean } | null;
  solutions?: number[];
  special_set?: "empty" | "all_reals";
}

export interface GeneratorOutput {
  node_id: string;
  card_seed: string;
  prompt: string;
  widget: WidgetPayload;
  answer: CanonicalAnswer;
  vocab_hints: string[];
  static_hints: Partial<Record<ErrorCode, string>> & { default: string };
  walkthrough_steps?: string[];
}

export interface TrackBCard {
  node_id: string;
  card_seed: string;
  rung: 1 | 2 | 3;
  title: string;
  passage: string;
  sentences: string[];
  prompt: string;
  correct_sentence_index?: number;
  why_clue?: string;
  card_mode?:
    | "tap_sentence"
    | "stamp_sort"
    | "weasel_xray"
    | "source_check"
    | "debate_spar"
    | "audience_shift"
    | "concept_line";
  left_pole?: string;
  right_pole?: string;
  if_stretch?: string;
  rubric_digest?: string;
  grade_min?: number;
  grade_max?: number;
  rubric_profile?: "elementary" | "middle" | "high";
  source_log?: string[];
  statements?: Array<{ text: string; expected: "FACT" | "INFERENCE" | "OPINION" }>;
  steelman_choices?: string[];
  correct_steelman_index?: number;
  weasel_options?: string[];
  correct_weasel_index?: number;
  audience_a?: string;
  audience_b?: string;
  vocab_hints: string[];
}

export const TutorTurnRequestSchema = z.object({
  session_id: z.string().min(1),
  node_id: z.string().min(1),
  card_seed: z.string().min(1),
  idempotency_key: z.string().min(1),
  answer: z.string().max(2000),
  input_mode: z.enum(["text", "stt_batch", "stt_browser"]),
  hint_count: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(0),
  is_boss_attempt: z.boolean().optional(),
  boss_shield_index: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  boss_target_node_id: z.string().min(1).optional(),
  confidence: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  reflection_tag: z.string().max(60).optional(),
  card_mode: z.enum(["solve", "teach_rookie", "recharge", "gauntlet"]).optional(),
  debate_round: z.union([z.literal(1), z.literal(2)]).optional(),
  prior_objection: z.string().max(600).optional(),
  request_hint: z.boolean().optional(),
  response_time_ms: z.number().int().min(0).max(3_600_000).optional(),
});
export type TutorTurnRequest = z.infer<typeof TutorTurnRequestSchema>;
