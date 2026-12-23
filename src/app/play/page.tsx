"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GuardianBossBanner } from "@/components/GuardianBossBanner";
import { QuestMap } from "@/components/QuestMap";
import { RubricChecklist } from "@/components/track-b/RubricChecklist";
import { ScaffoldedResponse } from "@/components/track-b/ScaffoldedResponse";
import { PushToTalkInput } from "@/components/voice/PushToTalkInput";
import { ReadAloudButton } from "@/components/voice/ReadAloudButton";
import { BalanceScale } from "@/components/widgets/BalanceScale";
import { FractionRemainderSlots } from "@/components/widgets/FractionRemainderSlots";
import { LogicDeductionGrid } from "@/components/widgets/LogicDeductionGrid";
import { NumberLineBarModel } from "@/components/widgets/NumberLineBarModel";
import { RealWorldWidget } from "@/components/widgets/RealWorldWidget";
import { RobotGridWidget } from "@/components/widgets/RobotGridWidget";
import { ScratchpadCanvas } from "@/components/widgets/ScratchpadCanvas";
import { VisualWalkthrough } from "@/components/widgets/VisualWalkthrough";
import skillGraphData from "@/curriculum/skill-graph.json";
import { THEMES } from "@/curriculum/themes";
import type {
  ChildProfile,
  InputMode,
  SkillNode,
  TrackBCard,
  TrackBRubricResult,
  WidgetPayload,
} from "@/lib/types";
import { buildQuestMapView, type QuestMapNodeView } from "@/session/quest-map";
import { getRankForXp } from "@/session/ranks";

const NODES = skillGraphData as SkillNode[];
const TOTAL_BOSS_SHIELDS = 3;

