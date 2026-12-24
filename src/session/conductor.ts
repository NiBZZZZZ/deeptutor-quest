import { gradeBandRange, type ArcPhase, type GradeBand, type SkillNode } from "@/lib/types";
import {
  isBossStageDue,
  isReviewDue,
  shouldTriggerDiagnosticProbe,
  type NodeProgressState,
} from "./state-machine";

export interface RecommendedNodeResult {
  nodeId: string;
  mode: "recharge" | "frontier" | "boss";
  reason: string;
  isDiagnosticProbe: boolean;
}

function isNodeUnlocked(
  node: SkillNode,
  progressMap: Map<string, NodeProgressState>,
  masteredIds: Set<string>,
  nodeById: Map<string, SkillNode>,
  bandMin?: number,
): boolean {
  if (progressMap.has(node.id)) return true;
  return node.prerequisite_ids.every((pid) => {
    if (masteredIds.has(pid)) return true;
    if (bandMin !== undefined) {
      const prereq = nodeById.get(pid);
      if (prereq && (prereq.grade_max ?? 5) < bandMin) return true;
    }
    return false;
  });
}

function isWithinBandOrReach(node: SkillNode, learnerBand?: GradeBand): boolean {
  if (!learnerBand) return true;
  const [bandMin, bandMax] = gradeBandRange(learnerBand);
  const gMin = node.grade_min ?? 1;
  const gMax = node.grade_max ?? 5;
  // Active band window or unlocked reach node (starts at or just above bandMax).
  if (gMax >= bandMin && gMin <= bandMax) return true;
  if (gMin > bandMax) return true;
  return false;
}

function hasMasteredDownstream(
  nodeId: string,
  nodes: SkillNode[],
  masteredIds: Set<string>,
): boolean {
  return nodes.some(
    (n) => n.prerequisite_ids.includes(nodeId) && masteredIds.has(n.id),
  );
}

