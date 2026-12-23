"use client";

import { useState } from "react";
import { InteractivePassage } from "@/components/track-b/InteractivePassage";
import type { TrackBCard } from "@/lib/types";

export function ScaffoldedResponse({
  card,
  value,
  onChange,
  onSubmit,
}: {
  card: TrackBCard;
  value: string;
  onChange: (nextValue: string) => void;
  onSubmit?: () => void;
}) {
  const [claim, setClaim] = useState("");
  const [because, setBecause] = useState("");
  const [clue, setClue] = useState("");
  const [showVocabHelper, setShowVocabHelper] = useState(false);

  const allSlotsFilled = Boolean(claim.trim() && because.trim() && clue.trim());

  function updateSlots(nextClaim: string, nextBecause: string, nextClue: string) {
    setClaim(nextClaim);
    setBecause(nextBecause);
    setClue(nextClue);
    const trimmedClaim = nextClaim.trim();
    const trimmedBecause = nextBecause.trim();
    const trimmedClue = nextClue.trim();
    if (trimmedClaim && trimmedBecause && trimmedClue) {
      onChange(
        `My claim: ${trimmedClaim}. Because: ${trimmedBecause}. Clue from the text: ${trimmedClue}.`,
      );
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
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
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
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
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
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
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
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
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
