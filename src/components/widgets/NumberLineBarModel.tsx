"use client";

import type { WidgetPayload } from "@/lib/types";

type NumberLinePayload = Extract<WidgetPayload, { kind: "number_line_bar" }>;

const SEGMENT_COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899"];

export function NumberLineBarModel({ widget }: { widget: NumberLinePayload }) {
  const totalSpan = Math.max(1, widget.segments.reduce((acc, s) => acc + s, 0));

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
          const usableWidth = 368;
          return widget.segments.map((seg, idx) => {
            const width = Math.max(24, (seg / totalSpan) * usableWidth);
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
