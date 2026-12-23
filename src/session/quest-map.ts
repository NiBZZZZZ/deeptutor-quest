import type { SkillNode, SkillStatus } from "@/lib/types";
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
): QuestMapNodeView[] {
  const titleById = new Map(nodes.map((n) => [n.id, n.title]));
  const masteredIds = new Set<string>();
  for (const [id, state] of progress.entries()) {
    if (state.status === "mastered") masteredIds.add(id);
  }

  return nodes.map((node) => {
    const missingPrereqs = node.prerequisite_ids.filter(
      (pid) => !masteredIds.has(pid),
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
    };
  });
}
