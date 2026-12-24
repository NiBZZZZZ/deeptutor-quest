"use client";

import { useMemo } from "react";
import { astToMathML, parseMathExpr } from "@/eval/math-ast";

const MATH_KEYS = [
  "x",
  "y",
  "^",
  "√",
  "/",
  "(",
  ")",
  "≤",
  "≥",
  "±",
  "π",
  "{",
  "}",
  ",",
];

export function MathKeypad({
  value,
  onInsert,
}: {
  value: string;
  onInsert: (token: string) => void;
}) {
  const preview = useMemo(() => {
    const trimmed = value.trim();
    if (!trimmed) return { status: "empty" as const, mathml: "" };
    const parsed = parseMathExpr(trimmed);
    if (!parsed.ok) {
      return { status: "invalid" as const, mathml: "" };
    }
    return { status: "ok" as const, mathml: astToMathML(parsed.ast) };
  }, [value]);

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Math symbols keypad">
        {MATH_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onInsert(key)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900 shadow-xs transition hover:border-slate-500 hover:bg-slate-100 active:scale-95"
          >
            {key}
          </button>
        ))}
      </div>

      {preview.status === "ok" && (
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Preview:
          </span>
          <span
            className="overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: preview.mathml ?? "" }}
          />
        </div>
      )}

      {preview.status === "invalid" && (
        <p className="text-xs font-medium text-amber-800">
          Syntax check: double-check parentheses, operators, or symbols before submitting.
        </p>
      )}
    </div>
  );
}
