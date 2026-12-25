"use client";

import { useEffect, useState } from "react";
import { PushToTalkInput } from "@/components/voice/PushToTalkInput";
import { ReadAloudButton } from "@/components/voice/ReadAloudButton";
import { TrackAWidgetRenderer } from "@/components/widgets/TrackAWidgetRenderer";
import type { SkillNode, WidgetPayload } from "@/lib/types";

interface LessonBlueprint {
  big_idea: string;
  mental_model: string;
  when_to_use: string;
  common_trap: string;
}

interface TwinWorkedExample {
  track: "A" | "B";
  card_seed: string;
  title?: string;
  passage?: string;
  prompt: string;
  widget?: WidgetPayload;
  steps: string[];
  final_answer: string;
  micro_check: {
    prompt: string;
    choices: string[];
    correct_index: number;
    explanation: string;
  };
}

interface LessonPayload {
  stepped_down: boolean;
  used_current_question?: boolean;
  must_swap_after?: boolean;
  original_node: { id: string; title: string };
  target_node: SkillNode;
  blueprint: LessonBlueprint;
  twin: TwinWorkedExample | null;
  max_qa_turns: number;
}

export function TeachMeSheet({
  nodeId,
  activeCardSeed,
  sessionId,
  autoReadAloud = false,
  initialUseCurrentQuestion = false,
  onClose,
  onFinish,
  onStepDownPractice,
}: {
  nodeId: string;
  activeCardSeed?: string;
  sessionId?: string | null;
  autoReadAloud?: boolean;
  initialUseCurrentQuestion?: boolean;
  onClose: (mustSwap?: boolean) => void;
  onFinish: (lessonNodeId: string, mustSwap?: boolean) => void;
  onStepDownPractice: (prereqNode: SkillNode, originalNode: { id: string; title: string }) => void;
}) {
  const [lesson, setLesson] = useState<LessonPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [beat, setBeat] = useState<1 | 2 | 3>(1);
  const [revealedSteps, setRevealedSteps] = useState(1);

  // Beat 3 micro-check state
  const [pickedCheck, setPickedCheck] = useState<number | null>(null);
  const [checkFeedback, setCheckFeedback] = useState<string | null>(null);
  const [checkPassed, setCheckPassed] = useState(false);

  // "Still Confused" Q&A state
  const [qaOpen, setQaOpen] = useState(false);
  const [qaInput, setQaInput] = useState("");
  const [qaCount, setQaCount] = useState(0);
  const [qaLoading, setQaLoading] = useState(false);
  const [qaHistory, setQaHistory] = useState<Array<{ q: string; a: string }>>([]);

  async function fetchLesson(skipPrereqStepdown = false, useCurrentQuestion = initialUseCurrentQuestion) {
    setLoading(true);
    setError(null);
    setBeat(1);
    setRevealedSteps(1);
    setPickedCheck(null);
    setCheckFeedback(null);
    setCheckPassed(false);
    setQaHistory([]);
    setQaCount(0);
    setQaInput("");
    try {
      const res = await fetch("/api/tutor/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          node_id: nodeId,
          active_card_seed: activeCardSeed,
          skip_prereq_stepdown: skipPrereqStepdown,
          use_current_question: useCurrentQuestion,
        }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error ?? "Could not load lesson.");
      }
      const data = (await res.json()) as LessonPayload;
      setLesson(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load lesson.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchLesson(false, initialUseCurrentQuestion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeId, activeCardSeed, initialUseCurrentQuestion]);

  async function askFollowUp(mode: "simpler" | "question", overrideQuestion?: string) {
    if (!lesson?.twin || qaLoading) return;
    const questionText =
      mode === "simpler"
        ? "Explain this step simpler"
        : (overrideQuestion ?? qaInput).trim();
    if (mode === "question" && !questionText) return;

    setQaLoading(true);
    try {
      const res = await fetch("/api/tutor/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ask",
          node_id: lesson.target_node.id,
          active_card_seed: activeCardSeed,
          used_current_question: Boolean(lesson.used_current_question),
          twin_prompt: lesson.twin.prompt,
          twin_steps: lesson.twin.steps,
          focused_step_index: Math.max(0, revealedSteps - 1),
          question: questionText,
          mode,
          qa_turn_count: qaCount,
        }),
      });
      const data = (await res.json()) as { reply?: string; qa_turn_count?: number };
      const reply = data.reply ?? "Focus on the highlighted example step above and try again!";
      setQaHistory((prev) => [...prev, { q: questionText, a: reply }]);
      setQaCount(typeof data.qa_turn_count === "number" ? data.qa_turn_count : qaCount + 1);
      setQaInput("");
    } catch {
      setQaHistory((prev) => [
        ...prev,
        { q: questionText, a: "Couldn't reach the tutor right now. Re-read the example step above!" },
      ]);
    } finally {
      setQaLoading(false);
    }
  }

  function handleCheckPick(idx: number) {
    if (!lesson?.twin) return;
    setPickedCheck(idx);
    if (idx === lesson.twin.micro_check.correct_index) {
      setCheckPassed(true);
      setCheckFeedback(`Nice! ${lesson.twin.micro_check.explanation}`);
    } else {
      setCheckPassed(false);
      setCheckFeedback("Not quite yet—peek at the steps on the example and try another option!");
    }
  }

  const maxQa = lesson?.max_qa_turns ?? 3;
  const twinSteps = lesson?.twin?.steps ?? [];
  const allStepsShown = revealedSteps >= twinSteps.length;

  const beatReadText = lesson
    ? beat === 1
      ? `${lesson.target_node.title}. ${lesson.blueprint.big_idea} ${lesson.blueprint.mental_model} Watch out for: ${lesson.blueprint.common_trap}`
      : beat === 2 && lesson.twin
        ? `Worked example: ${lesson.twin.prompt}. ${lesson.twin.steps.slice(0, revealedSteps).join(" ")}`
        : lesson.twin
          ? `Quick check: ${lesson.twin.micro_check.prompt}`
          : ""
    : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-2 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Guided mini-lesson"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-indigo-50/70 px-5 py-3.5">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
              Guided Mini-Lesson
            </p>
            <h2 className="text-lg font-extrabold text-slate-900">
              {lesson?.target_node.title ?? "Loading lesson..."}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {beatReadText && (
              <ReadAloudButton text={beatReadText} label="Listen" autoPlay={autoReadAloud && beat === 1} />
            )}
            <button
              type="button"
              onClick={() => onClose(Boolean(lesson?.must_swap_after))}
              className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Close
            </button>
          </div>
        </header>

        {/* Progress Dots */}
        <div className="flex items-center justify-center gap-2 border-b border-slate-100 bg-white px-5 py-2.5 text-xs font-bold">
          {[
            { num: 1 as const, label: "1. Big Idea" },
            { num: 2 as const, label: "2. Example" },
            { num: 3 as const, label: "3. Try 1 Step" },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              disabled={!lesson}
              onClick={() => setBeat(s.num)}
              className={`rounded-full px-3 py-1 transition ${
                beat === s.num
                  ? "bg-indigo-600 text-white"
                  : beat > s.num
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-500"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {loading ? (
            <div className="py-12 text-center text-sm font-semibold text-slate-500">
              Preparing your 1-minute lesson...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-900">
              {error}
            </div>
          ) : lesson ? (
            <>
              {!lesson.used_current_question && activeCardSeed && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs">
                  <span className="font-medium text-indigo-950">
                    Want me to walk through your exact question instead?
                  </span>
                  <button
                    type="button"
                    onClick={() => void fetchLesson(true, true)}
                    className="rounded-lg bg-white px-3 py-1.5 font-bold text-indigo-700 shadow-sm ring-1 ring-indigo-200 hover:bg-indigo-100"
                  >
                    Teach me THIS exact question as an example (then skip to a new one)
                  </button>
                </div>
              )}

              {lesson.stepped_down && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950">
                  <span>
                    Let&apos;s build the foundation first: <strong>{lesson.target_node.title}</strong>{" "}
                    will make <strong>{lesson.original_node.title}</strong> click!
                  </span>
                  <button
                    type="button"
                    onClick={() => void fetchLesson(true, false)}
                    className="font-bold text-indigo-700 underline hover:text-indigo-900"
                  >
                    Stay on {lesson.original_node.title} instead
                  </button>
                </div>
              )}

              {beat === 1 && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-indigo-700">
                      The Big Idea
                    </p>
                    <p className="mt-1 text-base font-bold leading-snug text-slate-900">
                      {lesson.blueprint.big_idea}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-sky-700">
                      How to Picture It
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-800">
                      {lesson.blueprint.mental_model}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-amber-800">
                      Common Trap to Watch For
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-800">
                      {lesson.blueprint.common_trap}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setBeat(2)}
                    className="min-h-12 w-full rounded-xl bg-indigo-600 px-5 text-base font-bold text-white hover:bg-indigo-700"
                  >
                    See an Example →
                  </button>
                </div>
              )}

              {beat === 2 && lesson.twin && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                      {lesson.used_current_question
                        ? "Teaching Your Exact Question (We'll load a fresh one next!)"
                        : "Practice Example (Not Your Graded Problem)"}
                    </p>
                    <p className="mt-1 text-base font-bold text-slate-900">
                      {lesson.twin.prompt}
                    </p>
                    {lesson.twin.passage && (
                      <p className="mt-2 rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-700">
                        {lesson.twin.passage}
                      </p>
                    )}
                  </div>

                  {lesson.twin.widget && (
                    <div className="pointer-events-none opacity-95">
                      <TrackAWidgetRenderer
                        cardSeed={lesson.twin.card_seed}
                        widget={lesson.twin.widget}
                        selectedAnswer=""
                        onSelectAnswer={() => {}}
                        disabled
                        replayMode
                      />
                    </div>
                  )}

                  <ol className="space-y-2">
                    {twinSteps.slice(0, revealedSteps).map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3.5 py-2.5 text-sm text-slate-900"
                      >
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>

                  {!allStepsShown ? (
                    <button
                      type="button"
                      onClick={() => setRevealedSteps((n) => Math.min(twinSteps.length, n + 1))}
                      className="min-h-12 w-full rounded-xl bg-indigo-600 px-5 text-base font-bold text-white hover:bg-indigo-700"
                    >
                      Next Step ({revealedSteps}/{twinSteps.length}) →
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setBeat(3)}
                      className="min-h-12 w-full rounded-xl bg-emerald-600 px-5 text-base font-bold text-white hover:bg-emerald-700"
                    >
                      Try One Step With Me →
                    </button>
                  )}
                </div>
              )}

              {beat === 3 && lesson.twin && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-700">
                      Quick Check (Zero Penalty)
                    </p>
                    <p className="mt-1 text-base font-bold text-slate-900">
                      {lesson.twin.micro_check.prompt}
                    </p>
                  </div>

                  <div className="grid gap-2">
                    {lesson.twin.micro_check.choices.map((choice, idx) => {
                      const isPicked = pickedCheck === idx;
                      const isRight = idx === lesson.twin!.micro_check.correct_index;
                      return (
                        <button
                          key={`${idx}-${choice}`}
                          type="button"
                          onClick={() => handleCheckPick(idx)}
                          className={`min-h-12 rounded-xl border-2 px-4 py-2.5 text-left text-sm font-bold transition ${
                            checkPassed && isRight
                              ? "border-emerald-500 bg-emerald-50 text-emerald-950"
                              : isPicked && !isRight
                                ? "border-rose-300 bg-rose-50 text-rose-900"
                                : "border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40"
                          }`}
                        >
                          {choice}
                        </button>
                      );
                    })}
                  </div>

                  {checkFeedback && (
                    <div
                      className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${
                        checkPassed
                          ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                          : "border-amber-300 bg-amber-50 text-amber-900"
                      }`}
                    >
                      {checkFeedback}
                    </div>
                  )}

                  {checkPassed && (
                    <button
                      type="button"
                      onClick={() => {
                        if (lesson.stepped_down) {
                          onStepDownPractice(lesson.target_node, lesson.original_node);
                        } else {
                          onFinish(lesson.target_node.id, Boolean(lesson.must_swap_after));
                        }
                      }}
                      className="min-h-12 w-full rounded-xl bg-emerald-600 px-5 text-base font-bold text-white hover:bg-emerald-700"
                    >
                      {lesson.used_current_question
                        ? "Got It — Give Me the Next Question →"
                        : lesson.stepped_down
                          ? `Practice ${lesson.target_node.title} →`
                          : "I'm Ready — Try It Myself! →"}
                    </button>
                  )}
                </div>
              )}

              {/* Still Confused Escape Valve */}
              {lesson.twin && (
                <div className="space-y-2 border-t border-slate-200 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setQaOpen((o) => !o)}
                      className="text-xs font-bold text-indigo-700 hover:text-indigo-900"
                    >
                      {qaOpen ? "Hide Help" : "Still confused? Ask a quick question"}
                    </button>
                    <button
                      type="button"
                      disabled={qaLoading || qaCount >= maxQa}
                      onClick={() => {
                        setQaOpen(true);
                        void askFollowUp("simpler");
                      }}
                      className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
                    >
                      Explain it simpler ({Math.max(0, maxQa - qaCount)} left)
                    </button>
                  </div>

                  {qaOpen && (
                    <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                      {qaHistory.map((item, i) => (
                        <div key={i} className="space-y-1 text-xs">
                          <p className="font-bold text-slate-700">You: {item.q}</p>
                          <p className="rounded-lg bg-white px-3 py-2 text-slate-900">
                            {item.a}
                          </p>
                        </div>
                      ))}
                      {qaCount < maxQa ? (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <input
                              id="lesson-qa-input"
                              name="lesson-qa-input"
                              type="text"
                              value={qaInput}
                              onChange={(e) => setQaInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  void askFollowUp("question");
                                }
                              }}
                              placeholder="Ask why a step works..."
                              className="min-h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                            />
                            <button
                              type="button"
                              disabled={qaLoading || !qaInput.trim()}
                              onClick={() => void askFollowUp("question")}
                              className="min-h-10 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700 disabled:bg-slate-300"
                            >
                              {qaLoading ? "..." : "Ask"}
                            </button>
                          </div>
                          <PushToTalkInput
                            nodeId={lesson.target_node.id}
                            sessionId={sessionId}
                            onSend={(transcript) => void askFollowUp("question", transcript)}
                          />
                        </div>
                      ) : (
                        <p className="text-xs font-semibold text-slate-500">
                          All {maxQa} quick questions used—try the example check above!
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
