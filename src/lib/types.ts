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
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export type ArcPhase = "warmup" | "frontier" | "closer" | "wrapped";
export type SkillStatus = "attempted" | "practicing" | "mastered";
export type SpendBucket = "llm" | "stt" | "rubric";
export type InputMode = "text" | "stt_batch" | "stt_browser";
export type ThemeId = "anime_guild" | "space_mechs" | "animal_rescue" | "sports";

export interface ChildProfile {
  id: string;
  display_name: string;
  avatar: string;
  theme: ThemeId;
  xp: number;
  placement_completed: boolean;
}

export interface SkillNode {
  id: string;
  title: string;
  mission: string;
  domain_tag: "math" | "logic" | "reading" | "rhetoric" | "science" | "engineering";
  track: "A" | "B";
  rung: 1 | 2 | 3;
  prerequisite_ids: string[];
  difficulty_band: number;
  evaluator_type: "deterministic" | "rubric";
  min_operand: number | null;
  max_operand: number | null;
  vocab_hints: string[];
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
    }
  | {
      kind: "real_world_card";
      variant: "money" | "time" | "bar_chart";
      title: string;
      items?: Array<{ label: string; value: string }>;
      chart_bars?: Array<{ label: string; value: number; color?: string }>;
      start_time?: string;
      end_time?: string;
      target_time?: string;
      duration_minutes?: number;
      unknown_slot?: "duration" | "end" | "remaining";
      prompt: string;
    };

export interface CanonicalAnswer {
  kind: "number" | "fraction" | "remainder" | "choice";
  value: string;
  numerator?: number;
  denominator?: number;
  quotient?: number;
  remainder?: number;
  divisor?: number;
  sign_distractor?: number;
  allow_unreduced?: boolean;
  unit?: string;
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
  request_hint: z.boolean().optional(),
});
export type TutorTurnRequest = z.infer<typeof TutorTurnRequestSchema>;
