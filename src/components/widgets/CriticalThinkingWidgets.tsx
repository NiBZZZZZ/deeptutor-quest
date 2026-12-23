"use client";

import { useEffect, useState } from "react";
import type { WidgetPayload } from "@/lib/types";

type RuleCardsPayload = Extract<WidgetPayload, { kind: "rule_cards" }>;
type TruthIslandPayload = Extract<WidgetPayload, { kind: "truth_island" }>;
type VennLogicPayload = Extract<WidgetPayload, { kind: "venn_logic" }>;

const TILE_PALETTES = [
  "border-indigo-200 bg-indigo-50 text-indigo-950",
  "border-emerald-200 bg-emerald-50 text-emerald-950",
  "border-amber-200 bg-amber-50 text-amber-950",
  "border-rose-200 bg-rose-50 text-rose-950",
  "border-sky-200 bg-sky-50 text-sky-950",
];

function ChoiceGrid({
  choices,
  selectedAnswer,
  onSelectAnswer,
}: {
  choices: string[];
  selectedAnswer?: string;
  onSelectAnswer: (val: string) => void;
}) {
  if (choices.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2 pt-1" role="group" aria-label="Answer choices">
      {choices.map((choice) => {
        const isSelected = selectedAnswer === choice;
        return (
          <button
            key={choice}
            type="button"
            onClick={() => onSelectAnswer(choice)}
            aria-pressed={isSelected}
            className={`min-h-11 rounded-xl border-2 px-3.5 py-2 text-left text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              isSelected
                ? "border-indigo-600 bg-indigo-100 text-indigo-950 shadow-xs ring-2 ring-indigo-300"
                : "border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/50"
            }`}
          >
            {choice}
          </button>
        );
      })}
    </div>
  );
}

