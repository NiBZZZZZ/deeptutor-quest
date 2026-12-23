"use client";

import { useState } from "react";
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
          <div className="space-y-1.5 rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-600">
              {widget.charged} of {widget.total} energy cells charged
            </p>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: widget.total }).map((_, idx) => {
                const isLit = idx < widget.charged!;
                return (
                  <span
                    key={idx}
                    aria-hidden="true"
                    className={`h-7 w-7 rounded-md border ${
                      isLit
                        ? "border-emerald-500 bg-emerald-400"
                        : "border-slate-300 bg-slate-200"
                    }`}
                  />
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
      )}
    </div>
  );
}
