"use client";

import { useState } from "react";
import { InteractivePassage } from "@/components/track-b/InteractivePassage";
import type { TrackBCard } from "@/lib/types";

type StampChoice = "FACT" | "INFERENCE" | "OPINION";

export function ScaffoldedResponse({
  card,
  value,
  onChange,
  onSubmit,
  steelmanCleared = false,
  debateRound = 1,
  debateObjection = null,
}: {
  card: TrackBCard;
  value: string;
  onChange: (nextValue: string) => void;
  onSubmit?: () => void;
  steelmanCleared?: boolean;
  debateRound?: 1 | 2;
  debateObjection?: string | null;
}) {
  const [claim, setClaim] = useState("");
  const [because, setBecause] = useState("");
  const [clue, setClue] = useState("");
  const [pitchA, setPitchA] = useState("");
  const [pitchB, setPitchB] = useState("");
  const [position, setPosition] = useState(50);
  const [conceptReason, setConceptReason] = useState("");
  const [stamps, setStamps] = useState<Array<StampChoice | "">>(() =>
    (card.statements ?? []).map(() => ""),
  );
  const [showVocabHelper, setShowVocabHelper] = useState(false);

  const allSlotsFilled = Boolean(claim.trim() && because.trim() && clue.trim());
  const allPitchesFilled = Boolean(pitchA.trim() && pitchB.trim());

  function updateSlots(nextClaim: string, nextBecause: string, nextClue: string) {
    setClaim(nextClaim);
    setBecause(nextBecause);
    setClue(nextClue);
    const c = nextClaim.trim();
    const b = nextBecause.trim();
    const cl = nextClue.trim();
    if (c && b && cl) {
      onChange(`My claim: ${c}. Because: ${b}. Clue from the text: ${cl}.`);
    } else {
      onChange("");
    }
  }

  function updatePitches(nextA: string, nextB: string) {
    setPitchA(nextA);
    setPitchB(nextB);
    const a = nextA.trim();
    const b = nextB.trim();
    if (a && b) {
      onChange(
        `For ${card.audience_a ?? "School Principal"}: ${a} | For ${card.audience_b ?? "Younger Kid"}: ${b}`,
      );
    } else {
      onChange("");
    }
  }

  function handleStampSelect(idx: number, choice: StampChoice) {
    const next = [...stamps];
    next[idx] = choice;
    setStamps(next);
    if (next.length > 0 && next.every(Boolean)) {
      onChange(next.join(","));
    } else {
      onChange("");
    }
  }

  function handleSlotKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && allSlotsFilled) {
      e.preventDefault();
      onSubmit?.();
    }
  }

  // 1) Fact / Opinion / Inference Stamp Sorter
  if (card.card_mode === "stamp_sort" && card.statements?.length) {
    const allStamped = stamps.length === card.statements.length && stamps.every(Boolean);
    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
          <div className="mt-1">
            <InteractivePassage passage={card.passage} />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Stamp each statement: FACT, INFERENCE, or OPINION
          </p>
          {!allStamped && (
            <span className="text-xs text-slate-500">Stamp all {card.statements.length}</span>
          )}
        </div>
        <div className="space-y-3">
          {card.statements.map((stmt, idx) => {
            const current = stamps[idx] ?? "";
            return (
              <div
                key={`${idx}-${stmt.text}`}
                className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <p className="text-sm font-medium text-slate-900">
                  {idx + 1}. {stmt.text}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(["FACT", "INFERENCE", "OPINION"] as StampChoice[]).map((label) => {
                    const active = current === label;
                    const activeStyle =
                      label === "FACT"
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : label === "INFERENCE"
                          ? "border-amber-500 bg-amber-500 text-white"
                          : "border-sky-600 bg-sky-600 text-white";
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => handleStampSelect(idx, label)}
                        className={`min-h-11 rounded-xl border px-3.5 text-xs font-bold transition ${
                          active
                            ? activeStyle
                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {label === "FACT"
                          ? "📷 FACT"
                          : label === "INFERENCE"
                            ? "🔍 INFERENCE"
                            : "💬 OPINION"}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 2) Weasel-Word X-Ray
  if (card.card_mode === "weasel_xray" && card.weasel_options?.length) {
    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
          <div className="mt-1">
            <InteractivePassage passage={card.passage} />
          </div>
        </div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Tap the sneaky weasel phrase that exposes it
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {card.weasel_options.map((opt, idx) => {
            const selected = value === String(idx) || value === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onChange(String(idx))}
                className={`min-h-12 rounded-xl border p-3 text-left text-sm font-semibold transition ${
                  selected
                    ? "border-indigo-600 bg-indigo-50 text-indigo-950"
                    : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 3) AI Hallucination Hunter / Source Check
  if (card.card_mode === "source_check" && card.source_log?.length) {
    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
          <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
              Verified Field Log (Ground Truth)
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-emerald-950">
              {card.source_log.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          </div>
        </div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Tap the sentence from the bot briefing that does NOT match the Field Log
        </p>
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          {card.sentences.map((sentence, idx) => {
            const selected = value === String(idx);
            return (
              <button
                key={sentence}
                type="button"
                onClick={() => onChange(String(idx))}
                className={`min-h-11 w-full rounded-xl border p-3 text-left text-sm leading-relaxed transition ${
                  selected
                    ? "border-rose-500 bg-rose-50 font-medium text-rose-950"
                    : "border-slate-200 bg-white text-slate-800 hover:bg-slate-100"
                }`}
              >
                {sentence}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 4) Mini-Debate Arena (Steelman Gate -> 2-Round Calm Devil's Advocate)
  if (card.card_mode === "debate_spar" && card.steelman_choices?.length) {
    if (!steelmanCleared) {
      return (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
            <div className="mt-1">
              <InteractivePassage passage={card.passage} />
            </div>
          </div>
          <p className="text-xs font-bold uppercase tracking-wide text-indigo-700">
            Step 1 — Steelman Gate: Pick the fairest, strongest version of the other side
          </p>
          <div className="space-y-2">
            {card.steelman_choices.map((opt, idx) => {
              const selected = value === String(idx);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChange(String(idx))}
                  className={`min-h-12 w-full rounded-xl border p-3 text-left text-sm transition ${
                    selected
                      ? "border-indigo-600 bg-indigo-50 font-semibold text-indigo-950"
                      : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
          <div className="mt-1">
            <InteractivePassage passage={card.passage} />
          </div>
        </div>
        {debateObjection && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            <p className="text-xs font-bold uppercase tracking-wide text-amber-800">
              Fair Counterpoint
            </p>
            <p className="mt-1 font-medium">{debateObjection}</p>
          </div>
        )}
        <div className="space-y-2">
          {debateRound === 1 && (
            <p className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-xs font-medium text-indigo-900">
              Think like an Imaginary Disagreer: what&apos;s the strongest reason someone else might give?
            </p>
          )}
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {debateRound === 1
              ? "Round 1 — State your claim, reason, and one clue"
              : "Round 2 — Answer that objection (or refine your plan!)"}
          </p>
          <textarea
            rows={4}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              debateRound === 1
                ? "I think... because... and one clue is..."
                : "Good point about..., so I would..."
            }
            className="w-full rounded-xl border border-slate-300 p-3 text-base"
          />
        </div>
      </div>
    );
  }

  // 5) Audience Shifter (Dual Listener Pitch)
  if (card.card_mode === "audience_shift") {
    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
          <div className="mt-1">
            <InteractivePassage passage={card.passage} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Pitch the same true goal to two different listeners
          </p>
          {!allPitchesFilled && (
            <span className="text-xs text-slate-500">Fill both pitches to submit</span>
          )}
        </div>
        <label className="block space-y-1">
          <span className="text-sm font-bold text-slate-800">
            To: {card.audience_a ?? "School Principal"}
          </span>
          <input
            type="text"
            value={pitchA}
            onChange={(e) => updatePitches(e.target.value, pitchB)}
            placeholder="Keep it simple and clear for this listener..."
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-bold text-slate-800">
            To: {card.audience_b ?? "Younger Kid"}
          </span>
          <input
            type="text"
            value={pitchB}
            onChange={(e) => updatePitches(pitchA, e.target.value)}
            placeholder="Focus on facts, fairness, or costs..."
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
          />
        </label>
      </div>
    );
  }

  // 6) P4C If-Machine Concept Line
  if (card.card_mode === "concept_line") {
    function updateConceptLine(nextPos: number, nextReason: string) {
      setPosition(nextPos);
      setConceptReason(nextReason);
      const trimmed = nextReason.trim();
      if (trimmed) {
        onChange(`Position: ${nextPos}%. My reason: ${trimmed}`);
      } else {
        onChange("");
      }
    }

    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
          <div className="mt-1">
            <InteractivePassage passage={card.passage} />
          </div>
        </div>
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
            <span>{card.left_pole ?? "Strongly Agree"}</span>
            <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-indigo-800">
              {position}%
            </span>
            <span>{card.right_pole ?? "Strongly Disagree"}</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={position}
            aria-label="Concept line position"
            onChange={(e) => updateConceptLine(Number(e.target.value), conceptReason)}
            className="min-h-11 w-full cursor-pointer accent-indigo-600"
          />
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Explain your reasoning in 1–2 sentences
          </span>
          <textarea
            rows={3}
            value={conceptReason}
            onChange={(e) => updateConceptLine(position, e.target.value)}
            placeholder="I placed my marker here because..."
            className="w-full rounded-xl border border-slate-300 p-3 text-base"
          />
        </label>
        {card.if_stretch && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            <p className="text-xs font-bold uppercase tracking-wide text-amber-800">
              What if...?
            </p>
            <p className="mt-1 font-medium">{card.if_stretch}</p>
          </div>
        )}
      </div>
    );
  }

  // Default Rung 1 / 2 / 3
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div>
        <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
        {card.rung !== 1 && (
          <div className="mt-1">
            <InteractivePassage passage={card.passage} />
          </div>
        )}
      </div>

      {card.rung === 1 && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Rung 1 — Tap the evidence sentence
          </p>
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            {card.sentences.map((sentence, idx) => {
              const selected = value === String(idx);
              return (
                <button
                  key={sentence}
                  type="button"
                  onClick={() => onChange(String(idx))}
                  className={`min-h-11 w-full rounded-xl border p-3 text-left text-sm leading-relaxed transition ${
                    selected
                      ? "border-indigo-500 bg-indigo-50 font-medium text-indigo-900"
                      : "border-slate-200 bg-white text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  {sentence}
                </button>
              );
            })}
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowVocabHelper((prev) => !prev)}
              aria-expanded={showVocabHelper}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <span>Need a word meaning?</span>
              <span aria-hidden="true" className="text-[10px] text-slate-400">
                {showVocabHelper ? "▲" : "▼"}
              </span>
            </button>
            {showVocabHelper && (
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3">
                <InteractivePassage passage={card.passage} />
              </div>
            )}
          </div>
        </div>
      )}

      {card.rung === 2 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Rung 2 — 3-Slot Argument Builder
            </p>
            {!allSlotsFilled && (
              <p className="text-xs text-slate-500">Fill all 3 boxes to submit</p>
            )}
          </div>
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-slate-700">My claim</span>
            <input
              type="text"
              value={claim}
              onChange={(e) => updateSlots(e.target.value, because, clue)}
              onKeyDown={handleSlotKeyDown}
              placeholder="Write your choice or answer..."
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-slate-700">Because</span>
            <input
              type="text"
              value={because}
              onChange={(e) => updateSlots(claim, e.target.value, clue)}
              onKeyDown={handleSlotKeyDown}
              placeholder="Explain why..."
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-slate-700">Clue from the text</span>
            <input
              type="text"
              value={clue}
              onChange={(e) => updateSlots(claim, because, e.target.value)}
              onKeyDown={handleSlotKeyDown}
              placeholder="Share one clue from the story..."
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
            />
          </label>
        </div>
      )}

      {card.rung === 3 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Rung 3 — Write 2–4 sentences (spelling does not count against you)
          </p>
          <textarea
            rows={4}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Write your idea, your reason, and one clue from the story..."
            className="w-full rounded-xl border border-slate-300 p-3 text-base"
          />
        </div>
      )}
    </div>
  );
}
