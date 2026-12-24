import skillGraphData from "@/curriculum/skill-graph.json";
import { FERMI_GENERATORS } from "@/curriculum/generators/fermi";
import { FORMAL_LOGIC_GENERATORS } from "@/curriculum/generators/formal-logic";
import { LOGIC_GENERATORS } from "@/curriculum/generators/logic";
import { MATH_GENERATORS } from "@/curriculum/generators/math";
import { BEBRAS_GENERATORS } from "@/curriculum/generators/puzzles-bebras";
import { REAL_WORLD_GENERATORS } from "@/curriculum/generators/real-world";
import { ROBOT_GENERATORS } from "@/curriculum/generators/robot";
import { SIMULATION_GENERATORS } from "@/curriculum/generators/simulations";
import { SYSTEMS_GENERATORS } from "@/curriculum/generators/systems";
import { TRACK_B_CARDS } from "@/curriculum/track-b-cards";
import type { SkillNode } from "@/lib/types";
import type { CurriculumPack, TrackAGeneratorFn } from "../pack-types";

const RAW_NODES = skillGraphData as SkillNode[];

// Tag every core elementary node with pack_id and grade_min/grade_max (3–5)
// preserving monotonic prerequisites (prereq.grade_min <= node.grade_min).
const CORE_NODES: SkillNode[] = RAW_NODES.map((node) => ({
  ...node,
  pack_id: "core-elementary",
  grade_min: node.grade_min ?? 3,
  grade_max: node.grade_max ?? 5,
}));

const CORE_GENERATORS: Record<string, TrackAGeneratorFn> = {
  ...MATH_GENERATORS,
  ...LOGIC_GENERATORS,
  ...REAL_WORLD_GENERATORS,
  ...ROBOT_GENERATORS,
  ...FORMAL_LOGIC_GENERATORS,
  ...SYSTEMS_GENERATORS,
  ...FERMI_GENERATORS,
  ...BEBRAS_GENERATORS,
  ...SIMULATION_GENERATORS,
};

export const CORE_ELEMENTARY_PACK: CurriculumPack = {
  id: "core-elementary",
  title: "Core Elementary Adventures (Grades 3–5)",
  description:
    "The original 50 quests spanning math, logic, reading evidence, science fair tests, engineering, and rhetoric.",
  grade_min: 3,
  grade_max: 5,
  grade_bands: ["g3-5"],
  nodes: CORE_NODES,
  generators: CORE_GENERATORS,
  trackBCards: TRACK_B_CARDS,
  placementItems: [
    { node_id: "math-add-sub-bar", strand: "quant", grade_band: "g3-5", difficulty: 1 },
    { node_id: "logic-sequence-rule", strand: "reasoning", grade_band: "g3-5", difficulty: 1 },
    { node_id: "read-evidence-tap", strand: "literacy", grade_band: "g3-5", difficulty: 1 },
  ],
};
