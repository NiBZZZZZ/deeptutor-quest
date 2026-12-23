import { describe, expect, it } from "vitest";
import skillGraphData from "@/curriculum/skill-graph.json";
import type { SkillNode } from "@/lib/types";
import { buildQuestMapView } from "@/session/quest-map";
import {
  applyCardOutcome,
  computeArcPhase,
  computeBossDueAt,
  isBossStageDue,
  shouldTriggerDiagnosticProbe,
} from "@/session/state-machine";

const NODES = skillGraphData as SkillNode[];

describe("session state machine & quest map", () => {
  it("transitions across the 25-minute session arc", () => {
    expect(computeArcPhase(0, 25)).toBe("warmup");
    expect(computeArcPhase(239, 25)).toBe("warmup");
    expect(computeArcPhase(240, 25)).toBe("frontier");
    expect(computeArcPhase(1199, 25)).toBe("frontier");
    expect(computeArcPhase(1200, 25)).toBe("closer");
    expect(computeArcPhase(1500, 25)).toBe("wrapped");
  });

  it("triggers diagnostic probes only on clean streaks up to 2 per session", () => {
    expect(
      shouldTriggerDiagnosticProbe({
        arcPhase: "frontier",
        cleanStreak: 3,
        probesUsedThisSession: 0,
      }),
    ).toBe(true);
    expect(
      shouldTriggerDiagnosticProbe({
        arcPhase: "frontier",
        cleanStreak: 3,
        probesUsedThisSession: 2,
      }),
    ).toBe(false);
    expect(
      shouldTriggerDiagnosticProbe({
        arcPhase: "warmup",
        cleanStreak: 5,
        probesUsedThisSession: 0,
      }),
    ).toBe(false);
  });

  it("schedules Boss Stage 24h after 3 consecutive solves", () => {
    const node = NODES.find((n) => n.id === "math-add-sub-bar")!;
    const now = new Date("2026-12-22T15:00:00Z");
    const res = applyCardOutcome({
      node,
      current: {
        status: "practicing",
        streak: 2,
        consecutiveFailures: 0,
        bossDueAt: null,
        gapFlag: false,
      },
      passedUnassisted: true,
      isBossAttempt: false,
      now,
    });
    expect(res.nextState.streak).toBe(3);
    expect(res.nextState.bossDueAt).toEqual(computeBossDueAt(now));
    expect(isBossStageDue(res.nextState.bossDueAt, now)).toBe(false);
    expect(
      isBossStageDue(
        res.nextState.bossDueAt,
        new Date(now.getTime() + 24 * 60 * 60 * 1000),
      ),
    ).toBe(true);
  });

  it("triggers 2-strike prerequisite step-down and flags [Prerequisite Gap]", () => {
    const node = NODES.find((n) => n.id === "math-number-line-jumps")!;
    const strike1 = applyCardOutcome({
      node,
      current: {
        status: "practicing",
        streak: 1,
        consecutiveFailures: 0,
        bossDueAt: null,
        gapFlag: false,
      },
      passedUnassisted: false,
      isBossAttempt: false,
    });
    expect(strike1.stepDownNodeId).toBeNull();
    expect(strike1.flaggedPrerequisiteGap).toBe(false);

    const strike2 = applyCardOutcome({
      node,
      current: strike1.nextState,
      passedUnassisted: false,
      isBossAttempt: false,
    });
    expect(strike2.stepDownNodeId).toBe("math-add-sub-bar");
    expect(strike2.flaggedPrerequisiteGap).toBe(true);
    expect(strike2.nextState.gapFlag).toBe(true);
  });

  it("unlocks adjacent quest map nodes when prerequisites are mastered", () => {
    const progress = new Map([
      [
        "math-add-sub-bar",
        { status: "mastered" as const, bossDueAt: null, gapFlag: false },
      ],
    ]);
    const view = buildQuestMapView(NODES, progress);
    expect(view.find((n) => n.id === "math-number-line-jumps")?.status).toBe("attempted");
    expect(view.find((n) => n.id === "math-fractions-equiv")?.status).toBe("attempted");
    expect(view.find((n) => n.id === "math-remainder-division")?.status).toBe("locked");
  });
});