export function pickNextRecommendedNode(params: {
  arcPhase: ArcPhase;
  nodes: SkillNode[];
  progressMap: Map<string, NodeProgressState>;
  recentNodeIds?: string[];
  cleanStreak?: number;
  probesUsed?: number;
  now?: Date;
  learnerBand?: GradeBand;
}): RecommendedNodeResult {
  const now = params.now ?? new Date();
  const recentNodeIds = params.recentNodeIds ?? [];
  const recentSet = new Set(recentNodeIds);
  const lastNodeId =
    recentNodeIds.length > 0 ? recentNodeIds[recentNodeIds.length - 1] : null;
  const nodeById = new Map(params.nodes.map((n) => [n.id, n]));
  const lastNode = lastNodeId ? nodeById.get(lastNodeId) ?? null : null;

  const [bandMin] = params.learnerBand
    ? gradeBandRange(params.learnerBand)
    : [undefined, undefined];

  const masteredIds = new Set<string>();
  for (const [id, state] of params.progressMap.entries()) {
    if (state.status === "mastered") masteredIds.add(id);
  }

  const bandMaxDifficulty = params.learnerBand
    ? Math.max(
        1,
        ...params.nodes
          .filter((n) => {
            const [, bMax] = gradeBandRange(params.learnerBand!);
            return (n.grade_min ?? 1) <= bMax && (n.grade_max ?? 5) >= (bandMin ?? 1);
          })
          .map((n) => n.difficulty_band),
      )
    : Number.POSITIVE_INFINITY;

  const unlockedNonMasteredAll = params.nodes.filter((node) => {
    const state = params.progressMap.get(node.id);
    if (state?.status === "mastered") return false;
    return isNodeUnlocked(node, params.progressMap, masteredIds, nodeById, bandMin);
  });

  const unlockedInBand = unlockedNonMasteredAll.filter((node) =>
    isWithinBandOrReach(node, params.learnerBand),
  );
  const unlockedNonMastered =
    unlockedInBand.length > 0 ? unlockedInBand : unlockedNonMasteredAll;

  // 1. Boss-ready unlocked non-mastered node
  const bossCandidates = unlockedNonMastered.filter((node) => {
    const state = params.progressMap.get(node.id);
    return Boolean(
      state && (state.streak >= 3 || isBossStageDue(state.bossDueAt, now)),
    );
  });
  if (bossCandidates.length > 0) {
    const picked =
      bossCandidates.find((n) => !recentSet.has(n.id)) ?? bossCandidates[0];
    return {
      nodeId: picked.id,
      mode: "boss",
      reason: "Boss Stage is ready to unlock mastery.",
      isDiagnosticProbe: false,
    };
  }

  const dueRechargeNodes = params.nodes.filter((node) => {
    const state = params.progressMap.get(node.id);
    if (!state || !isReviewDue(state, now)) return false;
    // Hierarchical Mastery Subsumption: suppress warmup recharges for trivial below-band
    // mastered nodes when a downstream node is already mastered.
    if (
      bandMin !== undefined &&
      (node.grade_max ?? 5) < bandMin &&
      hasMasteredDownstream(node.id, params.nodes, masteredIds)
    ) {
      return false;
    }
    return true;
  });

  // 2. Warmup spaced-review recharge (prefer not recently seen)
  if (params.arcPhase === "warmup" && dueRechargeNodes.length > 0) {
    const freshDue = dueRechargeNodes.find((n) => !recentSet.has(n.id));
    if (freshDue) {
      return {
        nodeId: freshDue.id,
        mode: "recharge",
        reason: "Quick memory recharge for a mastered skill.",
        isDiagnosticProbe: false,
      };
    }
  }

  // 2.5 Closer phase: prefer a familiar practiced or mastered node to end on a win
  if (params.arcPhase === "closer") {
    const familiarNodes = params.nodes.filter((node) => {
      const state = params.progressMap.get(node.id);
      return Boolean(
        state &&
          !state.gapFlag &&
          (state.status === "mastered" || state.status === "practicing"),
      );
    });
    if (familiarNodes.length > 0) {
      const freshFamiliar = familiarNodes.filter((n) => !recentSet.has(n.id));
      const pool = freshFamiliar.length > 0 ? freshFamiliar : familiarNodes;
      const sorted = [...pool].sort((a, b) => {
        const aMastered =
          params.progressMap.get(a.id)?.status === "mastered" ? 0 : 1;
        const bMastered =
          params.progressMap.get(b.id)?.status === "mastered" ? 0 : 1;
        if (aMastered !== bMastered) return aMastered - bMastered;
        return a.difficulty_band - b.difficulty_band;
      });
      const picked = sorted[0];
      return {
        nodeId: picked.id,
        mode: "recharge",
        reason: "Finishing strong with a familiar skill you already know well.",
        isDiagnosticProbe: false,
      };
    }
  }

  // 3. Diagnostic probe on clean streak inside frontier phase (capped at bandMaxDifficulty + 1)
  if (
    shouldTriggerDiagnosticProbe({
      arcPhase: params.arcPhase,
      cleanStreak: params.cleanStreak ?? 0,
      probesUsedThisSession: params.probesUsed ?? 0,
    }) &&
    unlockedNonMastered.length > 0
  ) {
    const cappedPool = unlockedNonMastered.filter(
      (n) => n.difficulty_band <= bandMaxDifficulty + 1,
    );
    const eligiblePool = cappedPool.length > 0 ? cappedPool : unlockedNonMastered;
    const probePool = eligiblePool.filter((n) => !recentSet.has(n.id));
    const candidates = probePool.length > 0 ? probePool : eligiblePool;
    const sorted = [...candidates].sort((a, b) => {
      const bandDiff = b.difficulty_band - a.difficulty_band;
      if (bandDiff !== 0) return bandDiff;
      const aDiffDomain = lastNode && a.domain_tag !== lastNode.domain_tag ? 1 : 0;
      const bDiffDomain = lastNode && b.domain_tag !== lastNode.domain_tag ? 1 : 0;
      return bDiffDomain - aDiffDomain;
    });
    const picked = sorted[0];
    return {
      nodeId: picked.id,
      mode: "frontier",
      reason: "Diagnostic probe on a higher-band skill after a clean streak.",
      isDiagnosticProbe: true,
    };
  }

  // 4. Frontier node preferring gapFlag > practicing > unstarted, avoiding recent repeats
  if (unlockedNonMastered.length > 0) {
    const fresh = unlockedNonMastered.filter((n) => !recentSet.has(n.id));
    const candidates = fresh.length > 0 ? fresh : unlockedNonMastered;

    const priorityRank = (node: SkillNode): number => {
      const state = params.progressMap.get(node.id);
      if (state?.gapFlag) return 0;
      if (state?.status === "practicing") return 1;
      return 2;
    };

    const sorted = [...candidates].sort((a, b) => {
      const rankDiff = priorityRank(a) - priorityRank(b);
      if (rankDiff !== 0) return rankDiff;
      const aDiffDomain = lastNode && a.domain_tag !== lastNode.domain_tag ? 1 : 0;
      const bDiffDomain = lastNode && b.domain_tag !== lastNode.domain_tag ? 1 : 0;
      if (aDiffDomain !== bDiffDomain) return bDiffDomain - aDiffDomain;
      return a.difficulty_band - b.difficulty_band;
    });

    const picked = sorted[0];
    const pickedState = params.progressMap.get(picked.id);
    const reason = pickedState?.gapFlag
      ? "Rebuilding a flagged prerequisite skill."
      : pickedState?.status === "practicing"
        ? "Continuing an active skill in progress."
        : "Exploring the next unlocked skill on the quest map.";

    return {
      nodeId: picked.id,
      mode: "frontier",
      reason,
      isDiagnosticProbe: false,
    };
  }

  // 5. Fallback: any due recharge, else highest-band mastered node
  if (dueRechargeNodes.length > 0) {
    const sortedDue = [...dueRechargeNodes].sort((a, b) => {
      const aTime =
        params.progressMap.get(a.id)?.nextReviewAt?.getTime() ??
        Number.MAX_SAFE_INTEGER;
      const bTime =
        params.progressMap.get(b.id)?.nextReviewAt?.getTime() ??
        Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });
    const picked = sortedDue[0];
    return {
      nodeId: picked.id,
      mode: "recharge",
      reason: "Recharging the oldest due mastered skill.",
      isDiagnosticProbe: false,
    };
  }

  const masteredNodes = params.nodes.filter((n) => masteredIds.has(n.id));
  if (masteredNodes.length > 0) {
    const sortedMastered = [...masteredNodes].sort((a, b) => {
      const bandDiff = b.difficulty_band - a.difficulty_band;
      if (bandDiff !== 0) return bandDiff;
      const aFresh = !recentSet.has(a.id) ? 1 : 0;
      const bFresh = !recentSet.has(b.id) ? 1 : 0;
      return bFresh - aFresh;
    });
    return {
      nodeId: sortedMastered[0].id,
      mode: "frontier",
      reason: "Reviewing your highest-band mastered skill.",
      isDiagnosticProbe: false,
    };
  }

  return {
    nodeId: params.nodes[0]?.id ?? "",
    mode: "frontier",
    reason: "Starting from the first available skill.",
    isDiagnosticProbe: false,
  };
}
