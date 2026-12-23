import { describe, expect, it } from "vitest";
import skillGraphData from "@/curriculum/skill-graph.json";
import { leaksCanonicalAnswer } from "@/eval/coach";
import type { SkillNode } from "@/lib/types";
import { pickNextRecommendedNode } from "@/session/conductor";
import { buildQuestMapView } from "@/session/quest-map";
import {
  applyCardOutcome,
  computeArcPhase,
  computeBossDueAt,
  computeNextReviewAt,
  getShieldStrength,
  isBossStageDue,
  isReviewDue,
  shouldTriggerDiagnosticProbe,
} from "@/session/state-machine";

const NODES = skillGraphData as SkillNode[];

describe("session state machine, spaced retrieval & conductor", () => {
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

  it("makes Boss Stage immediately available after 3 consecutive solves", () => {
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
    expect(isBossStageDue(res.nextState.bossDueAt, now)).toBe(true);
  });

  it("expands spaced retrieval intervals (1 -> 3 -> 7 -> 14 -> 30 days) and detects due shields", () => {
    const base = new Date("2026-12-01T12:00:00Z");
    const r1 = computeNextReviewAt(1, true, base);
    expect(r1.stabilityDays).toBe(3);
    const r2 = computeNextReviewAt(r1.stabilityDays, true, base);
    expect(r2.stabilityDays).toBe(7);
    const r3 = computeNextReviewAt(r2.stabilityDays, true, base);
    expect(r3.stabilityDays).toBe(14);
    const r4 = computeNextReviewAt(r3.stabilityDays, true, base);
    expect(r4.stabilityDays).toBe(30);
    expect(getShieldStrength(14)).toBe(4);
    expect(
      isReviewDue({ status: "mastered", nextReviewAt: r1.nextReviewAt }, base),
    ).toBe(false);
    expect(
      isReviewDue(
        { status: "mastered", nextReviewAt: r1.nextReviewAt },
        new Date(r1.nextReviewAt.getTime() + 1000),
      ),
    ).toBe(true);
  });

  it("conductor prioritizes due shield recharges during warm-up and skips mastered nodes", () => {
    const now = new Date("2026-12-23T12:00:00Z");
    const progress = new Map([
      [
        "math-add-sub-bar",
        {
          status: "mastered" as const,
          streak: 4,
          consecutiveFailures: 0,
          bossDueAt: null,
          gapFlag: false,
          stabilityDays: 3,
          nextReviewAt: new Date(now.getTime() - 3600_000),
        },
      ],
    ]);
    const rec = pickNextRecommendedNode({
      arcPhase: "warmup",
      nodes: NODES,
      progressMap: progress,
      now,
    });
    expect(rec.mode).toBe("recharge");
    expect(rec.nodeId).toBe("math-add-sub-bar");
  });

  it("catches spelled-out numbers and equivalent fractions in answer-leak guard", () => {
    expect(leaksCanonicalAnswer("The answer is twelve!", "12")).toBe(true);
    expect(leaksCanonicalAnswer("Try twenty-four", "24")).toBe(true);
    expect(leaksCanonicalAnswer("Look at 2/4 of the cells", "1/2")).toBe(true);
    expect(leaksCanonicalAnswer("Count the tens first.", "12")).toBe(false);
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
