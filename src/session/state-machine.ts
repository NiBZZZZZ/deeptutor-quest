import type { ArcPhase, SkillNode, SkillStatus } from "@/lib/types";

export interface NodeProgressState {
  status: SkillStatus;
  streak: number;
  consecutiveFailures: number;
  bossDueAt: Date | null;
  gapFlag: boolean;
  nextReviewAt?: Date | null;
  stabilityDays?: number;
}

export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30] as const;
const MS_PER_DAY = 86_400_000;

export function computeNextReviewAt(
  currentStabilityDays: number | undefined,
  passed: boolean,
  now: Date = new Date(),
): { stabilityDays: number; nextReviewAt: Date } {
  const current = currentStabilityDays ?? 0;
  let idx = -1;
  for (let i = 0; i < REVIEW_INTERVALS_DAYS.length; i += 1) {
    if (current >= REVIEW_INTERVALS_DAYS[i]) {
      idx = i;
    }
  }

  let nextIdx: number;
  if (passed) {
    nextIdx = Math.min(REVIEW_INTERVALS_DAYS.length - 1, idx + 1);
  } else {
    nextIdx = Math.max(0, idx - 1);
  }

  const stabilityDays = REVIEW_INTERVALS_DAYS[nextIdx];
  return {
    stabilityDays,
    nextReviewAt: new Date(now.getTime() + stabilityDays * MS_PER_DAY),
  };
}

export function isReviewDue(
  state: { status: SkillStatus; nextReviewAt?: Date | null },
  now: Date = new Date(),
): boolean {
  return (
    state.status === "mastered" &&
    state.nextReviewAt != null &&
    state.nextReviewAt.getTime() <= now.getTime()
  );
}

export function getShieldStrength(stabilityDays?: number): 1 | 2 | 3 | 4 {
  const days = stabilityDays ?? 1;
  if (days >= 14) return 4;
  if (days >= 7) return 3;
  if (days >= 3) return 2;
  return 1;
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
  return new Date(completedAt.getTime());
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
  outcome?: "clean_pass" | "assisted_pass" | "failed_card";
  streakTarget?: number;
  now?: Date;
}): {
  nextState: NodeProgressState;
  stepDownNodeId: string | null;
  flaggedPrerequisiteGap: boolean;
} {
  const now = params.now ?? new Date();
  const current = params.current;
  const streakTarget = params.streakTarget ?? 3;
  const effectiveOutcome =
    params.outcome ?? (params.passedUnassisted ? "clean_pass" : "failed_card");

  if (effectiveOutcome === "clean_pass") {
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
      nextStreak >= streakTarget && current.status !== "mastered"
        ? current.bossDueAt ?? computeBossDueAt(now)
        : current.bossDueAt;

    if (current.status === "mastered") {
      return {
        nextState: {
          status: "mastered",
          streak: nextStreak,
          consecutiveFailures: 0,
          bossDueAt: current.bossDueAt,
          gapFlag: false,
          stabilityDays: current.stabilityDays ?? 1,
          nextReviewAt: current.nextReviewAt ?? null,
        },
        stepDownNodeId: null,
        flaggedPrerequisiteGap: false,
      };
    }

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

  if (effectiveOutcome === "assisted_pass") {
    return {
      nextState: {
        status: current.status === "attempted" ? "practicing" : current.status,
        streak: current.streak,
        consecutiveFailures: current.consecutiveFailures,
        bossDueAt: current.bossDueAt,
        gapFlag: current.gapFlag,
        stabilityDays: current.stabilityDays,
        nextReviewAt: current.nextReviewAt,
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
