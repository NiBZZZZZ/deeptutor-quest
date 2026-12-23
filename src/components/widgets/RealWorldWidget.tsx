"use client";

import type { WidgetPayload } from "@/lib/types";

type RealWorldPayload = Extract<WidgetPayload, { kind: "real_world_card" }>;

const DEFAULT_BAR_COLORS = ["#4f46e5", "#059669", "#d97706", "#0284c7", "#e11d48"];

export function RealWorldWidget({ widget }: { widget: RealWorldPayload }) {
  if (widget.variant === "money") {
    const items = widget.items ?? [];
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mx-auto max-w-sm rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 font-mono shadow-xs">
          <div className="border-b border-dashed border-slate-300 pb-2 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Receipt
            </p>
            <h3 className="mt-0.5 font-sans text-sm font-extrabold text-slate-900">
              {widget.title}
            </h3>
          </div>
          <ul className="mt-3 space-y-2" aria-label={widget.title}>
            {items.map((item, idx) => (
              <li
                key={`${idx}-${item.label}`}
                className="flex items-baseline justify-between gap-3 text-sm"
              >
                <span className="font-sans font-medium text-slate-700">{item.label}</span>
                <span className="shrink-0 font-bold tabular-nums text-slate-900">
                  {item.value}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-dashed border-slate-300 pt-2 text-center text-[10px] tracking-widest text-slate-400">
            THANK YOU
          </div>
        </div>
      </div>
    );
  }

  if (widget.variant === "time") {
    const startTime = widget.start_time ?? "--:--";
    const duration = widget.duration_minutes ?? 0;
    const isDurationUnknown =
      widget.unknown_slot === "duration" ||
      (!widget.unknown_slot &&
        Boolean(widget.end_time) &&
        widget.duration_minutes === undefined);
    const isRemainingUnknown =
      !isDurationUnknown &&
      (widget.unknown_slot === "remaining" ||
        (!widget.unknown_slot && Boolean(widget.target_time)));

    if (isDurationUnknown) {
      const endTime = widget.end_time ?? "--:--";
      return (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="text-center text-sm font-extrabold text-slate-900">
            {widget.title}
          </h3>
          <div
            className="flex flex-wrap items-center justify-center gap-2 sm:flex-nowrap sm:gap-3"
            role="img"
            aria-label={`Timeline starting at ${startTime}, unknown duration in minutes, finishing at ${endTime}`}
          >
            <div className="flex min-w-[5.5rem] flex-col items-center rounded-xl border-2 border-indigo-200 bg-indigo-50 px-3 py-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-500">
                Start
              </span>
              <span className="mt-0.5 text-base font-extrabold tabular-nums text-indigo-900">
                {startTime}
              </span>
            </div>

            <div className="flex flex-1 flex-col items-center px-1">
              <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-amber-800">
                +? min
              </span>
              <div className="mt-1 flex w-full min-w-[3.5rem] items-center">
                <div className="h-0.5 flex-1 bg-slate-300" />
                <span aria-hidden="true" className="-ml-1 text-sm font-bold text-slate-400">
                  →
                </span>
              </div>
            </div>

            <div className="flex min-w-[5.5rem] flex-col items-center rounded-xl border-2 border-emerald-200 bg-emerald-50 px-3 py-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-600">
                Finish
              </span>
              <span className="mt-0.5 text-base font-extrabold tabular-nums text-emerald-900">
                {endTime}
              </span>
            </div>
          </div>
        </div>
      );
    }

    if (isRemainingUnknown) {
      const targetTime = widget.target_time ?? "--:--";
      return (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-col items-center gap-1.5">
            <h3 className="text-center text-sm font-extrabold text-slate-900">
              {widget.title}
            </h3>
            <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 text-xs font-bold text-amber-900">
              How many minutes left?
            </span>
          </div>
          <div
            className="flex flex-wrap items-center justify-center gap-2 sm:flex-nowrap sm:gap-2.5"
            role="img"
            aria-label={`Timeline starting at ${startTime}, adding ${duration} minutes, with unknown minutes remaining until target time ${targetTime}`}
          >
            <div className="flex min-w-[5.25rem] flex-col items-center rounded-xl border-2 border-indigo-200 bg-indigo-50 px-3 py-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-500">
                Start
              </span>
              <span className="mt-0.5 text-base font-extrabold tabular-nums text-indigo-900">
                {startTime}
              </span>
            </div>

            <div className="flex flex-1 flex-col items-center px-1">
              <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-emerald-800">
                +{duration} min
              </span>
              <div className="mt-1 flex w-full min-w-[2.5rem] items-center">
                <div className="h-0.5 flex-1 bg-slate-300" />
                <span aria-hidden="true" className="-ml-1 text-sm font-bold text-slate-400">
                  →
                </span>
              </div>
            </div>

            <div className="flex flex-1 flex-col items-center px-1">
              <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-amber-800">
                +? min
              </span>
              <div className="mt-1 flex w-full min-w-[2.5rem] items-center">
                <div className="h-0.5 flex-1 border-t-2 border-dashed border-amber-400" />
                <span aria-hidden="true" className="-ml-1 text-sm font-bold text-amber-500">
                  →
                </span>
              </div>
            </div>

            <div className="flex min-w-[5.25rem] flex-col items-center rounded-xl border-2 border-amber-300 bg-amber-50 px-3 py-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-amber-600">
                Target
              </span>
              <span className="mt-0.5 text-base font-extrabold tabular-nums text-amber-900">
                {targetTime}
              </span>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-center text-sm font-extrabold text-slate-900">
          {widget.title}
        </h3>
        <div
          className="flex flex-wrap items-center justify-center gap-2 sm:flex-nowrap sm:gap-3"
          role="img"
          aria-label={`Timeline starting at ${startTime}, adding ${duration} minutes, ending at unknown time`}
        >
          <div className="flex min-w-[5.5rem] flex-col items-center rounded-xl border-2 border-indigo-200 bg-indigo-50 px-3 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-500">
              Start
            </span>
            <span className="mt-0.5 text-base font-extrabold tabular-nums text-indigo-900">
              {startTime}
            </span>
          </div>

          <div className="flex flex-1 flex-col items-center px-1">
            <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-emerald-800">
              +{duration} min
            </span>
            <div className="mt-1 flex w-full min-w-[3.5rem] items-center">
              <div className="h-0.5 flex-1 bg-slate-300" />
              <span aria-hidden="true" className="-ml-1 text-sm font-bold text-slate-400">
                →
              </span>
            </div>
          </div>

          <div className="flex min-w-[5.5rem] flex-col items-center rounded-xl border-2 border-amber-300 bg-amber-50 px-3 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wide text-amber-600">
              End
            </span>
            <span className="mt-0.5 text-base font-extrabold text-amber-900">?</span>
          </div>
        </div>
      </div>
    );
  }

  // variant === "bar_chart"
  const bars = widget.chart_bars ?? [];
  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const chartHeight = 120;
  const topPad = 28;
  const bottomPad = 34;
  const leftPad = 16;
  const rightPad = 16;
  const svgWidth = 360;
  const svgHeight = topPad + chartHeight + bottomPad;
  const plotWidth = svgWidth - leftPad - rightPad;
  const slotWidth = bars.length > 0 ? plotWidth / bars.length : plotWidth;
  const barWidth = Math.min(48, Math.max(18, slotWidth * 0.58));

  return (
    <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="text-center text-sm font-extrabold text-slate-900">
        {widget.title}
      </h3>
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Bar chart: ${widget.title}. ${bars.map((b) => `${b.label}: ${b.value}`).join(", ")}`}
      >
        {/* Horizontal guide lines */}
        {[0, 0.5, 1].map((frac) => {
          const y = topPad + chartHeight * (1 - frac);
          return (
            <line
              key={frac}
              x1={leftPad}
              y1={y}
              x2={svgWidth - rightPad}
              y2={y}
              stroke={frac === 0 ? "#94a3b8" : "#e2e8f0"}
              strokeWidth={frac === 0 ? 1.5 : 1}
              strokeDasharray={frac === 0 ? undefined : "4 4"}
            />
          );
        })}

        {bars.map((bar, idx) => {
          const height = Math.max(0, (bar.value / maxVal) * chartHeight);
          const cx = leftPad + slotWidth * idx + slotWidth / 2;
          const x = cx - barWidth / 2;
          const y = topPad + chartHeight - height;
          const fill = bar.color ?? DEFAULT_BAR_COLORS[idx % DEFAULT_BAR_COLORS.length];

          return (
            <g key={`${idx}-${bar.label}`}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={height}
                rx={6}
                fill={fill}
              />
              <text
                x={cx}
                y={Math.max(14, y - 6)}
                textAnchor="middle"
                fill="#0f172a"
                fontSize="12"
                fontWeight="700"
              >
                {bar.value}
              </text>
              <text
                x={cx}
                y={topPad + chartHeight + 18}
                textAnchor="middle"
                fill="#334155"
                fontSize="11"
                fontWeight="600"
              >
                {bar.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
