"use client";

import { useState } from "react";
import { InteractivePassage } from "@/components/track-b/InteractivePassage";
import type { TrackBCard } from "@/lib/types";

export function ScaffoldedResponse({
  card,
  value,
  onChange,
}: {
  card: TrackBCard;
  value: string;
  onChange: (nextValue: string) => void;
}) {
  const [claim, setClaim] = useState("");
  const [because, setBecause] = useState("");
  const [clue, setClue] = useState("");

  function updateSlots(nextClaim: string, nextBecause: string, nextClue: string) {
    setClaim(nextClaim);
    setBecause(nextBecause);
    setClue(nextClue);
    onChange(`My claim: ${nextClaim}. Because: ${nextBecause}. Clue from the text: ${nextClue}.`);
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div>
        <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
        <div className="mt-1">
          <InteractivePassage passage={card.passage} />
        </div>
      </div>

      {card.rung === 1 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Rung 1 — Tap the evidence sentence
          </p>
          {card.sentences.map((sentence, idx) => {
            const selected = value === String(idx);
            return (
              <button
                key={sentence}
                type="button"
                onClick={() => onChange(String(idx))}
                className={`w-full rounded-xl border p-3 text-left text-sm transition ${
                  selected
                    ? "border-indigo-500 bg-indigo-50 font-medium text-indigo-900"
                    : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                }`}
              >
                {sentence}
              </button>
            );
          })}
        </div>
      )}

      {card.rung === 2 && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Rung 2 — 3-Slot Argument Builder
          </p>
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-slate-700">My claim</span>
            <input
              type="text"
              value={claim}
              onChange={(e) => updateSlots(e.target.value, because, clue)}
              placeholder="Write your choice or answer..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-slate-700">Because</span>
            <input
              type="text"
              value={because}
              onChange={(e) => updateSlots(claim, e.target.value, clue)}
              placeholder="Explain why..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-slate-700">Clue from the text</span>
            <input
              type="text"
              value={clue}
              onChange={(e) => updateSlots(claim, because, e.target.value)}
              placeholder="Share one clue from the story..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
            className="w-full rounded-xl border border-slate-300 p-3 text-sm"
          />
        </div>
      )}
    </div>
  );
}
