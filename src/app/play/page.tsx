"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CampaignBanner } from "@/components/CampaignBanner";
import { GuardianBossBanner } from "@/components/GuardianBossBanner";
import { PuzzleStudioModal } from "@/components/PuzzleStudioModal";
import { QuestMap } from "@/components/QuestMap";
import { TrophyCaseModal } from "@/components/TrophyCaseModal";
import { RubricChecklist } from "@/components/track-b/RubricChecklist";
import { ScaffoldedResponse } from "@/components/track-b/ScaffoldedResponse";
import { PushToTalkInput } from "@/components/voice/PushToTalkInput";
import { TeachMeSheet } from "@/components/lesson/TeachMeSheet";
import { ReadAloudButton } from "@/components/voice/ReadAloudButton";
import { ScratchpadCanvas } from "@/components/widgets/ScratchpadCanvas";
import { TrackAWidgetRenderer } from "@/components/widgets/TrackAWidgetRenderer";
import { VisualWalkthrough } from "@/components/widgets/VisualWalkthrough";
import { getAllSkillNodes } from "@/curriculum/registry";
import { SKIN_LEXICON, THEMES } from "@/curriculum/themes";
import { buildCardReadAloudText } from "@/lib/read-aloud-text";
import {
  getExtraWrittenWidgetPrompt,
  isFiniteChoiceCard,
  widgetHasDedicatedInput,
  widgetIsTapOnly,
} from "@/lib/widget-helpers";
import {
  ageBandToGradeBand,
  gradeBandToDefaultSkin,
  type ChildProfile,
  type InputMode,
  type SkillNode,
  type TrackBCard,
  type TrackBRubricResult,
  type WidgetPayload,
} from "@/lib/types";
import { buildQuestMapView, type QuestMapNodeView } from "@/session/quest-map";
import { getRankForXp } from "@/session/ranks";

const MathKeypad = dynamic(
  () => import("@/components/widgets/MathKeypad").then((m) => m.MathKeypad),
  { ssr: false },
);

const NODES = getAllSkillNodes();
const TOTAL_BOSS_SHIELDS = 3;

const REFLECTION_CHIPS = [
  "Skipped a step",
  "Mixed up + / −",
  "Rushed without checking",
];

interface ActiveCardResponse {
  track: "A" | "B";
  card_mode?: string;
  node: SkillNode;
  card_seed: string;
  prompt?: string;
  widget?: WidgetPayload;
  card?: TrackBCard;
  recommended_mode?: "recharge" | "frontier" | "boss";
  recommended_reason?: string;
  boss_shield_index?: 1 | 2 | 3;
  is_fresh_ai?: boolean;
  should_offer_lesson?: boolean;
  anti_guess_policy?: "choice_reveal" | "retry" | "standard";
  streak_target?: number;
  min_think_ms?: number;
}

interface NodeProgressSummary {
  status: "attempted" | "practicing" | "mastered";
  streak: number;
  boss_ready: boolean;
  gap_flag: boolean;
}

interface PlacementCard {
  node_id: string;
  title: string;
  domain_tag: string;
  track: "A" | "B";
  card_seed: string;
  prompt: string;
  widget?: WidgetPayload;
  card?: TrackBCard;
}

interface PlacementSummary {
  score: number;
  total: number;
  unlocked_nodes: Array<{ id: string; title: string }>;
  mastered_nodes: string[];
}

interface MissionRow {
  id: string;
  prompt: string;
  status: string;
}

interface SiblingChallengeRow {
  id: string;
  node_id: string;
  card_seed: string;
  from_display_name?: string;
  from_avatar?: string;
}