interface ActiveCardResponse {
  track: "A" | "B";
  node: SkillNode;
  card_seed: string;
  prompt?: string;
  widget?: WidgetPayload;
  card?: TrackBCard;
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

export default function PlayPage() {
  const [sessionId, setSessionId] = useState<string>("dev-session-1");
  const [mapNodes, setMapNodes] = useState<QuestMapNodeView[]>(() =>
    buildQuestMapView(NODES, new Map()),
  );
  const [viewMode, setViewMode] = useState<"play" | "map">("play");
  const [activeNodeId, setActiveNodeId] = useState<string>(NODES[0].id);
  const [activeCard, setActiveCard] = useState<ActiveCardResponse | null>(null);
  const [answer, setAnswer] = useState("");
  const [hintCount, setHintCount] = useState<0 | 1 | 2>(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [rubricResult, setRubricResult] = useState<TrackBRubricResult | null>(null);
  const [walkthroughSteps, setWalkthroughSteps] = useState<string[]>([]);
  const [canonicalAnswer, setCanonicalAnswer] = useState<string | undefined>(undefined);
  const [solved, setSolved] = useState(false);
  const [walkthrough, setWalkthrough] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isBossAttempt, setIsBossAttempt] = useState(false);
  const [bossShields, setBossShields] = useState<number>(TOTAL_BOSS_SHIELDS);
  const [bossDefeated, setBossDefeated] = useState(false);
  const [bossBlocked, setBossBlocked] = useState(false);
  const [lastXpEarned, setLastXpEarned] = useState<number>(0);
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

  async function loadCard(
    nodeId: string,
    bossMode: boolean = false,
    prevSeed?: string,
    resetShields: boolean = true,
  ) {
    setActiveNodeId(nodeId);
    setViewMode("play");
    setAnswer("");
    setHintCount(0);
    setFeedback(null);
    setRubricResult(null);
    setWalkthroughSteps([]);
    setCanonicalAnswer(undefined);
    setSolved(false);
    setWalkthrough(false);
    setBossBlocked(false);
    setIsBossAttempt(bossMode);
    if (bossMode && resetShields) {
      setBossShields(TOTAL_BOSS_SHIELDS);
      setBossDefeated(false);
    } else if (!bossMode) {
      setBossDefeated(false);
    }
    setLastXpEarned(0);
    setNewlyUnlocked([]);
    setStepDownNodeId(null);

    const mapEntry = mapNodes.find((n) => n.id === nodeId);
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
    if (prevSeed) query.set("prev_seed", prevSeed);
    if (bossMode) {
      query.set("boss", "true");
    } else if (mapEntry && mapEntry.status === "mastered") {
      query.set("tier", mapEntry.streak >= 6 ? "3" : "2");
    }
    const res = await fetch(`/api/session/next-card?${query.toString()}`);
    if (!res.ok) return;
    const data = (await res.json()) as ActiveCardResponse;
    setActiveCard(data);
  }

  function startSession(childProfile?: ChildProfile | null) {
    setSessionSolvedCount(0);
    setSessionXpCount(0);
    setRankUpBanner(null);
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
        },
      )
      .catch(() => {
        // Ignore offline startup issues.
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

    void loadCard(NODES[0].id, false);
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
    await fetch("/api/child/lock", { method: "POST" });
    setActiveChild(null);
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
    if (!activeCard || submitting || solved || isBossAttempt || hintCount >= 2) return;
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
    if (!activeCard || !value.trim() || submitting || solved) return;
    setSubmitting(true);
    try {
      const prevRankLevel = getRankForXp(
        activeChild?.xp ?? 0,
        activeChild?.theme ?? "anime_guild",
      ).level;
      const isFinalBossHit = isBossAttempt && bossShields === 1;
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
          is_boss_attempt: isFinalBossHit,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        hint_count?: 0 | 1 | 2;
        correct?: boolean;
        walkthrough?: boolean;
        boss_failed?: boolean;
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

      setFeedback(data.reply ?? "Checked.");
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

      if (data.correct) {
        setSolved(true);
        setWalkthrough(false);
        setBossBlocked(false);
        setHintCount(0);
        setSessionSolvedCount((c) => c + 1);
        if (isBossAttempt) {
          const nextShields = Math.max(0, bossShields - 1);
          setBossShields(nextShields);
          // Only celebrate Boss Defeated if server confirms mastery!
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
        setCanonicalAnswer(data.canonical_answer);
        setWalkthroughSteps(data.walkthrough_steps ?? []);
      } else if (data.hint_count !== undefined) {
        setHintCount(data.hint_count);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const activeMapNode = mapNodes.find((n) => n.id === activeNodeId);
  const hasDedicatedInput = Boolean(
    activeCard &&
      (activeCard.track === "B" ||
        activeCard.widget?.kind === "fraction_remainder" ||
        activeCard.widget?.kind === "logic_grid" ||
        activeCard.widget?.kind === "robot_grid"),
  );
  const isTapOnlyWidget = Boolean(
    activeCard &&
      (activeCard.widget?.kind === "logic_grid" ||
        activeCard.widget?.kind === "robot_grid" ||
        (activeCard.track === "B" && activeCard.card?.rung === 1)),
  );
  const theme = THEMES[activeChild?.theme ?? "anime_guild"] ?? THEMES.anime_guild;
  const rank = getRankForXp(activeChild?.xp ?? 0, activeChild?.theme ?? "anime_guild");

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
        <h1 className="text-2xl font-bold text-slate-900">
          This Device Isn&apos;t Ready Yet
        </h1>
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
            <p className="mt-1 text-2xl font-bold text-indigo-700">+{sessionXpCount}</p>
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

  // Full-focus Placement Quest (no Quest Map or background card competing for attention!)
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
                  <ReadAloudButton
                    text={
                      currentPlacementCard.track === "A"
                        ? currentPlacementCard.prompt
                        : `${currentPlacementCard.card?.passage ?? ""} ${currentPlacementCard.card?.prompt ?? ""}`
                    }
                  />
                  <button
                    type="button"
                    onClick={() => void handleSkipPlacement()}
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Skip
                  </button>
                </div>
              </div>
              <h1 className="text-xl font-bold text-slate-900">{currentPlacementCard.prompt}</h1>

              {currentPlacementCard.track === "A" &&
                currentPlacementCard.widget?.kind === "number_line_bar" && (
                  <NumberLineBarModel widget={currentPlacementCard.widget} />
                )}
              {currentPlacementCard.track === "A" &&
                currentPlacementCard.widget?.kind === "logic_grid" && (
                  <LogicDeductionGrid
                    widget={currentPlacementCard.widget}
                    selectedAnswer={placementCurrentAnswer}
                    onSelectAnswer={setPlacementCurrentAnswer}
                  />
                )}
              {currentPlacementCard.track === "A" &&
                currentPlacementCard.widget?.kind === "fraction_remainder" && (
                  <FractionRemainderSlots
                    widget={currentPlacementCard.widget}
                    onChangeValue={setPlacementCurrentAnswer}
                    onSubmit={() => void handleNextPlacementCard()}
                  />
                )}
              {currentPlacementCard.track === "A" &&
                currentPlacementCard.widget?.kind === "balance_scale" && (
                  <BalanceScale widget={currentPlacementCard.widget} />
                )}
              {currentPlacementCard.track === "B" && currentPlacementCard.card && (
                <ScaffoldedResponse
                  card={currentPlacementCard.card}
                  value={placementCurrentAnswer}
                  onChange={setPlacementCurrentAnswer}
                />
              )}

              <div className="flex flex-wrap gap-3">
                {currentPlacementCard.track === "A" &&
                  (currentPlacementCard.widget?.kind === "number_line_bar" ||
                    currentPlacementCard.widget?.kind === "balance_scale") && (
                    <input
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
                  {placementIdx + 1 === placementCards.length
                    ? "Finish (+20 XP)"
                    : "Next →"}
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
    arcPhase === "warmup" ? "Warm-up" : arcPhase === "closer" ? "Wrap-up" : "Frontier";

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      {/* Compact Focus Header */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === "map" ? "play" : "map")}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold text-slate-800 shadow-sm hover:bg-slate-50"
          >
            {viewMode === "map" ? "← Back to Quest" : "🗺️ Quest Map"}
          </button>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${theme.badgeClass}`}>
            {activeChild?.avatar ?? "🦊"} {rank.title} · {rank.xp} XP
          </span>
        </div>

        <div className="flex items-center gap-2">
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

      {/* Subtle Rank-Up Celebration */}
      {rankUpBanner && (
        <div className="flex items-center justify-between rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 text-sm font-bold text-indigo-900">
          <span>🏆 {rankUpBanner}</span>
          <button
            type="button"
            onClick={() => setRankUpBanner(null)}
            className="min-h-8 px-2 text-xs font-semibold text-indigo-700 hover:underline"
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
        <QuestMap
          nodes={mapNodes}
          activeNodeId={activeNodeId}
          onSelectNode={(nodeId) => {
            const target = mapNodes.find((n) => n.id === nodeId);
            void loadCard(nodeId, Boolean(target?.bossReady), undefined, true);
          }}
        />
      ) : (
        activeCard && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {isBossAttempt && (
              <GuardianBossBanner
                nodeTitle={activeCard.node.title}
                shieldsRemaining={bossShields}
                totalShields={TOTAL_BOSS_SHIELDS}
                bossTitle={theme.bossTitle}
              />
            )}

            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">
                    {activeCard.node.title}
                  </p>
                  {activeMapNode?.status === "mastered" && !isBossAttempt && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      Mastered
                    </span>
                  )}
                  {nodeProgress &&
                    activeCard.node.id === activeNodeId &&
                    !isBossAttempt &&
                    activeMapNode?.status !== "mastered" && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        Streak: {Math.min(3, nodeProgress.streak)}/3
                      </span>
                    )}
                </div>
                <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
                  {activeCard.track === "A" ? activeCard.prompt : activeCard.card?.prompt}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <ReadAloudButton
                  text={
                    activeCard.track === "A"
                      ? (activeCard.prompt ?? "")
                      : `${activeCard.card?.passage ?? ""} ${activeCard.card?.prompt ?? ""}`
                  }
                />
                {!isBossAttempt && (
                  <button
                    type="button"
                    onClick={() =>
                      void loadCard(
                        activeCard.node.id,
                        false,
                        activeCard.card_seed,
                        false,
                      )
                    }
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    New Problem
                  </button>
                )}
              </div>
            </div>

            {activeCard.track === "A" && activeCard.widget?.kind === "number_line_bar" && (
              <NumberLineBarModel key={activeCard.card_seed} widget={activeCard.widget} />
            )}
            {activeCard.track === "A" && activeCard.widget?.kind === "logic_grid" && (
              <LogicDeductionGrid
                key={activeCard.card_seed}
                widget={activeCard.widget}
                selectedAnswer={answer}
                onSelectAnswer={setAnswer}
              />
            )}
            {activeCard.track === "A" && activeCard.widget?.kind === "fraction_remainder" && (
              <FractionRemainderSlots
                key={activeCard.card_seed}
                widget={activeCard.widget}
                onChangeValue={setAnswer}
                onSubmit={() => void submitAnswer(answer, "text")}
              />
            )}
            {activeCard.track === "A" && activeCard.widget?.kind === "balance_scale" && (
              <BalanceScale key={activeCard.card_seed} widget={activeCard.widget} />
            )}
            {activeCard.track === "A" && activeCard.widget?.kind === "robot_grid" && (
              <RobotGridWidget
                key={activeCard.card_seed}
                widget={activeCard.widget}
                selectedAnswer={answer}
                onSelectAnswer={setAnswer}
              />
            )}
            {activeCard.track === "A" && activeCard.widget?.kind === "real_world_card" && (
              <RealWorldWidget key={activeCard.card_seed} widget={activeCard.widget} />
            )}
            {activeCard.track === "B" && activeCard.card && (
              <ScaffoldedResponse
                key={activeCard.card_seed}
                card={activeCard.card}
                value={answer}
                onChange={setAnswer}
                onSubmit={() => void submitAnswer(answer, "text")}
              />
            )}

            {activeCard.track === "A" && <ScratchpadCanvas resetKey={activeCard.card_seed} />}

            {walkthrough ? (
              <div className="space-y-3">
                <VisualWalkthrough
                  canonicalAnswer={canonicalAnswer}
                  steps={walkthroughSteps}
                  fallbackReply={feedback ?? undefined}
                />
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      void loadCard(
                        activeCard.node.id,
                        false,
                        activeCard.card_seed,
                        false,
                      )
                    }
                    className="min-h-12 rounded-xl bg-amber-600 px-6 text-base font-bold text-white hover:bg-amber-700"
                  >
                    Try a Fresh Problem →
                  </button>
                  {stepDownNodeId && (
                    <button
                      type="button"
                      onClick={() => void loadCard(stepDownNodeId, false)}
                      className="min-h-12 rounded-xl border border-amber-400 bg-white px-5 text-sm font-bold text-amber-900 hover:bg-amber-100"
                    >
                      Practice prerequisite step first →
                    </button>
                  )}
                </div>
              </div>
            ) : !solved ? (
              <>
                <div className="flex flex-col gap-3 sm:flex-row">
                  {!hasDedicatedInput && (
                    <input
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
                  {activeCard.track === "A" && !isBossAttempt && (
                    <button
                      type="button"
                      disabled={submitting || hintCount >= 2}
                      onClick={() => void requestHint()}
                      className="min-h-12 rounded-xl border border-purple-300 bg-purple-50 px-4 text-sm font-bold text-purple-800 hover:bg-purple-100 disabled:opacity-50"
                    >
                      Hint ({2 - hintCount} left)
                    </button>
                  )}
                </div>

                {!isTapOnlyWidget && (
                  <PushToTalkInput
                    nodeId={activeCard.node.id}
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
                      type="button"
                      onClick={() =>
                        void loadCard(activeCard.node.id, true, activeCard.card_seed, false)
                      }
                      className="min-h-12 rounded-xl bg-amber-600 px-6 text-base font-bold text-white hover:bg-amber-700"
                    >
                      Next Boss Hit ({bossShields} left) →
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void loadCard(
                          activeCard.node.id,
                          Boolean(nodeProgress?.boss_ready) && !bossDefeated,
                          activeCard.card_seed,
                          true,
                        )
                      }
                      className="min-h-12 rounded-xl bg-emerald-600 px-6 text-base font-bold text-white hover:bg-emerald-700"
                    >
                      {nodeProgress?.boss_ready && !bossDefeated
                        ? "⚔️ Challenge Boss Stage →"
                        : "Next Problem →"}
                    </button>
                  )}
                  {newlyUnlocked.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void loadCard(newlyUnlocked[0].id, false)}
                      className="min-h-12 rounded-xl border border-indigo-300 bg-white px-5 text-base font-bold text-indigo-700 hover:bg-indigo-50"
                    >
                      Try {newlyUnlocked[0].title}
                    </button>
                  )}
                </div>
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
                        void loadCard(activeCard.node.id, false, activeCard.card_seed, true)
                      }
                      className="min-h-11 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      Practice One More Card →
                    </button>
                  )}
                  {stepDownNodeId && (
                    <button
                      type="button"
                      onClick={() => void loadCard(stepDownNodeId, false)}
                      className="min-h-11 rounded-xl bg-amber-100 px-4 text-xs font-bold text-amber-900 hover:bg-amber-200"
                    >
                      Practice prerequisite step first →
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )
      )}
    </main>
  );
}
