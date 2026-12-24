import type {
  ErrorCode,
  GeneratorOutput,
  GradeBand,
  SkillNode,
  TrackBCard,
} from "@/lib/types";

export type TrackAGeneratorFn = (
  cardSeed: string,
  tier?: 1 | 2 | 3,
) => GeneratorOutput;

export interface PlacementItem {
  node_id: string;
  strand: "quant" | "reasoning" | "literacy";
  grade_band: GradeBand;
  difficulty: 1 | 2 | 3;
}

export interface CurriculumPack {
  id: string;
  title: string;
  description: string;
  grade_min: number;
  grade_max: number;
  grade_bands: GradeBand[];
  nodes: SkillNode[];
  generators?: Record<string, TrackAGeneratorFn>;
  trackBCards?: TrackBCard[];
  placementItems?: PlacementItem[];
  errorLabels?: Partial<Record<ErrorCode, string>>;
}
