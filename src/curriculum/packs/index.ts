import type { CurriculumPack } from "../pack-types";
import { CORE_ELEMENTARY_PACK } from "./core-elementary";
import { GRADE1_STARTER_PACK } from "./grade1-starter";
import { HIGH_STARTER_PACK } from "./high-starter";
import { MIDDLE_STARTER_PACK } from "./middle-starter";

export const ALL_PACKS: CurriculumPack[] = [
  GRADE1_STARTER_PACK,
  CORE_ELEMENTARY_PACK,
  MIDDLE_STARTER_PACK,
  HIGH_STARTER_PACK,
];
