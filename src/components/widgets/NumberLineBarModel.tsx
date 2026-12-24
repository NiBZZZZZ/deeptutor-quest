"use client";

import { useEffect, useState } from "react";
import type { WidgetPayload } from "@/lib/types";

type NumberLinePayload = Extract<WidgetPayload, { kind: "number_line_bar" }>;

const SEGMENT_COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899"];

function computeNormalizedWidths(segments: number[], usableWidth: number): number[] {
  const count = segments.length;
  if (count === 0) return [];
  const minWidth = Math.min(24, usableWidth / count);
  const safeSegments = segments.map((s) => Math.max(0, s));
  const total = safeSegments.reduce((acc, s) => acc + s, 0);
  if (total === 0) {
    return safeSegments.map(() => usableWidth / count);
  }

  const widths = new Array<number>(count).fill(0);
  const fixed = new Array<boolean>(count).fill(false);
  let remainingWidth = usableWidth;
  let remainingTotal = total;

  while (true) {
    let clampedAny = false;
    for (let i = 0; i < count; i++) {
      if (fixed[i]) continue;
      const share = (safeSegments[i] / remainingTotal) * remainingWidth;
      if (share < minWidth) {
        widths[i] = minWidth;
        fixed[i] = true;
        remainingWidth -= minWidth;
        remainingTotal -= safeSegments[i];
        clampedAny = true;
      }
    }
    if (!clampedAny) break;
  }

  for (let i = 0; i < count; i++) {
    if (!fixed[i]) {
      widths[i] =
        remainingTotal > 0 ? (safeSegments[i] / remainingTotal) * remainingWidth : 0;
    }
  }

  const sumBeforeLast = widths.slice(0, -1).reduce((acc, w) => acc + w, 0);
  widths[count - 1] = Math.max(0, usableWidth - sumBeforeLast);
  return widths;
}

export function NumberLineBarModel({ widget }: { widget: NumberLinePayload }) {
  const [showHops, setShowHops] = useState(false);
  const [frogPos, setFrogPos] = useState(widget.min);
  const [hopLog, setHopLog] = useState<number[]>([]);

  useEffect(() => {
    setFrogPos(widget.min);
    setHopLog([]);
  }, [widget.min, widget.max, widget.prompt]);

  if (widget.sequence_labels && widget.sequence_labels.length > 0) {
    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-medium text-slate-700">{widget.prompt}</p>
        <div
          className="flex flex-wrap items-center justify-center gap-2 py-1"
          role="list"
          aria-label={`Sequence: ${widget.sequence_labels.join(", ")}`}
        >
          {widget.sequence_labels.map((label, idx) => {
            const isUnknown = label.trim() === "?";
            return (
              <div key={`${idx}-${label}`} className="flex items-center gap-2" role="listitem">
                <div
                  className={`flex min-w-12 items-center justify-center rounded-xl border-2 px-3 py-2 text-base font-extrabold tabular-nums ${
                    isUnknown
                      ? "border-amber-400 bg-amber-50 text-amber-900"
                      : "border-indigo-200 bg-indigo-50 text-indigo-900"
                  }`}
                >
                  {label}
                </div>
                {idx < widget.sequence_labels!.length - 1 && (
                  <span aria-hidden="true" className="text-lg font-bold text-slate-400">
                    →
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const usableWidth = 368;
  const widths = computeNormalizedWidths(widget.segments, usableWidth);
  const range = widget.max - widget.min;
  const canPlotFrog =
    showHops && !widget.hide_max_label && range > 0 && frogPos >= widget.min && frogPos <= widget.max;
  const frogX = canPlotFrog ? 16 + ((frogPos - widget.min) / range) * usableWidth : null;

  function hop(delta: number) {
    setFrogPos((prev) => prev + delta);
    setHopLog((prev) => [...prev.slice(-7), delta]);
  }

  function resetHops() {
    setFrogPos(widget.min);
    setHopLog([]);
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-medium text-slate-700">{widget.prompt}</p>
      <svg
        viewBox="0 0 400 96"
        className="h-24 w-full"
        role="img"
        aria-label={widget.prompt}
      >
        {/* Bar segments */}
        {(() => {
          let xCursor = 16;
          return widget.segments.map((seg, idx) => {
            const width = widths[idx] ?? 0;
            const rectX = xCursor;
            xCursor += width;
            return (
              <g key={`${idx}-${seg}`}>
                <rect
                  x={rectX}
                  y={16}
                  width={Math.max(1, width - 2)}
                  height={34}
                  rx={6}
                  fill={SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}
                  opacity={0.9}
                />
                <text
                  x={rectX + width / 2}
                  y={38}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="14"
                  fontWeight="700"
                >
                  {idx === widget.hidden_segment_index ? "?" : seg}
                </text>
              </g>
            );
          });
        })()}
        {/* Baseline number line */}
        <line x1={16} y1={68} x2={384} y2={68} stroke="#64748b" strokeWidth={2} />
        {frogX !== null && (
          <g>
            <circle cx={frogX} cy={68} r={7} fill="#10b981" stroke="#065f46" strokeWidth={2} />
            <text x={frogX} y={63} textAnchor="middle" fontSize="10" fontWeight="800" fill="#065f46">
              {frogPos}
            </text>
          </g>
        )}
        <text x={16} y={86} fontSize="12" fill="#334155">
          {widget.min}
        </text>
        <text x={384} y={86} textAnchor="end" fontSize="12" fill="#334155">
          {widget.hide_max_label ? "?" : widget.max}
        </text>
      </svg>

      {/* Collapsible Frog Hops helper */}
      <div className="space-y-2 border-t border-slate-100 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowHops((prev) => !prev)}
            aria-expanded={showHops}
            className="min-h-11 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            🐸 Frog Hops {showHops ? "▾" : "▸"}
          </button>
          {showHops && (
            <span className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-extrabold tabular-nums text-emerald-900">
              Position: {frogPos}
            </span>
          )}
        </div>

        {showHops && (
          <div className="space-y-2 rounded-xl bg-slate-50 p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {[1, 5, 10].map((stepVal) => (
                <button
                  key={stepVal}
                  type="button"
                  onClick={() => hop(stepVal)}
                  className="min-h-11 min-w-12 rounded-xl border border-indigo-300 bg-white px-3 text-xs font-extrabold text-indigo-900 shadow-xs transition hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  +{stepVal}
                </button>
              ))}
              <button
                type="button"
                onClick={resetHops}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                Reset
              </button>
            </div>
            {hopLog.length > 0 && (
              <p className="text-[11px] font-medium tabular-nums text-slate-500">
                {hopLog.length >= 8 ? "Last 8 hops: " : `Recent hops: ${widget.min} `}
                {hopLog.map((d, i) => (
                  <span key={`${i}-${d}`} className="font-bold text-emerald-700">
                    +{d}{" "}
                  </span>
                ))}
                {hopLog.length >= 8 ? "→ " : "= "}
                <span className="font-extrabold text-slate-800">{frogPos}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
