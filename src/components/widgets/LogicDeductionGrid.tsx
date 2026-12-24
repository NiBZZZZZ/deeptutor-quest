"use client";

import { useEffect, useState } from "react";
import type { WidgetPayload } from "@/lib/types";

type LogicGridPayload = Extract<WidgetPayload, { kind: "logic_grid" }>;
type CellMark = "" | "O" | "X";

export function LogicDeductionGrid({
  widget,
  selectedAnswer,
  onSelectAnswer,
  disabled = false,
  revealState,
}: {
  widget: LogicGridPayload;
  selectedAnswer?: string;
  onSelectAnswer: (value: string) => void;
  disabled?: boolean;
  revealState?: { picked: string; correct: string };
}) {
  const [marks, setMarks] = useState<Record<string, CellMark>>({});
  const resetKey = widget.clues.join("||");

  useEffect(() => {
    setMarks({});
  }, [resetKey]);

  function cycleCell(row: string, col: string) {
    if (disabled) return;
    const key = `${row}:${col}`;
    const current = marks[key] ?? "";
    const next: CellMark = current === "" ? "X" : current === "X" ? "O" : "";
    setMarks((prev) => ({ ...prev, [key]: next }));
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
        {widget.clues.map((clue) => (
          <li key={clue}>{clue}</li>
        ))}
      </ul>

      <p className="text-xs font-medium text-slate-500">
        Tap boxes: X = No, O = Yes
      </p>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-center text-sm">
          <thead>
            <tr>
              <th className="p-2" />
              {widget.cols.map((col) => (
                <th key={col} className="border border-slate-200 bg-slate-50 p-2 font-semibold">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {widget.rows.map((row) => (
              <tr key={row}>
                <td className="border border-slate-200 bg-slate-50 p-2 text-left font-semibold">
                  {row}
                </td>
                {widget.cols.map((col) => {
                  const mark = marks[`${row}:${col}`] ?? "";
                  return (
                    <td key={col} className="border border-slate-200 p-1">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => cycleCell(row, col)}
                        className={`h-12 w-full rounded-lg text-lg font-bold transition ${
                          mark === "O"
                            ? "bg-emerald-100 text-emerald-800"
                            : mark === "X"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-slate-50 text-slate-400 hover:bg-slate-100"
                        } ${disabled ? "cursor-not-allowed opacity-80" : ""}`}
                      >
                        {mark || "·"}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Pick answer:
        </span>
        {widget.rows.map((row) => {
          const isSelected = selectedAnswer === row;
          const isCorrectReveal = revealState && revealState.correct === row;
          const isWrongPicked =
            revealState && revealState.picked === row && revealState.correct !== row;
          return (
            <button
              key={row}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (!disabled) onSelectAnswer(row);
              }}
              className={`min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                isCorrectReveal
                  ? "border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-200"
                  : isWrongPicked
                    ? "border-rose-400 bg-rose-50 text-rose-900"
                    : isSelected
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
              } ${revealState && !isCorrectReveal && !isWrongPicked ? "opacity-50" : ""}`}
            >
              {row}
            </button>
          );
        })}
      </div>
    </div>
  );
}
