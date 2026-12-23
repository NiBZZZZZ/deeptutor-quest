"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { QuestMap } from "@/components/QuestMap";
import { ScaffoldedResponse } from "@/components/track-b/ScaffoldedResponse";
import { PushToTalkInput } from "@/components/voice/PushToTalkInput";
import { ReadAloudButton } from "@/components/voice/ReadAloudButton";
import { BalanceScale } from "@/components/widgets/BalanceScale";
import { FractionRemainderSlots } from "@/components/widgets/FractionRemainderSlots";
import { LogicDeductionGrid } from "@/components/widgets/LogicDeductionGrid";
import { NumberLineBarModel } from "@/components/widgets/NumberLineBarModel";
import skillGraphData from "@/curriculum/skill-graph.json";
import type { InputMode, SkillNode, TrackBCard, WidgetPayload } from "@/lib/types";
import { buildQuestMapView, type QuestMapNodeView } from "@/session/quest-map";

const NODES = skillGraphData as SkillNode[];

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

export default function PlayPage() {
  const [sessionId, setSessionId] = useState<string>("dev-session-1");
  const [mapNodes, setMapNodes] = useState<QuestMapNodeView[]>(() =>
    buildQuestMapView(NODES, new Map()),
  );
  const [activeNodeId, setActiveNodeId] = useState<string>(NODES[0].id);
  const [activeCard, setActiveCard] = useState<ActiveCardResponse | null>(null);
  const [answer, setAnswer] = useState("");
  const [hintCount, setHintCount] = useState<0 | 1 | 2>(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [coachSource, setCoachSource] = useState<
    "gemini" | "static" | "fallback" | "deterministic" | null
  >(null);
  const [solved, setSolved] = useState(false);
  const [walkthrough, setWalkthrough] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isBossAttempt, setIsBossAttempt] = useState(false);
  const [nodeProgress, setNodeProgress] = useState<NodeProgressSummary | null>(null);
  const [newlyUnlocked, setNewlyUnlocked] = useState<Array<{ id: string; title: string }>>([]);
  const [stepDownNodeId, setStepDownNodeId] = useState<string | null>(null);
  const [wrapped, setWrapped] = useState(false);
  const [activeSeconds, setActiveSeconds] = useState(0);
  const [maxMinutes, setMaxMinutes] = useState(25);
  const [arcPhase, setArcPhase] = useState<"warmup" | "frontier" | "closer" | "wrapped">("warmup");
  const [authState, setAuthState] = useState<"loading" | "unpaired" | "locked" | "ready">("loading");
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  async function loadCard(nodeId: string, bossMode: boolean = false, prevSeed?: string) {
    setActiveNodeId(nodeId);
    setAnswer("");
    setHintCount(0);
    setFeedback(null);
    setCoachSource(null);
    setSolved(false);
    setWalkthrough(false);
    setIsBossAttempt(bossMode);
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
    const res = await fetch(`/api/session/next-card?${query.toString()}`);
    if (!res.ok) return;
    const data = (await res.json()) as ActiveCardResponse;
    setActiveCard(data);
  }

  function startSession() {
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
        // Stay on dev preview state when backend is unconfigured.
      });

    void loadCard(NODES[0].id, false);
  }

  useEffect(() => {
    fetch("/api/child/status")
      .then((res) => (res.ok ? res.json() : { paired: false, unlocked: false }))
      .then((status: { paired?: boolean; unlocked?: boolean }) => {
        if (!status.paired) {
          setAuthState("unpaired");
          return;
        }
        if (!status.unlocked) {
          setAuthState("locked");
          return;
        }
        setAuthState("ready");
        startSession();
      })
      .catch(() => setAuthState("unpaired"));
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
          // Ignore transient network errors during heartbeat.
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
      body: JSON.stringify({ pin }),
    });
    const data = (await res.json()) as { unlocked?: boolean; error?: string };
    if (!res.ok || !data.unlocked) {
      setPinError(data.error ?? "Incorrect PIN");
      setPinInput("");
      return;
    }
    setAuthState("ready");
    startSession();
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
          answer: answer,
          input_mode: "text",
          hint_count: hintCount,
          request_hint: true,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        hint_count?: 0 | 1 | 2;
        coach_source?: "gemini" | "static" | "fallback" | "deterministic";
      };
      setFeedback(data.reply ?? "Try breaking the problem into one smaller step.");
      setCoachSource(data.coach_source ?? "static");
      if (data.hint_count !== undefined) setHintCount(data.hint_count);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitAnswer(value: string, mode: InputMode) {
    if (!activeCard || !value.trim() || submitting || solved) return;
    setSubmitting(true);
    try {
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
          is_boss_attempt: isBossAttempt,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        hint_count?: 0 | 1 | 2;
        correct?: boolean;
        walkthrough?: boolean;
        coach_source?: "gemini" | "static" | "fallback" | "deterministic" | "walkthrough";
        node_progress?: NodeProgressSummary;
        step_down_node_id?: string | null;
        newly_unlocked_nodes?: Array<{ id: string; title: string }>;
        quest_map?: QuestMapNodeView[];
      };

      setFeedback(data.reply ?? "Checked.");
      setCoachSource(
        data.coach_source === "walkthrough" ? "static" : (data.coach_source ?? null),
      );
      if (data.quest_map) setMapNodes(data.quest_map);
      if (data.node_progress) setNodeProgress(data.node_progress);
      if (data.newly_unlocked_nodes) setNewlyUnlocked(data.newly_unlocked_nodes);
      if (data.step_down_node_id) setStepDownNodeId(data.step_down_node_id);

      if (data.correct) {
        setSolved(true);
        setWalkthrough(false);
        setHintCount(0);
      } else if (data.walkthrough) {
        setWalkthrough(true);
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
        activeCard.widget?.kind === "logic_grid"),
  );

  if (authState === "loading") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-medium text-slate-600">Loading Quest Workspace...</p>
      </main>
    );
  }

  if (authState === "unpaired") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900">This Device Isn&apos;t Paired Yet</h1>
        <p className="text-sm text-slate-600">
          Ask a parent to sign in and pair this device before starting a quest.
        </p>
        <Link
          href="/parent"
          className="min-h-12 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white hover:bg-indigo-700"
        >
          Parent: Pair This Device →
        </Link>
      </main>
    );
  }

  if (authState === "locked") {
    return (
      <main className="mx-auto flex min-h-screen max-w-xs flex-col items-center justify-center gap-5 p-6 text-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">Enter Your 4-Digit PIN</h1>
          <p className="text-sm text-slate-600">Unlock your Quest Map to play.</p>
        </div>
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
        <div className="grid w-full grid-cols-3 gap-3">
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
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Quest Complete for Today</h1>
        <p className="text-slate-600">
          Your daily timer is done. Come back tomorrow for the next Boss Stage!
        </p>
      </main>
    );
  }

  const remainingSeconds = Math.max(0, maxMinutes * 60 - activeSeconds);
  const minsLeft = Math.floor(remainingSeconds / 60);
  const secsLeft = remainingSeconds % 60;
  const countdownText = `${String(minsLeft).padStart(2, "0")}:${String(secsLeft).padStart(2, "0")} left`;
  const phaseLabel =
    arcPhase === "warmup" ? "Warm-up" : arcPhase === "closer" ? "Wrap-up" : "Frontier";

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quest Workspace</h1>
          <p className="text-xs text-slate-500">Pick an unlocked node on the map to play.</p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            remainingSeconds <= 300
              ? "bg-amber-100 text-amber-800"
              : "bg-indigo-100 text-indigo-800"
          }`}
        >
          {countdownText} · {phaseLabel}
        </span>
      </header>

      {remainingSeconds <= 300 && remainingSeconds > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900">
          5 minutes left — finish this card for a strong closer!
        </div>
      )}

      <QuestMap
        nodes={mapNodes}
        activeNodeId={activeNodeId}
        onSelectNode={(nodeId) => {
          const target = mapNodes.find((n) => n.id === nodeId);
          void loadCard(nodeId, Boolean(target?.bossReady));
        }}
      />

      {activeCard && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">
                  {activeCard.node.title}
                </p>
                {isBossAttempt && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    Boss Stage (No Hints)
                  </span>
                )}
                {activeMapNode?.status === "mastered" && !isBossAttempt && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    Mastered
                  </span>
                )}
                {nodeProgress && activeCard.node.id === activeNodeId && !activeMapNode?.status?.includes("mastered") && (
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                    Streak: {Math.min(3, nodeProgress.streak)}/3
                  </span>
                )}
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-900">
                {activeCard.track === "A" ? activeCard.prompt : activeCard.card?.prompt}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <ReadAloudButton
                text={
                  activeCard.track === "A"
                    ? (activeCard.prompt ?? "")
                    : `${activeCard.card?.passage ?? ""} ${activeCard.card?.prompt ?? ""}`
                }
              />
              <button
                type="button"
                onClick={() =>
                  void loadCard(
                    activeCard.node.id,
                    Boolean(activeMapNode?.bossReady),
                    activeCard.card_seed,
                  )
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                New Problem
              </button>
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
            />
          )}
          {activeCard.track === "A" && activeCard.widget?.kind === "balance_scale" && (
            <BalanceScale key={activeCard.card_seed} widget={activeCard.widget} />
          )}
          {activeCard.track === "B" && activeCard.card && (
            <ScaffoldedResponse
              key={activeCard.card_seed}
              card={activeCard.card}
              value={answer}
              onChange={setAnswer}
            />
          )}

          {walkthrough ? (
            <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
              <p className="text-sm font-bold text-amber-950">Walkthrough</p>
              <p className="text-sm text-amber-900">{feedback}</p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    void loadCard(
                      activeCard.node.id,
                      Boolean(activeMapNode?.bossReady),
                      activeCard.card_seed,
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
                    Ask AI Coach ({2 - hintCount} left)
                  </button>
                )}
              </div>

              <PushToTalkInput
                nodeId={activeCard.node.id}
                onSend={(text, mode) => {
                  setAnswer(text);
                  void submitAnswer(text, mode);
                }}
              />
            </>
          ) : (
            <div className="space-y-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-base font-bold text-emerald-900">
                  {feedback ?? "Solved!"}
                </p>
                {nodeProgress && (
                  <span className="rounded-full bg-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                    {nodeProgress.status === "mastered"
                      ? "Node Mastered!"
                      : nodeProgress.boss_ready
                        ? "Boss Stage Ready!"
                        : `Streak ${nodeProgress.streak}/3`}
                  </span>
                )}
              </div>

              {newlyUnlocked.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  Unlocked on Quest Map:{" "}
                  <strong>{newlyUnlocked.map((n) => n.title).join(", ")}</strong>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    void loadCard(
                      activeCard.node.id,
                      Boolean(nodeProgress?.boss_ready),
                      activeCard.card_seed,
                    )
                  }
                  className="min-h-12 rounded-xl bg-emerald-600 px-6 text-base font-bold text-white hover:bg-emerald-700"
                >
                  {nodeProgress?.boss_ready ? "Challenge Boss Stage →" : "Next Problem →"}
                </button>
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
            <div className="space-y-2 rounded-xl border border-indigo-200 bg-white p-4 text-sm font-medium text-slate-800">
              <div className="flex items-center justify-between gap-2">
                {coachSource && (
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      coachSource === "gemini"
                        ? "bg-purple-100 text-purple-800"
                        : coachSource === "fallback"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {coachSource === "gemini"
                      ? "Gemini AI Coach"
                      : coachSource === "fallback"
                        ? "Offline Fallback"
                        : "Quick Hint"}
                  </span>
                )}
                <ReadAloudButton text={feedback} label="Listen" />
              </div>
              <p>{feedback}</p>
              {stepDownNodeId && (
                <button
                  type="button"
                  onClick={() => void loadCard(stepDownNodeId, false)}
                  className="rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-200"
                >
                  Practice prerequisite step first →
                </button>
              )}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
