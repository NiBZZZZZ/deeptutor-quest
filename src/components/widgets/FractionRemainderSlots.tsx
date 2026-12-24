"use client";

import { useEffect, useState } from "react";
import type { WidgetPayload } from "@/lib/types";

type FractionRemainderPayload = Extract<
  WidgetPayload,
  { kind: "fraction_remainder" }
>;

export function FractionRemainderSlots({
  widget,
  onChangeValue,
  onSubmit,
}: {
  widget: FractionRemainderPayload;
  onChangeValue: (formatted: string) => void;
  onSubmit?: () => void;
}) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [highlighted, setHighlighted] = useState<Set<number>>(() => new Set());
  const [crateCount, setCrateCount] = useState(0);

  const widgetKey = `${widget.mode}|${widget.prompt}|${widget.charged ?? ""}|${widget.total ?? ""}`;

  useEffect(() => {
    setFirst("");
    setSecond("");
    setHighlighted(new Set());
    setCrateCount(0);
  }, [widgetKey]);

  function toggleCell(idx: number) {
    setHighlighted((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }

  function update(nextFirst: string, nextSecond: string) {
    setFirst(nextFirst);
    setSecond(nextSecond);
    const a = nextFirst.trim();
    const b = nextSecond.trim();
    if (!a || !b) {
      onChangeValue("");
      return;
    }
    if (widget.mode === "fraction") {
      onChangeValue(`${a}/${b}`);
    } else {
      onChangeValue(`${a} R ${b}`);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && first.trim() && second.trim()) {
      e.preventDefault();
      onSubmit?.();
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-medium text-slate-700">{widget.prompt}</p>
      {widget.mode === "fraction" &&
        typeof widget.total === "number" &&
        typeof widget.charged === "number" &&
        widget.total > 0 && (
          <div className="space-y-2 rounded-xl bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-600">
                {widget.charged} of {widget.total} energy cells charged — tap cells to group
              </p>
              {highlighted.size > 0 && (
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                    Grouped: {highlighted.size}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHighlighted(new Set())}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tappable energy cells">
              {Array.from({ length: widget.total }).map((_, idx) => {
                const isLit = idx < widget.charged!;
                const isGrouped = highlighted.has(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleCell(idx)}
                    aria-pressed={isGrouped}
                    aria-label={`Cell ${idx + 1}, ${isLit ? "charged" : "empty"}${isGrouped ? ", grouped" : ""}`}
                    className={`flex min-h-11 min-w-11 items-center justify-center rounded-lg border-2 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      isGrouped
                        ? isLit
                          ? "border-amber-500 bg-emerald-400 text-emerald-950 ring-2 ring-amber-300"
                          : "border-amber-500 bg-amber-100 text-amber-900 ring-2 ring-amber-300"
                        : isLit
                          ? "border-emerald-500 bg-emerald-400 text-emerald-950 hover:bg-emerald-300"
                          : "border-slate-300 bg-slate-200 text-slate-600 hover:bg-slate-300"
                    }`}
                  >
                    {isGrouped ? "●" : idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      {widget.mode === "fraction" ? (
        <div className="inline-flex flex-col items-center gap-1 rounded-xl bg-slate-50 p-3">
          <input
            type="number"
            inputMode="numeric"
            aria-label="Numerator"
            placeholder="top"
            value={first}
            onChange={(e) => update(e.target.value, second)}
            onKeyDown={handleKeyDown}
            className="h-12 w-28 rounded-lg border border-slate-300 bg-white text-center text-base font-bold"
          />
          <div className="h-1 w-28 rounded bg-slate-800" />
          <input
            type="number"
            inputMode="numeric"
            aria-label="Denominator"
            placeholder="bottom"
            value={second}
            onChange={(e) => update(first, e.target.value)}
            onKeyDown={handleKeyDown}
            className="h-12 w-28 rounded-lg border border-slate-300 bg-white text-center text-base font-bold"
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
            <span className="text-xs font-bold text-slate-600">Count by groups:</span>
            <button
              type="button"
              onClick={() => setCrateCount((c) => c + 1)}
              className="min-h-11 rounded-xl border border-indigo-300 bg-indigo-50 px-3 text-xs font-bold text-indigo-900 transition hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              +1 crate
            </button>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-extrabold tabular-nums text-slate-800">
              {crateCount} {crateCount === 1 ? "crate" : "crates"}
            </span>
            {crateCount > 0 && (
              <button
                type="button"
                onClick={() => setCrateCount(0)}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                Reset
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3">
            <input
              type="number"
              inputMode="numeric"
              aria-label="Quotient"
              placeholder="crates"
              value={first}
              onChange={(e) => update(e.target.value, second)}
              onKeyDown={handleKeyDown}
              className="h-12 w-24 rounded-lg border border-slate-300 bg-white text-center text-base font-bold"
            />
            <span className="text-lg font-bold text-slate-700">R</span>
            <input
              type="number"
              inputMode="numeric"
              aria-label="Remainder"
              placeholder="leftover"
              value={second}
              onChange={(e) => update(first, e.target.value)}
              onKeyDown={handleKeyDown}
              className="h-12 w-24 rounded-lg border border-slate-300 bg-white text-center text-base font-bold"
            />
          </div>
        </div>
      )}
    </div>
  );
}
