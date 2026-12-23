import type { ArcPhase, SkillNode, SkillStatus } from "@/lib/types";

export interface NodeProgressState {
  status: SkillStatus;
  streak: number;
  consecutiveFailures: number;
  bossDueAt: Date | null;
  gapFlag: boolean;
}

export function computeArcPhase(
  activeSeconds: number,
  maxMinutes: number = 25,
): ArcPhase {
  const maxSeconds = maxMinutes * 60;
  if (activeSeconds >= maxSeconds) return "wrapped";
  if (activeSeconds < 240) return "warmup"; // Min 0–4
  if (activeSeconds < Math.max(240, maxSeconds - 300)) return "frontier"; // Min 4–20
  return "closer"; // Min 20–25
}

export function computeBossDueAt(completedAt: Date = new Date()): Date {
  return new Date(completedAt.getTime() + 24 * 60 * 60 * 1000);
}

export function isBossStageDue(
  bossDueAt: Date | null,
  now: Date = new Date(),
): boolean {
  if (!bossDueAt) return false;
  return bossDueAt.getTime() <= now.getTime();
}

export function shouldTriggerDiagnosticProbe(params: {
  arcPhase: ArcPhase;
  cleanStreak: number;
  probesUsedThisSession: number;
}): boolean {
  return (
    params.arcPhase === "frontier" &&
    params.cleanStreak >= 3 &&
    params.probesUsedThisSession < 2
  );
}

export function applyCardOutcome(params: {
  node: SkillNode;
  current: NodeProgressState;
  passedUnassisted: boolean;
  isBossAttempt: boolean;
  now?: Date;
}): {
  nextState: NodeProgressState;
  stepDownNodeId: string | null;
  flaggedPrerequisiteGap: boolean;
} {
  const now = params.now ?? new Date();
  const current = params.current;

  if (params.passedUnassisted) {
    if (params.isBossAttempt) {
      return {
        nextState: {
          status: "mastered",
          streak: current.streak + 1,
          consecutiveFailures: 0,
          bossDueAt: null,
          gapFlag: false,
        },
        stepDownNodeId: null,
        flaggedPrerequisiteGap: false,
      };
    }

    const nextStreak = current.streak + 1;
    const bossDueAt =
      nextStreak >= 3 && current.status !== "mastered"
        ? current.bossDueAt ?? computeBossDueAt(now)
        : current.bossDueAt;

    return {
      nextState: {
        status: nextStreak >= 1 ? "practicing" : current.status,
        streak: nextStreak,
        consecutiveFailures: 0,
        bossDueAt,
        gapFlag: current.gapFlag,
      },
      stepDownNodeId: null,
      flaggedPrerequisiteGap: false,
    };
  }

  const nextFailures = current.consecutiveFailures + 1;
  if (nextFailures >= 2 && params.node.prerequisite_ids.length > 0) {
    return {
      nextState: {
        status: current.status === "mastered" ? "practicing" : current.status,
        streak: 0,
        consecutiveFailures: 0,
        bossDueAt: current.bossDueAt,
        gapFlag: true,
      },
      stepDownNodeId: params.node.prerequisite_ids[0],
      flaggedPrerequisiteGap: true,
    };
  }

  return {
    nextState: {
      status: current.status === "mastered" ? "practicing" : current.status,
      streak: 0,
      consecutiveFailures: nextFailures,
      bossDueAt: current.bossDueAt,
      gapFlag: current.gapFlag,
    },
    stepDownNodeId: null,
    flaggedPrerequisiteGap: false,
  };
}
