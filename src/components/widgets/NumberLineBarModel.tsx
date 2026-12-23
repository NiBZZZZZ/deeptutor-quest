"use client";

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
        <text x={16} y={86} fontSize="12" fill="#334155">
          {widget.min}
        </text>
        <text x={384} y={86} textAnchor="end" fontSize="12" fill="#334155">
          {widget.hide_max_label ? "?" : widget.max}
        </text>
      </svg>
    </div>
  );
}