export function RuleCardsWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: RuleCardsPayload;
  selectedAnswer?: string;
  onSelectAnswer: (val: string) => void;
}) {
  const choices = widget.choices ?? [];
  const cardsAreSelectable =
    widget.mode === "counterexample" || (widget.mode === "wason" && choices.length === 0);
  const showSeparateChoices =
    choices.length > 0 &&
    (!cardsAreSelectable ||
      choices.some(
        (c) => !widget.cards.some((card) => card.id === c || card.label === c),
      ));

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      {/* Rule banner */}
      <div className="rounded-xl border-2 border-indigo-300 bg-gradient-to-r from-indigo-50 to-sky-50 px-4 py-3">
        <p className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-600">
          Rule to Test
        </p>
        <p className="mt-1 text-sm font-extrabold text-indigo-950">
          {widget.rule_text}
        </p>
      </div>

      {/* Cards */}
      <div
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
        role="group"
        aria-label="Evidence cards"
      >
        {widget.cards.map((card, idx) => {
          const palette = TILE_PALETTES[idx % TILE_PALETTES.length];
          const isSelected =
            selectedAnswer === card.id || selectedAnswer === card.label;

          if (cardsAreSelectable) {
            return (
              <button
                key={card.id}
                type="button"
                onClick={() =>
                  onSelectAnswer(choices.includes(card.id) ? card.id : card.label)
                }
                aria-pressed={isSelected}
                className={`flex min-h-24 flex-col items-center justify-center rounded-2xl border-2 p-3 text-center shadow-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  isSelected
                    ? "border-indigo-600 bg-indigo-100 text-indigo-950 ring-2 ring-indigo-300"
                    : `${palette} hover:scale-[1.02] hover:border-indigo-400`
                }`}
              >
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-white/85 px-1.5 text-[11px] font-extrabold text-slate-800 shadow-2xs">
                  {card.badge}
                </span>
                <span className="mt-2 text-sm font-extrabold leading-tight">
                  {card.label}
                </span>
                {card.sub && (
                  <span className="mt-1 text-[11px] font-semibold opacity-75">
                    {card.sub}
                  </span>
                )}
              </button>
            );
          }

          return (
            <div
              key={card.id}
              className={`flex min-h-24 flex-col items-center justify-center rounded-2xl border-2 p-3 text-center shadow-xs ${palette}`}
            >
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-white/85 px-1.5 text-[11px] font-extrabold text-slate-800 shadow-2xs">
                {card.badge}
              </span>
              <span className="mt-2 text-sm font-extrabold leading-tight">
                {card.label}
              </span>
              {card.sub && (
                <span className="mt-1 text-[11px] font-semibold opacity-75">
                  {card.sub === "Flip to test?" ? "Front side" : card.sub}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {cardsAreSelectable && !showSeparateChoices && (
        <p className="text-center text-xs font-medium text-slate-500">
          {widget.mode === "counterexample"
            ? "Tap the card that breaks the rule!"
            : "Tap the card to inspect!"}
        </p>
      )}

      {showSeparateChoices && (
        <ChoiceGrid
          choices={choices}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      )}
    </div>
  );
}

export function TruthIslandWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: TruthIslandPayload;
  selectedAnswer?: string;
  onSelectAnswer: (val: string) => void;
}) {
  const [masks, setMasks] = useState<Record<string, "knight" | "knave" | null>>({});

  const resetKey = widget.characters.map((c) => `${c.id}:${c.quote}`).join("|");
  useEffect(() => {
    setMasks({});
  }, [resetKey]);

  const hasAnyMask = Object.values(masks).some((v) => v !== null && v !== undefined);

  function toggleMask(charId: string, role: "knight" | "knave") {
    setMasks((prev) => ({
      ...prev,
      [charId]: prev[charId] === role ? null : role,
    }));
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-600">
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-800">
            🛡️ Knight = always true
          </span>
          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-800">
            🃏 Knave = always lies
          </span>
        </div>
        {hasAnyMask && (
          <button
            type="button"
            onClick={() => setMasks({})}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            Clear masks
          </button>
        )}
      </div>

      <p className="text-xs font-medium text-slate-600">
        Use Knight/Knave buttons to test ideas, then pick the final match below.
      </p>

      <div className="space-y-3">
        {widget.characters.map((character) => {
          const mask = masks[character.id] ?? null;
          return (
            <div
              key={character.id}
              className={`rounded-2xl border-2 p-3 transition ${
                mask === "knight"
                  ? "border-emerald-300 bg-emerald-50/60"
                  : mask === "knave"
                    ? "border-rose-300 bg-rose-50/60"
                    : "border-slate-200 bg-slate-50/70"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-900">
                      {character.name}
                    </span>
                    {mask && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                          mask === "knight"
                            ? "bg-emerald-200 text-emerald-900"
                            : "bg-rose-200 text-rose-900"
                        }`}
                      >
                        {mask === "knight" ? "Testing: True" : "Testing: Lie"}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium italic text-slate-700">
                    “{character.quote}”
                  </p>
                </div>

                <div className="flex items-center gap-1.5" role="group" aria-label={`Test mask for ${character.name}`}>
                  <button
                    type="button"
                    onClick={() => toggleMask(character.id, "knight")}
                    aria-pressed={mask === "knight"}
                    className={`min-h-11 rounded-xl border px-3 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      mask === "knight"
                        ? "border-emerald-500 bg-emerald-600 text-white"
                        : "border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50"
                    }`}
                  >
                    🛡️ Knight
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMask(character.id, "knave")}
                    aria-pressed={mask === "knave"}
                    className={`min-h-11 rounded-xl border px-3 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                      mask === "knave"
                        ? "border-rose-500 bg-rose-600 text-white"
                        : "border-rose-200 bg-white text-rose-800 hover:bg-rose-50"
                    }`}
                  >
                    🃏 Knave
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-1.5 border-t border-slate-100 pt-2">
        <p className="text-xs font-bold text-slate-600">Which pair matches every clue?</p>
        <ChoiceGrid
          choices={widget.choices}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      </div>
    </div>
  );
}

export function VennLogicWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: VennLogicPayload;
  selectedAnswer?: string;
  onSelectAnswer: (val: string) => void;
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mx-auto grid max-w-md grid-cols-2 gap-2 text-center">
        <div className="rounded-full border border-indigo-300 bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-900">
          {widget.left_label}
        </div>
        <div className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-900">
          {widget.right_label}
        </div>
      </div>

      <svg
        viewBox="0 0 360 156"
        className="mx-auto h-auto w-full max-w-md"
        role="img"
        aria-label={`Venn diagram with ${widget.left_label} and ${widget.right_label}`}
      >
        <circle
          cx={132}
          cy={78}
          r={66}
          fill="#6366f1"
          fillOpacity={0.22}
          stroke="#4f46e5"
          strokeWidth={2.5}
        />
        <circle
          cx={228}
          cy={78}
          r={66}
          fill="#10b981"
          fillOpacity={0.22}
          stroke="#059669"
          strokeWidth={2.5}
        />
        <text
          x={180}
          y={82}
          textAnchor="middle"
          fill="#0f172a"
          fontSize="11"
          fontWeight="800"
        >
          BOTH
        </text>
      </svg>

      {widget.target_item && (
        <div className="flex justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-amber-50 px-3.5 py-1 text-xs font-extrabold text-amber-950">
            <span aria-hidden="true">🎯</span>
            Target: {widget.target_item}
          </span>
        </div>
      )}

      {widget.rules.length > 0 && (
        <ul className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs font-semibold text-slate-700">
          {widget.rules.map((rule, idx) => (
            <li key={`${idx}-${rule}`} className="flex items-start gap-2">
              <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-extrabold text-indigo-700">
                {idx + 1}
              </span>
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      )}

      <ChoiceGrid
        choices={widget.choices}
        selectedAnswer={selectedAnswer}
        onSelectAnswer={onSelectAnswer}
      />
    </div>
  );
}
