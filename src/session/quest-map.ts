import { gradeBandRange, type GradeBand, type SkillNode, type SkillStatus } from "@/lib/types";
import {
  getShieldStrength,
  isBossStageDue,
  isReviewDue,
} from "./state-machine";

export interface QuestMapNodeView {
  id: string;
  title: string;
  mission: string;
  track: "A" | "B";
  domain_tag: SkillNode["domain_tag"];
  status: SkillStatus | "locked";
  streak: number;
  bossReady: boolean;
  gapFlag: boolean;
  reviewDue: boolean;
  stabilityDays: number;
  shieldStrength: 1 | 2 | 3 | 4;
  unlockRequirement: string | null;
  grade_min?: number;
  grade_max?: number;
  isReachNode?: boolean;
}

export function buildQuestMapView(
  nodes: SkillNode[],
  progress: Map<
    string,
    {
      status: SkillStatus;
      streak?: number;
      bossDueAt: Date | null;
      gapFlag: boolean;
      nextReviewAt?: Date | null;
      stabilityDays?: number;
    }
  >,
  now: Date = new Date(),
  learnerBand?: GradeBand,
): QuestMapNodeView[] {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const titleById = new Map(nodes.map((n) => [n.id, n.title]));
  const masteredIds = new Set<string>();
  for (const [id, state] of progress.entries()) {
    if (state.status === "mastered") masteredIds.add(id);
  }

  const [bandMin, bandMax] = learnerBand ? gradeBandRange(learnerBand) : [1, 12];

  const isPrereqSatisfied = (pid: string): boolean => {
    if (masteredIds.has(pid)) return true;
    if (!learnerBand) return false;
    const prereq = nodeById.get(pid);
    if (!prereq) return false;
    // Band-Entry Assumed Floor: prereqs strictly below learnerBand's min grade are implicitly satisfied.
    return (prereq.grade_max ?? 5) < bandMin;
  };

  return nodes.map((node) => {
    const grade_min = node.grade_min;
    const grade_max = node.grade_max;
    const isReachNode = Boolean(
      learnerBand && typeof grade_min === "number" && grade_min > bandMax,
    );

    const missingPrereqs = node.prerequisite_ids.filter(
      (pid) => !isPrereqSatisfied(pid),
    );
    const state = progress.get(node.id);
    if (missingPrereqs.length > 0 && !state) {
      const missingTitles = missingPrereqs
        .map((pid) => titleById.get(pid) ?? pid)
        .join(", ");
      return {
        id: node.id,
        title: node.title,
        mission: node.mission,
        track: node.track,
        domain_tag: node.domain_tag,
        status: "locked",
        streak: 0,
        bossReady: false,
        gapFlag: false,
        reviewDue: false,
        stabilityDays: 0,
        shieldStrength: 1,
        unlockRequirement: `Master ${missingTitles} (3 in a row + Boss Stage)`,
        grade_min,
        grade_max,
        isReachNode,
      };
    }

    const stabilityDays = state?.stabilityDays ?? 1;
    return {
      id: node.id,
      title: node.title,
      mission: node.mission,
      track: node.track,
      domain_tag: node.domain_tag,
      status: state?.status ?? "attempted",
      streak: state?.streak ?? 0,
      bossReady: Boolean(
        state &&
          state.status !== "mastered" &&
          ((state.streak ?? 0) >= 3 || isBossStageDue(state.bossDueAt, now)),
      ),
      gapFlag: state?.gapFlag ?? false,
      reviewDue: state ? isReviewDue(state, now) : false,
      stabilityDays,
      shieldStrength: getShieldStrength(stabilityDays),
      unlockRequirement: null,
      grade_min,
      grade_max,
      isReachNode,
    };
  });
}