export default function PlayPage() {
  const [sessionId, setSessionId] = useState<string>("dev-session-1");
  const [mapNodes, setMapNodes] = useState<QuestMapNodeView[]>(() =>
    buildQuestMapView(NODES, new Map()),
  );
  const [recommendedNodeId, setRecommendedNodeId] = useState<string | null>(null);
  const [recommendedReason, setRecommendedReason] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"play" | "map">("play");
  const [activeNodeId, setActiveNodeId] = useState<string>(NODES[0].id);
  const [activeCard, setActiveCard] = useState<ActiveCardResponse | null>(null);
  const [activeMode, setActiveMode] = useState<"solve" | "teach_rookie" | "recharge">("solve");
  const [answer, setAnswer] = useState("");
  const [confidence, setConfidence] = useState<1 | 2 | 3 | undefined>(undefined);
  const [reflectionTag, setReflectionTag] = useState<string | undefined>(undefined);
  const [hintCount, setHintCount] = useState<0 | 1 | 2>(0);
  const [attemptCount, setAttemptCount] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [rubricResult, setRubricResult] = useState<TrackBRubricResult | null>(null);
  const [walkthroughSteps, setWalkthroughSteps] = useState<string[]>([]);
  const [canonicalAnswer, setCanonicalAnswer] = useState<string | undefined>(undefined);
  const [walkthroughChecked, setWalkthroughChecked] = useState(false);
  const [solved, setSolved] = useState(false);
  const [walkthrough, setWalkthrough] = useState(false);
  const [choiceReveal, setChoiceReveal] = useState<{
    pickedAnswer?: string;
    whyClue?: string;
    rushed?: boolean;
  } | null>(null);
  const [rushCooldownUntil, setRushCooldownUntil] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [isBossAttempt, setIsBossAttempt] = useState(false);
  const [bossTargetNodeId, setBossTargetNodeId] = useState<string | null>(null);
  const [bossShields, setBossShields] = useState<number>(TOTAL_BOSS_SHIELDS);
  const [bossDefeated, setBossDefeated] = useState(false);
  const [bossBlocked, setBossBlocked] = useState(false);

  // Debate Arena state
  const [steelmanCleared, setSteelmanCleared] = useState(false);
  const [debateRound, setDebateRound] = useState<1 | 2>(1);
  const [debateObjection, setDebateObjection] = useState<string | null>(null);

  // Progression & UI feedback
  const [lastXpEarned, setLastXpEarned] = useState<number>(0);
  const lastWrongAtRef = useRef<number>(0);
  const loadSeqRef = useRef(0);
  const seenSeedsRef = useRef<string[]>([]);
  const cardLoadedAtRef = useRef<number>(Date.now());
  const nextActionBtnRef = useRef<HTMLButtonElement | null>(null);
  const resolvedAtRef = useRef<number>(0);
  const [cardError, setCardError] = useState<string | null>(null);
  const [rushNudge, setRushNudge] = useState<string | null>(null);
  const [rankUpBanner, setRankUpBanner] = useState<string | null>(null);
  const [sessionSolvedCount, setSessionSolvedCount] = useState<number>(0);
  const [sessionXpCount, setSessionXpCount] = useState<number>(0);
  const [nodeProgress, setNodeProgress] = useState<NodeProgressSummary | null>(null);
  const [newlyUnlocked, setNewlyUnlocked] = useState<Array<{ id: string; title: string }>>([]);
  const [stepDownNodeId, setStepDownNodeId] = useState<string | null>(null);
  const [wrapped, setWrapped] = useState(false);
  const [activeSeconds, setActiveSeconds] = useState(0);
  const [maxMinutes, setMaxMinutes] = useState(25);
  const [arcPhase, setArcPhase] = useState<"warmup" | "frontier" | "closer" | "wrapped">(
    "warmup",
  );
  const [authState, setAuthState] = useState<"loading" | "unpaired" | "locked" | "ready">(
    "loading",
  );
  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [activeChild, setActiveChild] = useState<ChildProfile | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  // Missions & sibling challenges
  const [missions, setMissions] = useState<MissionRow[]>([]);
  const [challenges, setChallenges] = useState<SiblingChallengeRow[]>([]);
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);
  const [challengeSentMsg, setChallengeSentMsg] = useState<string | null>(null);

  // Studio, Trophy Case, Story Campaign & Blind Gauntlet
  const [showStudio, setShowStudio] = useState(false);
  const [showTrophies, setShowTrophies] = useState(false);
  const [showTeachMe, setShowTeachMe] = useState(false);
  const [teachMeUseCurrent, setTeachMeUseCurrent] = useState(false);
  const [dismissedLessonNodes, setDismissedLessonNodes] = useState<string[]>([]);
  const [returnToNodeBreadcrumb, setReturnToNodeBreadcrumb] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [campaignData, setCampaignData] = useState<{
    campaign: {
      id: string;
      title: string;
      theme: string;
      chapters: Array<{
        chapter: number;
        title: string;
        intro: string;
        cliffhanger: string;
        eligible_node_ids: string[];
      }>;
    };
    progress: { current_chapter: number; chapters_completed: number };
  } | null>(null);
  const [gauntletActive, setGauntletActive] = useState(false);
  const [gauntletDomains, setGauntletDomains] = useState<string[]>([]);
  const [gauntletScore, setGauntletScore] = useState(0);
  const [gauntletSummary, setGauntletSummary] = useState<{
    score: number;
    domains: string[];
    xp_awarded: number;
    already_claimed_today: boolean;
  } | null>(null);

  async function loadCampaign() {
    try {
      const res = await fetch("/api/campaigns");
      if (!res.ok) return;
      const data = await res.json();
      if (data?.campaign && data?.progress) {
        setCampaignData({
          campaign: data.campaign,
          progress: {
            current_chapter: data.progress.current_chapter ?? 1,
            chapters_completed:
              data.progress.chapters_completed ?? data.progress.completed_chapters ?? 0,
          },
        });
      }
    } catch {
      // Optional campaign layer.
    }
  }

  async function startGauntlet() {
    const seq = ++loadSeqRef.current;
    setGauntletActive(true);
    setGauntletDomains([]);
    setGauntletScore(0);
    setGauntletSummary(null);
    setViewMode("play");
    setCardError(null);
    setIsBossAttempt(false);
    setActiveMode("solve");
    setBossBlocked(false);
    setBossTargetNodeId(null);
    setBossDefeated(false);
    setBossShields(TOTAL_BOSS_SHIELDS);
    setNodeProgress(null);
    setRushNudge(null);
    setSolved(false);
    setFeedback(null);
    setRubricResult(null);
    setWalkthrough(false);
    setWalkthroughSteps([]);
    setCanonicalAnswer(undefined);
    setHintCount(0);
    setAttemptCount(0);
    setConfidence(undefined);
    setSteelmanCleared(false);
    setDebateRound(1);
    setDebateObjection(null);
    setAnswer("");
    try {
      const res = await fetch("/api/session/next-card?mode=gauntlet");
      if (seq !== loadSeqRef.current) return;
      if (!res.ok) {
        setCardError("Couldn't load the next problem. Tap Try Again.");
        setGauntletActive(false);
        return;
      }
      const data = (await res.json()) as ActiveCardResponse;
      if (seq !== loadSeqRef.current) return;
      setActiveCard(data);
      setActiveNodeId(data.node.id);
      cardLoadedAtRef.current = Date.now();
      if (data.card_seed && !seenSeedsRef.current.includes(data.card_seed)) {
        seenSeedsRef.current = [...seenSeedsRef.current.slice(-29), data.card_seed];
      }
    } catch {
      if (seq === loadSeqRef.current) {
        setCardError("Couldn't load the next problem. Tap Try Again.");
        setGauntletActive(false);
      }
    }
  }

  // Placement quest state
  const [showPlacement, setShowPlacement] = useState(false);
  const [placementCards, setPlacementCards] = useState<PlacementCard[]>([]);
  const [placementIdx, setPlacementIdx] = useState(0);
  const [placementAnswers, setPlacementAnswers] = useState<
    Array<{ node_id: string; card_seed: string; answer: string }>
  >([]);
  const [placementCurrentAnswer, setPlacementCurrentAnswer] = useState("");
  const [placementBusy, setPlacementBusy] = useState(false);
  const [placementSummary, setPlacementSummary] = useState<PlacementSummary | null>(null);

  async function loadMissions() {
    void loadCampaign();
    try {
      const res = await fetch("/api/missions");
      if (!res.ok) return;
      const data = (await res.json()) as {
        missions?: MissionRow[];
        challenges?: SiblingChallengeRow[];
      };
      setMissions(data.missions ?? []);
      setChallenges(data.challenges ?? []);
    } catch {
      // Optional social/IRL layer.
    }
  }

  async function loadCard(
    nodeId: string,
    opts?: {
      bossMode?: boolean;
      bossShieldIndex?: 1 | 2 | 3;
      mode?: "solve" | "teach_rookie" | "recharge";
      prevSeed?: string;
      cardSeed?: string;
      challengeId?: string;
      preserveReflectionTag?: boolean;
      resetShields?: boolean;
      forceSwap?: boolean;
      mapNodesOverride?: QuestMapNodeView[];
    },
  ) {
    const seq = ++loadSeqRef.current;
    const bossMode = opts?.bossMode ?? false;
    const mode = opts?.mode ?? "solve";
    const resetShields = opts?.resetShields ?? true;

    setGauntletActive(false);
    setCardError(null);
    setActiveNodeId(nodeId);
    setViewMode("play");
    setAnswer("");
    setConfidence(undefined);
    if (!opts?.preserveReflectionTag) {
      setReflectionTag(undefined);
    }
    setHintCount(0);
    setAttemptCount(0);
    setFeedback(null);
    setRubricResult(null);
    setWalkthroughSteps([]);
    setCanonicalAnswer(undefined);
    setWalkthroughChecked(false);
    setSolved(false);
    setWalkthrough(false);
    setChoiceReveal(null);
    setRushCooldownUntil(0);
    setBossBlocked(false);
    setRushNudge(null);
    setChallengeSentMsg(null);
    setActiveChallengeId(opts?.challengeId ?? null);
    setSteelmanCleared(false);
    setDebateRound(1);
    setDebateObjection(null);
    setActiveMode(bossMode ? "solve" : mode);
    setIsBossAttempt(bossMode);

    if (bossMode && resetShields) {
      setBossTargetNodeId(nodeId);
      setBossShields(TOTAL_BOSS_SHIELDS);
      setBossDefeated(false);
    } else if (!bossMode) {
      setBossTargetNodeId(null);
      setBossDefeated(false);
    }
    setLastXpEarned(0);
    setNewlyUnlocked([]);
    setStepDownNodeId(null);

    const sourceMapNodes = opts?.mapNodesOverride ?? mapNodes;
    const mapEntry = sourceMapNodes.find((n) => n.id === nodeId);
    if (mapEntry && mapEntry.status !== "locked") {
      setNodeProgress({
        status: mapEntry.status,
        streak: mapEntry.streak,
        boss_ready: mapEntry.bossReady,
        gap_flag: mapEntry.gapFlag,
      });
    } else {
      setNodeProgress(null);
    }

    const query = new URLSearchParams({ node_id: nodeId });
    if (opts?.cardSeed) query.set("card_seed", opts.cardSeed);
    if (opts?.prevSeed) query.set("prev_seed", opts.prevSeed);
    if (opts?.forceSwap) query.set("force_swap", "true");
    if (seenSeedsRef.current.length > 0) {
      query.set("exclude_seeds", seenSeedsRef.current.slice(-30).join(","));
    }
    if (mode === "teach_rookie") {
      query.set("mode", "rookie");
    } else if (bossMode) {
      const shieldIdx = opts?.bossShieldIndex ?? (resetShields ? 1 : ((TOTAL_BOSS_SHIELDS - bossShields + 1) as 1 | 2 | 3));
      query.set("boss", "true");
      query.set("boss_shield", String(Math.min(3, Math.max(1, shieldIdx))));
    } else if (mapEntry && mapEntry.status === "mastered" && mode !== "recharge") {
      query.set("tier", mapEntry.streak >= 6 ? "3" : "2");
    }

    try {
      const res = await fetch(`/api/session/next-card?${query.toString()}`);
      if (seq !== loadSeqRef.current) return;
      if (!res.ok) {
        setCardError("Couldn't load the next problem. Tap Try Again.");
        return;
      }
      const data = (await res.json()) as ActiveCardResponse;
      if (seq !== loadSeqRef.current) return;
      setActiveCard(data);
      cardLoadedAtRef.current = Date.now();
      if (data.card_seed && !seenSeedsRef.current.includes(data.card_seed)) {
        seenSeedsRef.current = [...seenSeedsRef.current.slice(-29), data.card_seed];
      }
      if (data.card_mode === "teach_rookie") setActiveMode("teach_rookie");
    } catch {
      if (seq === loadSeqRef.current) {
        setCardError("Couldn't load the next problem. Tap Try Again.");
      }
    }
  }

  function startSession(childProfile?: ChildProfile | null) {
    setSessionSolvedCount(0);
    setSessionXpCount(0);
    setRankUpBanner(null);
    void loadMissions();

    fetch("/api/session/start", { method: "POST" })
      .then((res) => res.json())
      .then(
        (data: {
          session_id?: string;
          status?: string;
          quest_map?: QuestMapNodeView[];
          active_seconds?: number;
          max_minutes?: number;
          arc_phase?: "warmup" | "frontier" | "closer" | "wrapped";
          recommended_node_id?: string;
          recommended_mode?: "recharge" | "frontier" | "boss";
          recommended_reason?: string;
        }) => {
          if (data.status === "wrapped") {
            setWrapped(true);
            return;
          }
          if (data.session_id) setSessionId(data.session_id);
          if (data.quest_map) setMapNodes(data.quest_map);
          if (typeof data.active_seconds === "number") setActiveSeconds(data.active_seconds);
          if (typeof data.max_minutes === "number") setMaxMinutes(data.max_minutes);
          if (data.arc_phase) setArcPhase(data.arc_phase);
          if (data.recommended_node_id) {
            setRecommendedNodeId(data.recommended_node_id);
            setRecommendedReason(data.recommended_reason ?? null);
            void loadCard(data.recommended_node_id, {
              bossMode: data.recommended_mode === "boss",
              bossShieldIndex: data.recommended_mode === "boss" ? 1 : undefined,
              mode: data.recommended_mode === "recharge" ? "recharge" : "solve",
              mapNodesOverride: data.quest_map,
            });
          } else {
            void loadCard(NODES[0].id);
          }
        },
      )
      .catch(() => {
        void loadCard(NODES[0].id);
      });

    if (childProfile && !childProfile.placement_completed) {
      fetch("/api/session/placement")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { cards?: PlacementCard[] } | null) => {
          if (data?.cards && data.cards.length > 0) {
            setPlacementCards(data.cards);
            setPlacementIdx(0);
            setPlacementAnswers([]);
            setPlacementCurrentAnswer("");
            setPlacementSummary(null);
            setShowPlacement(true);
          }
        })
        .catch(() => {
          // Optional diagnostic.
        });
    }
  }

  useEffect(() => {
    fetch("/api/child/status")
      .then((res) => (res.ok ? res.json() : { paired: false, unlocked: false }))
      .then(
        (status: {
          paired?: boolean;
          unlocked?: boolean;
          children?: ChildProfile[];
          active_child?: ChildProfile | null;
        }) => {
          if (status.children) {
            setChildren(status.children);
            if (status.children.length > 0) {
              setSelectedChildId(status.active_child?.id ?? status.children[0].id);
            }
          }
          if (!status.paired) {
            setAuthState("unpaired");
            return;
          }
          if (!status.unlocked) {
            setAuthState("locked");
            return;
          }
          const profile = status.active_child ?? status.children?.[0] ?? null;
          setActiveChild(profile);
          setAuthState("ready");
          startSession(profile);
        },
      )
      .catch(() => setAuthState("unpaired"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (authState !== "ready" || wrapped) return;
    const tick = setInterval(() => {
      if (document.visibilityState === "visible") {
        setActiveSeconds((s) => s + 1);
      }
    }, 1000);
    const beat = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/session/heartbeat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, delta_seconds: 30 }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            data: {
              active_seconds?: number;
              max_minutes?: number;
              arc_phase?: "warmup" | "frontier" | "closer" | "wrapped";
              wrapped?: boolean;
            } | null,
          ) => {
            if (!data) return;
            if (typeof data.active_seconds === "number") setActiveSeconds(data.active_seconds);
            if (typeof data.max_minutes === "number") setMaxMinutes(data.max_minutes);
            if (data.arc_phase) setArcPhase(data.arc_phase);
            if (data.wrapped) setWrapped(true);
          },
        )
        .catch(() => {
          // Ignore transient network issues.
        });
    }, 30_000);
    return () => {
      clearInterval(tick);
      clearInterval(beat);
    };
  }, [authState, wrapped, sessionId]);

  async function submitPin(pin: string) {
    if (!/^\d{4}$/.test(pin)) return;
    setPinError(null);
    const res = await fetch("/api/child/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pin,
        child_id: selectedChildId ?? undefined,
      }),
    });
    const data = (await res.json()) as {
      unlocked?: boolean;
      error?: string;
      active_child?: ChildProfile | null;
    };
    if (!res.ok || !data.unlocked) {
      setPinError(data.error ?? "Incorrect PIN");
      setPinInput("");
      return;
    }
    const profile = data.active_child ?? children.find((c) => c.id === selectedChildId) ?? null;
    setActiveChild(profile);
    setPinInput("");
    setWrapped(false);
    setAuthState("ready");
    startSession(profile);
  }

  async function handleSwitchKid() {
    loadSeqRef.current += 1;
    seenSeedsRef.current = [];
    lastWrongAtRef.current = 0;
    await fetch("/api/child/lock", { method: "POST" });
    setActiveChild(null);
    setActiveCard(null);
    setAnswer("");
    setFeedback(null);
    setRubricResult(null);
    setSolved(false);
    setWalkthrough(false);
    setChoiceReveal(null);
    setWalkthroughSteps([]);
    setCanonicalAnswer(undefined);
    setWalkthroughChecked(false);
    setRushNudge(null);
    setRushCooldownUntil(0);
    setCardError(null);
    setRankUpBanner(null);
    setHintCount(0);
    setAttemptCount(0);
    setConfidence(undefined);
    setReflectionTag(undefined);
    setIsBossAttempt(false);
    setBossTargetNodeId(null);
    setBossShields(TOTAL_BOSS_SHIELDS);
    setBossDefeated(false);
    setBossBlocked(false);
    setGauntletActive(false);
    setGauntletDomains([]);
    setGauntletScore(0);
    setGauntletSummary(null);
    setSteelmanCleared(false);
    setDebateRound(1);
    setDebateObjection(null);
    setShowStudio(false);
    setShowTrophies(false);
    setActiveChallengeId(null);
    setChallengeSentMsg(null);
    setShowPlacement(false);
    setPlacementSummary(null);
    setWrapped(false);
    setPinInput("");
    setPinError(null);
    setAuthState("locked");
  }

  async function handleSkipPlacement() {
    setPlacementBusy(true);
    try {
      const res = await fetch("/api/session/placement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skip: true }),
      });
      if (res.ok) {
        setActiveChild((prev) => (prev ? { ...prev, placement_completed: true } : prev));
      }
      setShowPlacement(false);
      setViewMode("map");
    } finally {
      setPlacementBusy(false);
    }
  }

  async function handleNextPlacementCard() {
    const card = placementCards[placementIdx];
    if (!card || !placementCurrentAnswer.trim()) return;
    const nextAnswers = [
      ...placementAnswers,
      { node_id: card.node_id, card_seed: card.card_seed, answer: placementCurrentAnswer },
    ];
    setPlacementAnswers(nextAnswers);
    setPlacementCurrentAnswer("");

    if (placementIdx + 1 < placementCards.length) {
      setPlacementIdx((i) => i + 1);
      return;
    }

    setPlacementBusy(true);
    try {
      const res = await fetch("/api/session/placement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: nextAnswers }),
      });
      const data = (await res.json()) as {
        score?: number;
        total?: number;
        mastered_nodes?: string[];
        unlocked_nodes?: Array<{ id: string; title: string }>;
        xp?: number;
        quest_map?: QuestMapNodeView[];
      };
      if (data.quest_map) setMapNodes(data.quest_map);
      setActiveChild((prev) =>
        prev
          ? {
              ...prev,
              placement_completed: true,
              xp: typeof data.xp === "number" ? data.xp : prev.xp + 20,
            }
          : prev,
      );
      setPlacementSummary({
        score: data.score ?? 0,
        total: data.total ?? placementCards.length,
        mastered_nodes: data.mastered_nodes ?? [],
        unlocked_nodes: data.unlocked_nodes ?? [],
      });
    } finally {
      setPlacementBusy(false);
    }
  }

  async function requestHint() {
    if (!activeCard || submitting || solved || isBossAttempt || gauntletActive || hintCount >= 2) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/tutor/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          node_id: activeCard.node.id,
          card_seed: activeCard.card_seed,
          idempotency_key: `${sessionId}:${activeCard.card_seed}:hint:${Date.now()}`,
          answer,
          input_mode: "text",
          hint_count: hintCount,
          request_hint: true,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        reply?: string;
        hint_count?: 0 | 1 | 2;
      };
      setFeedback(data.reply ?? "Try breaking the problem into one smaller step.");
      if (data.hint_count !== undefined) setHintCount(data.hint_count);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitAnswer(value: string, mode: InputMode) {
    if (!activeCard || !value.trim() || submitting || solved || walkthrough) return;
    if (rushCooldownUntil > Date.now()) {
      const secs = Math.ceil((rushCooldownUntil - Date.now()) / 1000);
      setRushNudge(`Take a quick breath! Try again in ${secs}s.`);
      return;
    }
    const elapsedMs = Math.max(0, Date.now() - cardLoadedAtRef.current);
    setSubmitting(true);
    setAttemptCount((c) => c + 1);
    try {
      const minThink = activeCard.min_think_ms ?? 0;
      if (minThink > 0 && elapsedMs < minThink && activeCard.anti_guess_policy === "choice_reveal") {
        await new Promise((r) => setTimeout(r, Math.min(800, minThink - elapsedMs)));
      }
      const prevRankLevel = getRankForXp(
        activeChild?.xp ?? 0,
        activeChild?.theme ?? "anime_guild",
      ).level;
      const currentShieldIndex = isBossAttempt
        ? (Math.min(3, Math.max(1, TOTAL_BOSS_SHIELDS - bossShields + 1)) as 1 | 2 | 3)
        : undefined;
      const isDebateMode = activeCard.track === "B" && activeCard.card?.card_mode === "debate_spar";

      const res = await fetch("/api/tutor/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          node_id: activeCard.node.id,
          card_seed: activeCard.card_seed,
          idempotency_key: `${sessionId}:${activeCard.card_seed}:${Date.now()}`,
          answer: value,
          input_mode: mode,
          hint_count: hintCount,
          response_time_ms: elapsedMs,
          is_boss_attempt: isBossAttempt,
          boss_shield_index: currentShieldIndex,
          ...(isBossAttempt && !gauntletActive && bossTargetNodeId
            ? { boss_target_node_id: bossTargetNodeId }
            : {}),
          confidence,
          reflection_tag: reflectionTag,
          card_mode: gauntletActive ? "gauntlet" : activeMode,
          ...(isDebateMode && steelmanCleared ? { debate_round: debateRound } : {}),
          ...(isDebateMode && steelmanCleared && debateRound === 2 && debateObjection
            ? { prior_objection: debateObjection }
            : {}),
        }),
      });
      if (reflectionTag) setReflectionTag(undefined);
      const data = (await res.json()) as {
        error?: string;
        reply?: string;
        hint_count?: 0 | 1 | 2;
        correct?: boolean;
        walkthrough?: boolean;
        boss_failed?: boolean;
        steelman_passed?: boolean;
        debate_objection?: string;
        canonical_answer?: string;
        walkthrough_steps?: string[];
        rubric?: TrackBRubricResult;
        xp_earned?: number;
        total_xp?: number;
        node_progress?: NodeProgressSummary;
        step_down_node_id?: string | null;
        newly_unlocked_nodes?: Array<{ id: string; title: string }>;
        quest_map?: QuestMapNodeView[];
      };

      if (!res.ok) {
        if (
          res.status === 410 ||
          res.status === 409 ||
          (data as { swap_required?: boolean }).swap_required
        ) {
          void loadCard(activeCard.node.id, {
            mode: activeMode,
            prevSeed: activeCard.card_seed,
            forceSwap: true,
          });
          return;
        }
        setFeedback(
          data.error ?? "Something went wrong checking your answer. Please try again.",
        );
        return;
      }

      if (isDebateMode && data.debate_objection) {
        setFeedback(null);
      } else {
        setFeedback(data.reply ?? "Checked.");
      }
      setRubricResult(data.rubric ?? null);
      if (data.quest_map) setMapNodes(data.quest_map);
      if (data.node_progress) setNodeProgress(data.node_progress);
      if (data.newly_unlocked_nodes) setNewlyUnlocked(data.newly_unlocked_nodes);
      if (data.step_down_node_id) setStepDownNodeId(data.step_down_node_id);

      const gained = typeof data.xp_earned === "number" ? data.xp_earned : 0;
      setLastXpEarned(gained);
      if (gained > 0) setSessionXpCount((x) => x + gained);

      const nextXp =
        typeof data.total_xp === "number"
          ? data.total_xp
          : (activeChild?.xp ?? 0) + gained;
      if (activeChild) {
        setActiveChild({ ...activeChild, xp: nextXp });
        const nextRank = getRankForXp(nextXp, activeChild.theme);
        if (nextRank.level > prevRankLevel) {
          setRankUpBanner(`Level Up! You reached ${nextRank.title}!`);
        }
      }

      // Debate Arena step transitions
      if (isDebateMode && data.steelman_passed) {
        setSteelmanCleared(true);
        setDebateRound(1);
        setAnswer("");
        return;
      }

      if (isDebateMode && data.debate_objection) {
        setDebateObjection(data.debate_objection);
        setDebateRound(2);
        setAnswer("");
        return;
      }

      const ext = data as {
        choice_reveal?: boolean;
        swap_required?: boolean;
        why_clue?: string;
        picked_answer?: string;
        rushed?: boolean;
      };
      if (ext.rushed) {
        setRushCooldownUntil(Date.now() + 5000);
        setRushNudge("Take 5 seconds to read the clue before trying again!");
      }
      if (ext.choice_reveal || ext.swap_required) {
        setWalkthrough(true);
        setWalkthroughChecked(true);
        setCanonicalAnswer(data.canonical_answer);
        setWalkthroughSteps(data.walkthrough_steps ?? []);
        setChoiceReveal({
          pickedAnswer: ext.picked_answer ?? value,
          whyClue: ext.why_clue ?? data.reply,
          rushed: Boolean(ext.rushed),
        });
        setFeedback(ext.why_clue ?? data.reply ?? "Let's check the clue together.");
        setHintCount(1);
        return;
      }

      if (data.correct) {
        setRushNudge(null);
        lastWrongAtRef.current = 0;
        if (gauntletActive) {
          const nextScore = gauntletScore + 1;
          const nextDomains = [...gauntletDomains, activeCard.node.domain_tag];
          setGauntletScore(nextScore);
          setGauntletDomains(nextDomains);
          if (nextDomains.length < 3) {
            const nextRes = await fetch(
              `/api/session/next-card?mode=gauntlet&exclude_domains=${encodeURIComponent(nextDomains.join(","))}`,
            );
            if (nextRes.ok) {
              const nextData = (await nextRes.json()) as ActiveCardResponse;
              setActiveCard(nextData);
              setActiveNodeId(nextData.node.id);
              setAnswer("");
              setFeedback(null);
              setRubricResult(null);
              setSolved(false);
              setWalkthrough(false);
              setWalkthroughSteps([]);
              setCanonicalAnswer(undefined);
              setHintCount(0);
              setAttemptCount(0);
              setConfidence(undefined);
              setSteelmanCleared(false);
              setDebateRound(1);
              setDebateObjection(null);
              setIsBossAttempt(false);
              setActiveMode("solve");
              setBossBlocked(false);
              setRushNudge(null);
              return;
            }
          } else {
            const gRes = await fetch("/api/gauntlet", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ domains: nextDomains, score: nextScore }),
            });
            const gData = gRes.ok
              ? ((await gRes.json()) as {
                  xp_awarded?: number;
                  already_claimed_today?: boolean;
                })
              : {};
            const gXp = gData.xp_awarded ?? 0;
            if (gXp > 0) {
              setSessionXpCount((x) => x + gXp);
              setActiveChild((prev) => (prev ? { ...prev, xp: prev.xp + gXp } : prev));
            }
            setSolved(true);
            setFeedback(null);
            setGauntletSummary({
              score: nextScore,
              domains: nextDomains,
              xp_awarded: gXp,
              already_claimed_today: Boolean(gData.already_claimed_today),
            });
            return;
          }
        }
        setSolved(true);
        setWalkthrough(false);
        setBossBlocked(false);
        setHintCount(0);
        setSessionSolvedCount((c) => c + 1);
        if (!gauntletActive && campaignData) {
          const chNum = campaignData.progress.current_chapter;
          const ch = campaignData.campaign.chapters.find((c) => c.chapter === chNum);
          if (ch && ch.eligible_node_ids.includes(activeCard.node.id)) {
            fetch("/api/campaigns", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                campaign_id: campaignData.campaign.id,
                chapter: chNum,
                node_id: activeCard.node.id,
              }),
            })
              .then((r) => (r.ok ? r.json() : null))
              .then(
                (cData: {
                  progress?: { current_chapter?: number; chapters_completed?: number };
                  xp_awarded?: number;
                } | null) => {
                  if (cData?.progress) {
                    setCampaignData((prev) =>
                      prev
                        ? {
                            ...prev,
                            progress: {
                              current_chapter:
                                cData.progress!.current_chapter ?? prev.progress.current_chapter,
                              chapters_completed:
                                cData.progress!.chapters_completed ??
                                prev.progress.chapters_completed,
                            },
                          }
                        : prev,
                    );
                  }
                  if (typeof cData?.xp_awarded === "number" && cData.xp_awarded > 0) {
                    setActiveChild((prev) =>
                      prev ? { ...prev, xp: prev.xp + cData.xp_awarded! } : prev,
                    );
                  }
                },
              )
              .catch(() => {
                // Ignore transient network errors.
              });
          }
        }
        if (activeChallengeId) {
          const completedId = activeChallengeId;
          setActiveChallengeId(null);
          fetch("/api/missions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "complete_challenge",
              challenge_id: completedId,
            }),
          })
            .then(() => void loadMissions())
            .catch(() => {
              // Ignore transient network errors.
            });
        }
        if (isBossAttempt) {
          const nextShields = Math.max(0, bossShields - 1);
          setBossShields(nextShields);
          if (nextShields === 0 && data.node_progress?.status === "mastered") {
            setBossDefeated(true);
          } else if (nextShields === 0) {
            setIsBossAttempt(false);
            setBossShields(TOTAL_BOSS_SHIELDS);
          }
        }
      } else if (data.boss_failed || isBossAttempt) {
        setBossBlocked(true);
        setIsBossAttempt(false);
        setBossShields(TOTAL_BOSS_SHIELDS);
      } else if (data.walkthrough) {
        setWalkthrough(true);
        setWalkthroughChecked(false);
        setCanonicalAnswer(data.canonical_answer);
        setWalkthroughSteps(data.walkthrough_steps ?? []);
      } else if (data.hint_count !== undefined) {
        const now = Date.now();
        if (lastWrongAtRef.current > 0 && now - lastWrongAtRef.current < 5000) {
          setRushNudge("Slow down! Take 5 seconds to check one clue before tapping again.");
        } else {
          setRushNudge(null);
        }
        lastWrongAtRef.current = now;
        setHintCount(data.hint_count);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendChallenge() {
    if (!activeCard || !activeChild) return;
    const sibling = children.find((c) => c.id !== activeChild.id);
    if (!sibling) return;
    const res = await fetch("/api/missions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "send_challenge",
        to_child_id: sibling.id,
        node_id: activeCard.node.id,
        card_seed: activeCard.card_seed,
      }),
    });
    if (res.ok) {
      setChallengeSentMsg(`Sent to ${sibling.display_name}!`);
    }
  }

  async function handleClaimMission(missionId: string) {
    const res = await fetch("/api/missions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "claim_mission", mission_id: missionId }),
    });
    if (res.ok) void loadMissions();
  }

  const activeMapNode = mapNodes.find((n) => n.id === activeNodeId);
  const activeWidget = activeCard?.widget;
  const wKind = activeWidget?.kind;
  const hasDedicatedInput = Boolean(
    activeCard &&
      (activeCard.track === "B" || widgetHasDedicatedInput(activeWidget)),
  );
  const isTapOnlyWidget = Boolean(
    activeCard &&
      (widgetIsTapOnly(activeWidget) ||
        (activeCard.track === "B" &&
          (activeCard.card?.rung === 1 ||
            activeCard.card?.card_mode === "stamp_sort" ||
            activeCard.card?.card_mode === "weasel_xray" ||
            activeCard.card?.card_mode === "source_check" ||
            (activeCard.card?.card_mode === "debate_spar" && !steelmanCleared)))),
  );
  const theme = THEMES[activeChild?.theme ?? "anime_guild"] ?? THEMES.anime_guild;
  const activeGradeBand =
    activeChild?.grade_band ?? ageBandToGradeBand(activeChild?.age_band);
  const uxSkin = activeChild?.ux_skin ?? gradeBandToDefaultSkin(activeGradeBand);
  const lexicon = SKIN_LEXICON[uxSkin];
  const autoReadAloud =
    activeChild?.auto_read_aloud ?? uxSkin === "early_reader";
  const rank = getRankForXp(activeChild?.xp ?? 0, activeChild?.theme ?? "anime_guild");
  const hasSiblings = children.length > 1;
  const pendingMission = missions.find((m) => m.status === "pending");

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
  }, [activeCard?.card_seed, viewMode, showPlacement, placementIdx]);

  useEffect(() => {
    if (solved || walkthrough || bossBlocked) {
      resolvedAtRef.current = Date.now();
    } else {
      resolvedAtRef.current = 0;
    }
  }, [solved, walkthrough, bossBlocked]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.repeat || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }
      if (
        authState !== "ready" ||
        viewMode !== "play" ||
        showPlacement ||
        showStudio ||
        showTrophies ||
        showTeachMe ||
        wrapped ||
        submitting ||
        Boolean(gauntletSummary)
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || tag === "A") {
        return;
      }
      if (solved || walkthrough || bossBlocked) {
        if (
          Date.now() - resolvedAtRef.current >= 180 &&
          nextActionBtnRef.current &&
          !nextActionBtnRef.current.disabled
        ) {
          e.preventDefault();
          nextActionBtnRef.current.click();
        }
        return;
      }
      if (answer.trim().length > 0 && Date.now() >= rushCooldownUntil) {
        e.preventDefault();
        void submitAnswer(answer, "text");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (authState === "loading") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-medium text-slate-600">Loading DeepTutor Quest...</p>
      </main>
    );
  }

  if (authState === "unpaired") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900">This Device Isn&apos;t Ready Yet</h1>
        <p className="text-sm text-slate-600">
          Ask a parent to sign in and connect this device before starting a quest.
        </p>
        <Link
          href="/parent"
          className="min-h-12 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white hover:bg-indigo-700"
        >
          Parent Setup →
        </Link>
      </main>
    );
  }

  if (authState === "locked") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-5 p-6 text-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">Who&apos;s Playing Today?</h1>
          <p className="text-sm text-slate-600">Pick your profile and enter your 4-digit PIN.</p>
        </div>

        {children.length > 0 && (
          <div className="flex flex-wrap justify-center gap-3">
            {children.map((child) => {
              const selected = child.id === selectedChildId;
              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => {
                    setSelectedChildId(child.id);
                    setPinInput("");
                    setPinError(null);
                  }}
                  className={`flex min-h-20 min-w-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-4 py-3 transition ${
                    selected
                      ? "border-indigo-600 bg-indigo-50 text-indigo-950"
                      : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                  }`}
                >
                  <span className="text-3xl">{child.avatar}</span>
                  <span className="text-xs font-bold">{child.display_name}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`h-4 w-4 rounded-full border-2 ${
                idx < pinInput.length
                  ? "border-indigo-600 bg-indigo-600"
                  : "border-slate-300 bg-white"
              }`}
            />
          ))}
        </div>
        {pinError && <p className="text-sm font-semibold text-rose-600">{pinError}</p>}
        <div className="grid w-full max-w-xs grid-cols-3 gap-3">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => {
                if (pinInput.length < 4) setPinInput((p) => p + digit);
              }}
              className="h-14 rounded-2xl border border-slate-200 bg-white text-xl font-bold text-slate-900 shadow-sm hover:bg-slate-50"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPinInput((p) => p.slice(0, -1))}
            className="h-14 rounded-2xl border border-slate-200 bg-slate-100 text-sm font-bold text-slate-700 hover:bg-slate-200"
          >
            ⌫
          </button>
          <button
            type="button"
            onClick={() => {
              if (pinInput.length < 4) setPinInput((p) => p + "0");
            }}
            className="h-14 rounded-2xl border border-slate-200 bg-white text-xl font-bold text-slate-900 shadow-sm hover:bg-slate-50"
          >
            0
          </button>
          <button
            type="button"
            disabled={pinInput.length !== 4}
            onClick={() => void submitPin(pinInput)}
            className="h-14 rounded-2xl bg-indigo-600 text-sm font-bold text-white hover:bg-indigo-700 disabled:bg-slate-300"
          >
            Go
          </button>
        </div>
      </main>
    );
  }

  if (wrapped) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-5 p-6 text-center">
        <span className="text-5xl">{activeChild?.avatar ?? "🦊"}</span>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-900">Quest Complete for Today!</h1>
          <p className="text-sm text-slate-600">
            Great work{activeChild ? `, ${activeChild.display_name}` : ""}! Your daily timer is done.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">Solved Today</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{sessionSolvedCount}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">XP Earned</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">+{sessionXpCount}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleSwitchKid()}
          className="min-h-12 w-full rounded-xl bg-indigo-600 px-6 text-base font-bold text-white hover:bg-indigo-700"
        >
          Switch Kid
        </button>
      </main>
    );
  }

  if (showPlacement) {
    const currentPlacementCard = placementCards[placementIdx];
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-5 p-4 sm:p-6">
        {placementSummary ? (
          <section className="space-y-5 rounded-3xl border-2 border-emerald-300 bg-emerald-50 p-6 text-center">
            <span className="text-5xl">🎉</span>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold text-slate-900">Your Starting Map Is Ready!</h1>
              <p className="text-sm text-slate-700">
                You scored <strong>{placementSummary.score} / {placementSummary.total}</strong> and earned <strong>+20 XP</strong>.
              </p>
            </div>
            {placementSummary.unlocked_nodes.length > 0 && (
              <div className="rounded-2xl border border-emerald-200 bg-white p-4 text-sm text-slate-800">
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                  Unlocked Right Away
                </p>
                <p className="mt-1 font-semibold">
                  {placementSummary.unlocked_nodes.map((n) => n.title).join(", ")}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setShowPlacement(false);
                setPlacementSummary(null);
                setViewMode("map");
              }}
              className="min-h-12 rounded-xl bg-emerald-600 px-8 text-base font-bold text-white hover:bg-emerald-700"
            >
              Open My Quest Map →
            </button>
          </section>
        ) : (
          currentPlacementCard && (
            <section className="space-y-4 rounded-3xl border-2 border-indigo-300 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">
                  Find My Level · {placementIdx + 1} / {placementCards.length}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSkipPlacement()}
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Skip
                  </button>
                </div>
              </div>
              <div className="space-y-2 rounded-2xl border-2 border-indigo-200 bg-indigo-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-indigo-700">
                    Question
                  </p>
                  <ReadAloudButton
                    autoPlay={autoReadAloud}
                    defaultRate={uxSkin === "early_reader" ? 0.8 : 1}
                    text={buildCardReadAloudText({
                      track: currentPlacementCard.track,
                      prompt: currentPlacementCard.prompt,
                      widget: currentPlacementCard.widget,
                      card: currentPlacementCard.card,
                    })}
                  />
                </div>
                <h1 className="text-lg font-extrabold leading-snug text-slate-950 sm:text-xl">
                  {currentPlacementCard.track === "A"
                    ? currentPlacementCard.prompt
                    : (currentPlacementCard.card?.prompt ?? currentPlacementCard.prompt)}
                </h1>
                {currentPlacementCard.track === "A" &&
                  getExtraWrittenWidgetPrompt(
                    currentPlacementCard.prompt,
                    currentPlacementCard.widget,
                  ) && (
                    <p className="text-sm font-semibold leading-relaxed text-indigo-950 sm:text-base">
                      {getExtraWrittenWidgetPrompt(
                        currentPlacementCard.prompt,
                        currentPlacementCard.widget,
                      )}
                    </p>
                  )}
              </div>

              {currentPlacementCard.track === "A" && currentPlacementCard.widget && (
                <TrackAWidgetRenderer
                  cardSeed={currentPlacementCard.card_seed}
                  widget={currentPlacementCard.widget}
                  selectedAnswer={placementCurrentAnswer}
                  onSelectAnswer={setPlacementCurrentAnswer}
                  onSubmit={() => void handleNextPlacementCard()}
                />
              )}
              {currentPlacementCard.track === "B" && currentPlacementCard.card && (
                <ScaffoldedResponse
                  key={currentPlacementCard.card_seed}
                  card={currentPlacementCard.card}
                  value={placementCurrentAnswer}
                  onChange={setPlacementCurrentAnswer}
                  onSubmit={() => void handleNextPlacementCard()}
                />
              )}

              <div className="flex flex-wrap gap-3">
                {currentPlacementCard.track === "A" &&
                  !widgetHasDedicatedInput(currentPlacementCard.widget) && (
                    <input
                      id="placement-answer"
                      name="placement-answer"
                      type="text"
                      value={placementCurrentAnswer}
                      onChange={(e) => setPlacementCurrentAnswer(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleNextPlacementCard();
                        }
                      }}
                      placeholder="Type your answer..."
                      className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base"
                    />
                  )}
                <button
                  type="button"
                  disabled={placementBusy || !placementCurrentAnswer.trim()}
                  onClick={() => void handleNextPlacementCard()}
                  className="min-h-12 rounded-xl bg-indigo-600 px-6 text-base font-bold text-white hover:bg-indigo-700 disabled:bg-slate-400"
                >
                  {placementIdx + 1 === placementCards.length ? "Finish (+20 XP)" : "Next →"}
                </button>
              </div>
            </section>
          )
        )}
      </main>
    );
  }

  const remainingSeconds = Math.max(0, maxMinutes * 60 - activeSeconds);
  const minsLeft = Math.floor(remainingSeconds / 60);
  const secsLeft = remainingSeconds % 60;
  const countdownText = `${String(minsLeft).padStart(2, "0")}:${String(secsLeft).padStart(2, "0")}`;
  const phaseLabel =
    arcPhase === "warmup" ? "Warm-up" : arcPhase === "closer" ? "Wrap-up" : "Main Quest";

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === "map" ? "play" : "map")}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold text-slate-800 shadow-sm hover:bg-slate-50"
          >
            {viewMode === "map" ? "← Back" : lexicon.mapTitle}
          </button>
          <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${theme.badgeClass}`}>
            {activeChild?.avatar ?? "🦊"} {rank.title} · {rank.xp} XP
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowStudio(true)}
            className="min-h-11 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
          >
            🛠️ Studio
          </button>
          <button
            type="button"
            onClick={() => setShowTrophies(true)}
            className="min-h-11 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-900 hover:bg-amber-100"
          >
            🏆 Trophies
          </button>
          <span
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              remainingSeconds <= 300
                ? "bg-amber-100 text-amber-800"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            {countdownText} · {phaseLabel}
          </span>
          {children.length > 0 && (
            <button
              type="button"
              onClick={() => void handleSwitchKid()}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Switch Kid
            </button>
          )}
        </div>
      </header>

      {rankUpBanner && (
        <div className="flex items-center justify-between rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 text-sm font-bold text-indigo-900">
          <span>🏆 {rankUpBanner}</span>
          <button
            type="button"
            onClick={() => setRankUpBanner(null)}
            className="min-h-11 px-2 text-xs font-semibold text-indigo-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {remainingSeconds <= 300 && remainingSeconds > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900">
          5 minutes left — finish this card for a strong closer!
        </div>
      )}

      {viewMode === "map" ? (
        <div className="space-y-4">
          {campaignData && (() => {
            const chNum = campaignData.progress.current_chapter;
            const ch =
              campaignData.campaign.chapters.find((c) => c.chapter === chNum) ??
              campaignData.campaign.chapters[0];
            if (!ch) return null;
            return (
              <CampaignBanner
                campaign={{
                  id: campaignData.campaign.id,
                  title: campaignData.campaign.title,
                  currentChapter: chNum,
                  intro: ch.intro,
                  eligibleNodeId: ch.eligible_node_ids[0] ?? NODES[0].id,
                }}
                onStartChapter={(eligibleNodeId) => {
                  setGauntletActive(false);
                  void loadCard(eligibleNodeId);
                }}
              />
            );
          })()}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-900 to-indigo-900 p-4 text-white">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-amber-300">
                Mixed Domain Challenge
              </p>
              <p className="text-sm font-bold">
                Blind Mixed Gauntlet — 3 Mystery Trials, No Skill Labels, No Hints
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startGauntlet()}
              className="min-h-11 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              ⚔️ Start Gauntlet
            </button>
          </div>

          {(pendingMission || challenges.length > 0) && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {pendingMission && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
                  <div>
                    <p className="text-xs font-bold uppercase text-emerald-800">Field Mission</p>
                    <p className="text-sm font-medium text-emerald-950">{pendingMission.prompt}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleClaimMission(pendingMission.id)}
                    className="min-h-11 shrink-0 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Did It!
                  </button>
                </div>
              )}
              {challenges[0] && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
                  <div>
                    <p className="text-xs font-bold uppercase text-amber-800">
                      {challenges[0].from_avatar ?? "🎯"} Sibling Challenge
                    </p>
                    <p className="text-sm font-medium text-amber-950">
                      Beat {challenges[0].from_display_name ?? "your sibling"}&apos;s card!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void loadCard(challenges[0].node_id, {
                        cardSeed: challenges[0].card_seed,
                        challengeId: challenges[0].id,
                      })
                    }
                    className="min-h-11 shrink-0 rounded-xl bg-amber-600 px-3 text-xs font-bold text-white hover:bg-amber-700"
                  >
                    Accept →
                  </button>
                </div>
              )}
            </div>
          )}

          <QuestMap
            nodes={mapNodes}
            activeNodeId={activeNodeId}
            recommendedNodeId={recommendedNodeId}
            gradeBand={activeGradeBand}
            uxSkin={uxSkin}
            onSelectNode={(nodeId, mode) => {
              void loadCard(nodeId, {
                bossMode: mode === "boss",
                bossShieldIndex: mode === "boss" ? 1 : undefined,
                mode: mode === "recharge" ? "recharge" : "solve",
              });
            }}
          />
        </div>
      ) : (
        activeCard && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {isBossAttempt && (
              <GuardianBossBanner
                uxSkin={uxSkin}
                nodeTitle={
                  (bossTargetNodeId
                    ? NODES.find((n) => n.id === bossTargetNodeId)?.title
                    : undefined) ?? activeCard.node.title
                }
                shieldsRemaining={bossShields}
                totalShields={TOTAL_BOSS_SHIELDS}
                bossTitle={theme.bossTitle}
              />
            )}

            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">
                    {gauntletActive
                      ? `Mystery Trial ${Math.min(3, gauntletDomains.length + 1)} of 3`
                      : activeCard.node.title}
                  </p>
                  {activeMode === "teach_rookie" && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                      🤖 Teach Rookie Bot
                    </span>
                  )}
                  {activeMode === "recharge" && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                      ⚡ Shield Recharge
                    </span>
                  )}
                  {activeCard.node.id === recommendedNodeId && recommendedReason && !isBossAttempt && activeMode === "solve" && (
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                      Today&apos;s Pick
                    </span>
                  )}
                  {activeCard.is_fresh_ai && (
                    <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-violet-800">
                      ✨ {lexicon.freshBadge ?? "Fresh AI"}
                    </span>
                  )}
                  {nodeProgress &&
                    activeCard.node.id === activeNodeId &&
                    !isBossAttempt &&
                    !gauntletActive &&
                    activeMode === "solve" &&
                    activeMapNode?.status !== "mastered" && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        Streak: {Math.min(activeCard.streak_target ?? 3, nodeProgress.streak)}/{activeCard.streak_target ?? 3}
                      </span>
                    )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isBossAttempt && !gauntletActive && activeCard.track === "A" && activeMode !== "teach_rookie" && (
                  <button
                    type="button"
                    onClick={() =>
                      void loadCard(activeCard.node.id, {
                        mode: "teach_rookie",
                        prevSeed: activeCard.card_seed,
                      })
                    }
                    className="min-h-11 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 hover:bg-amber-100"
                  >
                    🤖 Teach Bot
                  </button>
                )}
                {!isBossAttempt && !gauntletActive && (solved || walkthrough) && (
                  <button
                    type="button"
                    onClick={() =>
                      void loadCard(activeCard.node.id, {
                        mode: activeMode,
                        prevSeed: activeCard.card_seed,
                        forceSwap: true,
                      })
                    }
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    New Problem
                  </button>
                )}
              </div>
            </div>

            {cardError && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900">
                <span>{cardError}</span>
                <button
                  type="button"
                  onClick={() => void loadCard(activeNodeId, { mode: activeMode })}
                  className="min-h-11 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Try Again
                </button>
              </div>
            )}

            {returnToNodeBreadcrumb && (
              <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-900">
                <span>Foundation warm-up for <strong>{returnToNodeBreadcrumb.title}</strong></span>
                <button
                  type="button"
                  onClick={() => {
                    const target = returnToNodeBreadcrumb.id;
                    setReturnToNodeBreadcrumb(null);
                    void loadCard(target);
                  }}
                  className="font-bold underline hover:text-indigo-950"
                >
                  ← Back to {returnToNodeBreadcrumb.title}
                </button>
              </div>
            )}

            {activeCard.should_offer_lesson &&
              !dismissedLessonNodes.includes(activeCard.node.id) &&
              !solved &&
              !walkthrough &&
              !isBossAttempt &&
              !gauntletActive && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-indigo-700">
                      Brand-New Skill
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      Want a quick 1-minute lesson on {activeCard.node.title} first?
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTeachMeUseCurrent(false);
                        setShowTeachMe(true);
                      }}
                      className="min-h-10 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      Start 1-Min Lesson
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDismissedLessonNodes((prev) =>
                          prev.includes(activeCard.node.id)
                            ? prev
                            : [...prev, activeCard.node.id],
                        );
                        void fetch("/api/tutor/lesson", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "complete",
                            node_id: activeCard.node.id,
                            skipped: true,
                          }),
                        }).catch(() => {});
                      }}
                      className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Jump Right In
                    </button>
                  </div>
                </div>
              )}

            <div className="space-y-2 rounded-2xl border-2 border-indigo-200 bg-indigo-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wide text-indigo-700">
                  Question
                </p>
                <ReadAloudButton
                  autoPlay={autoReadAloud && !showPlacement && viewMode === "play"}
                  defaultRate={uxSkin === "early_reader" ? 0.8 : 1}
                  text={buildCardReadAloudText({
                    track: activeCard.track,
                    prompt: activeCard.prompt,
                    widget: activeCard.widget,
                    card: activeCard.card,
                  })}
                />
              </div>
              <h1 className="text-lg font-extrabold leading-snug text-slate-950 sm:text-xl">
                {activeCard.track === "A" ? activeCard.prompt : activeCard.card?.prompt}
              </h1>
              {activeCard.track === "A" &&
                getExtraWrittenWidgetPrompt(activeCard.prompt, activeCard.widget) && (
                  <p className="text-sm font-semibold leading-relaxed text-indigo-950 sm:text-base">
                    {getExtraWrittenWidgetPrompt(activeCard.prompt, activeCard.widget)}
                  </p>
                )}
            </div>

            {/* Track A Widgets */}
            {activeCard.track === "A" && activeCard.widget && (
              <TrackAWidgetRenderer
                cardSeed={activeCard.card_seed}
                widget={activeCard.widget}
                selectedAnswer={answer}
                onSelectAnswer={(val) => {
                  if (solved || walkthrough) return;
                  setAnswer(val);
                }}
                onSubmit={() => void submitAnswer(answer, "text")}
                replayMode={solved || walkthrough}
                disabled={solved || walkthrough}
                revealState={
                  choiceReveal
                    ? { picked: choiceReveal.pickedAnswer ?? answer, correct: canonicalAnswer ?? "" }
                    : undefined
                }
                showHints={hintCount > 0 || walkthrough}
              />
            )}
            {activeCard.track === "A" &&
              (wKind === "coordinate_plotter" || wKind === "balance_scale") &&
              uxSkin === "studio" && (
                <MathKeypad
                  value={answer}
                  onInsert={(token) => setAnswer((prev) => prev + token)}
                />
              )}

            {/* Track B */}
            {activeCard.track === "B" && activeCard.card && (
              <ScaffoldedResponse
                key={`${activeCard.card_seed}-${steelmanCleared ? "d" : "s"}-${debateRound}`}
                card={activeCard.card}
                value={answer}
                onChange={(val) => {
                  if (solved || walkthrough) return;
                  setAnswer(val);
                }}
                onSubmit={() => void submitAnswer(answer, "text")}
                steelmanCleared={steelmanCleared}
                debateRound={debateRound}
                debateObjection={debateObjection}
                disabled={solved || walkthrough}
              />
            )}

            {activeCard.track === "A" && <ScratchpadCanvas resetKey={activeCard.card_seed} />}

            {walkthrough ? (
              <div className="space-y-3">
                {choiceReveal ? (
                  <VisualWalkthrough
                    variant="choice_reveal"
                    pickedLabel={choiceReveal.pickedAnswer}
                    whyClue={choiceReveal.whyClue}
                    canonicalAnswer={canonicalAnswer}
                    steps={walkthroughSteps}
                    fallbackReply={feedback ?? undefined}
                    autoRead={autoReadAloud}
                  />
                ) : (
                  <VisualWalkthrough
                    canonicalAnswer={canonicalAnswer}
                    steps={walkthroughSteps}
                    fallbackReply={feedback ?? undefined}
                    requireCheck={walkthroughSteps.length > 0 && !walkthroughChecked}
                    onCheckComplete={() => setWalkthroughChecked(true)}
                  />
                )}
                {activeCard.track === "A" && uxSkin !== "early_reader" && !choiceReveal && (
                  <div className="flex flex-wrap gap-2">
                    <span className="self-center text-xs font-semibold text-slate-500">
                      What tricked you?
                    </span>
                    {REFLECTION_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setReflectionTag(chip)}
                        className={`min-h-11 rounded-full border px-3 text-xs font-semibold ${
                          reflectionTag === chip
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-3">
                  <button
                    ref={nextActionBtnRef}
                    type="button"
                    disabled={!choiceReveal && walkthroughSteps.length > 0 && !walkthroughChecked}
                    onClick={() => {
                      if (gauntletActive) {
                        const nextDomains = [...gauntletDomains, activeCard.node.domain_tag];
                        setGauntletDomains(nextDomains);
                        if (nextDomains.length < 3) {
                          void fetch(
                            `/api/session/next-card?mode=gauntlet&exclude_domains=${encodeURIComponent(nextDomains.join(","))}`,
                          )
                            .then((r) => (r.ok ? r.json() : null))
                            .then((nextData: ActiveCardResponse | null) => {
                              if (!nextData) return;
                              setActiveCard(nextData);
                              setActiveNodeId(nextData.node.id);
                              cardLoadedAtRef.current = Date.now();
                              setAnswer("");
                              setFeedback(null);
                              setWalkthrough(false);
                              setChoiceReveal(null);
                              setWalkthroughSteps([]);
                              setCanonicalAnswer(undefined);
                              setHintCount(0);
                              setAttemptCount(0);
                              setConfidence(undefined);
                            });
                        } else {
                          void fetch("/api/gauntlet", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ domains: nextDomains, score: gauntletScore }),
                          })
                            .then((r) => (r.ok ? r.json() : {}))
                            .then(
                              (gData: { xp_awarded?: number; already_claimed_today?: boolean }) => {
                                const gXp = gData.xp_awarded ?? 0;
                                if (gXp > 0) {
                                  setSessionXpCount((x) => x + gXp);
                                  setActiveChild((prev) =>
                                    prev ? { ...prev, xp: prev.xp + gXp } : prev,
                                  );
                                }
                                setSolved(true);
                                setWalkthrough(false);
                                setChoiceReveal(null);
                                setGauntletSummary({
                                  score: gauntletScore,
                                  domains: nextDomains,
                                  xp_awarded: gXp,
                                  already_claimed_today: Boolean(gData.already_claimed_today),
                                });
                              },
                            );
                        }
                        return;
                      }
                      void loadCard(activeCard.node.id, {
                        prevSeed: activeCard.card_seed,
                        forceSwap: true,
                        preserveReflectionTag: true,
                      });
                    }}
                    className="min-h-12 rounded-xl bg-amber-600 px-6 text-base font-bold text-white hover:bg-amber-700 disabled:bg-slate-300"
                  >
                    {choiceReveal
                      ? (lexicon.revealCta ?? "Got It — New Story! →")
                      : "Try a Fresh Problem →"}
                  </button>
                  {stepDownNodeId && (
                    <button
                      type="button"
                      onClick={() => void loadCard(stepDownNodeId)}
                      className="min-h-12 rounded-xl border border-amber-400 bg-white px-5 text-sm font-bold text-amber-900 hover:bg-amber-100"
                    >
                      Try a warm-up step first →
                    </button>
                  )}
                </div>
              </div>
            ) : !solved ? (
              <>
                {/* 1-Tap Confidence Bet */}
                {!isBossAttempt && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">How sure?</span>
                    {([
                      { val: 1, label: "🤔 Guessing" },
                      { val: 2, label: "🙂 Pretty Sure" },
                      { val: 3, label: "🎯 Locked In" },
                    ] as const).map((item) => (
                      <button
                        key={item.val}
                        type="button"
                        onClick={() => setConfidence(confidence === item.val ? undefined : item.val)}
                        className={`min-h-11 rounded-full border px-3 text-xs font-semibold transition ${
                          confidence === item.val
                            ? "border-indigo-600 bg-indigo-50 text-indigo-900"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row">
                  {!hasDedicatedInput && (
                    <input
                      id="play-answer"
                      name="play-answer"
                      type="text"
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void submitAnswer(answer, "text");
                        }
                      }}
                      placeholder="Type your answer..."
                      className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base"
                    />
                  )}
                  <button
                    type="button"
                    disabled={submitting || !answer.trim()}
                    onClick={() => void submitAnswer(answer, "text")}
                    className="min-h-12 rounded-xl bg-indigo-600 px-6 text-base font-bold text-white hover:bg-indigo-700 disabled:bg-slate-400"
                  >
                    {submitting ? "Checking..." : "Submit"}
                  </button>
                  {!isBossAttempt && !gauntletActive && activeMode !== "teach_rookie" && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setTeachMeUseCurrent(false);
                          setShowTeachMe(true);
                        }}
                        className="min-h-12 rounded-xl border border-indigo-300 bg-indigo-50 px-4 text-sm font-bold text-indigo-800 hover:bg-indigo-100"
                      >
                        {lexicon.teachMeLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTeachMeUseCurrent(true);
                          setShowTeachMe(true);
                        }}
                        className="min-h-12 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-900 hover:bg-amber-100"
                      >
                        Teach Me This Question
                      </button>
                    </>
                  )}
                  {activeCard.track === "A" && !isBossAttempt && !gauntletActive && activeMode !== "teach_rookie" && (
                    <button
                      type="button"
                      disabled={submitting || hintCount >= 2 || attemptCount === 0}
                      onClick={() => void requestHint()}
                      title={attemptCount === 0 ? "Try once to unlock hint" : undefined}
                      className="min-h-12 rounded-xl border border-slate-300 bg-slate-100 px-4 text-sm font-bold text-slate-800 hover:bg-slate-200 disabled:opacity-50"
                    >
                      {attemptCount === 0
                        ? "Try Once for Hint"
                        : `Hint (${2 - hintCount} left)`}
                    </button>
                  )}
                </div>

                {!isTapOnlyWidget && (
                  <PushToTalkInput
                    key={activeCard.card_seed}
                    nodeId={activeCard.node.id}
                    sessionId={sessionId}
                    onSend={(text, mode) => {
                      setAnswer(text);
                      void submitAnswer(text, mode);
                    }}
                  />
                )}
              </>
            ) : (
              <div className="space-y-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-base font-bold text-emerald-900">
                    {bossDefeated
                      ? `🏆 ${theme.bossTitle} Defeated!`
                      : isBossAttempt
                        ? `Shield Broken! ${bossShields} left.`
                        : (feedback ?? "Solved!")}
                  </p>
                  <div className="flex items-center gap-2">
                    {lastXpEarned > 0 && (
                      <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                        +{lastXpEarned} XP
                      </span>
                    )}
                    {nodeProgress && !isBossAttempt && (
                      <span className="rounded-full bg-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                        {nodeProgress.status === "mastered"
                          ? "Mastered!"
                          : nodeProgress.boss_ready
                            ? "Boss Stage Ready!"
                            : `Streak ${nodeProgress.streak}/3`}
                      </span>
                    )}
                  </div>
                </div>

                {rubricResult && <RubricChecklist rubric={rubricResult} />}

                {newlyUnlocked.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                    Unlocked on Quest Map:{" "}
                    <strong>{newlyUnlocked.map((n) => n.title).join(", ")}</strong>
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  {isBossAttempt && !bossDefeated ? (
                    <button
                      ref={nextActionBtnRef}
                      type="button"
                      onClick={() =>
                        void loadCard(bossTargetNodeId ?? activeCard.node.id, {
                          bossMode: true,
                          bossShieldIndex: Math.min(3, TOTAL_BOSS_SHIELDS - bossShields + 1) as 1 | 2 | 3,
                          prevSeed: activeCard.card_seed,
                          resetShields: false,
                        })
                      }
                      className="min-h-12 rounded-xl bg-amber-600 px-6 text-base font-bold text-white hover:bg-amber-700"
                    >
                      Next Boss Hit ({bossShields} left) →
                    </button>
                  ) : (
                    <button
                      ref={nextActionBtnRef}
                      type="button"
                      onClick={() =>
                        void loadCard(activeCard.node.id, {
                          bossMode: Boolean(nodeProgress?.boss_ready) && !bossDefeated,
                          bossShieldIndex: 1,
                          prevSeed: activeCard.card_seed,
                          forceSwap: true,
                          resetShields: true,
                        })
                      }
                      className="min-h-12 rounded-xl bg-emerald-600 px-6 text-base font-bold text-white hover:bg-emerald-700"
                    >
                      {nodeProgress?.boss_ready && !bossDefeated
                        ? "⚔️ Challenge Boss Stage →"
                        : "Next Problem →"}
                    </button>
                  )}
                  {hasSiblings && !isBossAttempt && !challengeSentMsg && (
                    <button
                      type="button"
                      onClick={() => void handleSendChallenge()}
                      className="min-h-12 rounded-xl border border-amber-300 bg-white px-4 text-sm font-bold text-amber-900 hover:bg-amber-50"
                    >
                      Send Challenge to Sibling
                    </button>
                  )}
                  {challengeSentMsg && (
                    <span className="self-center text-xs font-bold text-emerald-800">
                      {challengeSentMsg}
                    </span>
                  )}
                  {newlyUnlocked.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void loadCard(newlyUnlocked[0].id)}
                      className="min-h-12 rounded-xl border border-indigo-300 bg-white px-5 text-base font-bold text-indigo-700 hover:bg-indigo-50"
                    >
                      Try {newlyUnlocked[0].title}
                    </button>
                  )}
                </div>
              </div>
            )}

            {rushNudge && !solved && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900">
                {rushNudge}
              </div>
            )}

            {!solved && !walkthrough && feedback && (
              <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 text-sm font-medium text-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-block rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                    {bossBlocked ? "Boss Shield Held" : "Coach Tip"}
                  </span>
                  <ReadAloudButton text={feedback} label="Listen" />
                </div>
                {rubricResult && <RubricChecklist rubric={rubricResult} />}
                <p>{feedback}</p>
                <div className="flex flex-wrap gap-2">
                  {bossBlocked && (
                    <button
                      type="button"
                      onClick={() =>
                        void loadCard(bossTargetNodeId ?? activeCard.node.id, {
                          prevSeed: activeCard.card_seed,
                        })
                      }
                      className="min-h-11 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      Practice One More Card →
                    </button>
                  )}
                  {stepDownNodeId && (
                    <button
                      type="button"
                      onClick={() => void loadCard(stepDownNodeId)}
                      className="min-h-11 rounded-xl bg-amber-100 px-4 text-xs font-bold text-amber-900 hover:bg-amber-200"
                    >
                      Try a warm-up step first →
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )
      )}

      {showTeachMe && activeCard && (
        <TeachMeSheet
          nodeId={activeCard.node.id}
          activeCardSeed={activeCard.card_seed}
          sessionId={sessionId}
          autoReadAloud={autoReadAloud}
          initialUseCurrentQuestion={teachMeUseCurrent}
          onClose={(mustSwap) => {
            setShowTeachMe(false);
            setTeachMeUseCurrent(false);
            if (mustSwap) {
              void loadCard(activeCard.node.id, {
                prevSeed: activeCard.card_seed,
                forceSwap: true,
              });
            }
          }}
          onStepDownPractice={(prereqNode, originalNode) => {
            setShowTeachMe(false);
            setTeachMeUseCurrent(false);
            setDismissedLessonNodes((prev) =>
              prev.includes(originalNode.id) ? prev : [...prev, originalNode.id],
            );
            setReturnToNodeBreadcrumb(originalNode);
            void loadCard(prereqNode.id);
          }}
          onFinish={(lessonNodeId, mustSwap) => {
            setShowTeachMe(false);
            setTeachMeUseCurrent(false);
            setDismissedLessonNodes((prev) =>
              prev.includes(lessonNodeId) ? prev : [...prev, lessonNodeId],
            );
            void fetch("/api/tutor/lesson", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "complete", node_id: lessonNodeId }),
            }).catch(() => {});
            // Swap immediately when the exact question was taught, or for finite-choice cards
            if (mustSwap || isFiniteChoiceCard(activeCard, steelmanCleared)) {
              void loadCard(activeCard.node.id, {
                prevSeed: activeCard.card_seed,
                forceSwap: true,
              });
            }
          }}
        />
      )}

      {showStudio && (
        <PuzzleStudioModal
          open={showStudio}
          siblings={children.filter((c) => c.id !== activeChild?.id)}
          onClose={() => setShowStudio(false)}
          onCreated={(xp) => {
            if (typeof xp === "number" && xp > 0) {
              setActiveChild((prev) => (prev ? { ...prev, xp: prev.xp + xp } : prev));
            }
          }}
        />
      )}

      {showTrophies && (
        <TrophyCaseModal open={showTrophies} onClose={() => setShowTrophies(false)} />
      )}

      {gauntletSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 text-center shadow-xl">
            <span className="text-5xl">⚔️</span>
            <h2 className="text-2xl font-bold text-slate-900">Gauntlet Complete!</h2>
            <p className="text-sm text-slate-700">
              You conquered <strong>{gauntletSummary.score} / 3</strong> mystery trials across:{" "}
              <strong>{gauntletSummary.domains.join(", ")}</strong>.
            </p>
            {gauntletSummary.xp_awarded > 0 && (
              <p className="text-sm font-bold text-emerald-700">
                +{gauntletSummary.xp_awarded} XP earned!
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                setGauntletSummary(null);
                setGauntletActive(false);
                setViewMode("map");
              }}
              className="min-h-12 w-full rounded-xl bg-indigo-600 text-sm font-bold text-white hover:bg-indigo-700"
            >
              Back to Quest Map
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
