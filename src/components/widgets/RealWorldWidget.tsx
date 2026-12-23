"use client";

import { useEffect, useState } from "react";
import type { WidgetPayload } from "@/lib/types";

type RealWorldPayload = Extract<WidgetPayload, { kind: "real_world_card" }>;

const DEFAULT_BAR_COLORS = ["#4f46e5", "#059669", "#d97706", "#0284c7", "#e11d48"];

function ChoiceButtons({
  choices,
  selectedAnswer,
  onSelectAnswer,
}: {
  choices: string[];
  selectedAnswer?: string;
  onSelectAnswer?: (val: string) => void;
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
            onClick={() => onSelectAnswer?.(choice)}
            aria-pressed={isSelected}
            className={`min-h-11 rounded-xl border-2 px-3.5 py-2 text-left text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              isSelected
                ? "border-indigo-600 bg-indigo-100 text-indigo-900 shadow-xs ring-2 ring-indigo-300"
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

export function RealWorldWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: RealWorldPayload;
  selectedAnswer?: string;
  onSelectAnswer?: (val: string) => void;
}) {
  const [axisReset, setAxisReset] = useState(false);

  useEffect(() => {
    setAxisReset(false);
  }, [widget.variant, widget.title, widget.prompt, widget.baseline_min, widget.true_min]);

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

  if (widget.variant === "deal_compare") {
    const offers = widget.offers ?? [];
    const choices = widget.choices ?? [];
    const showSeparateChoices =
      choices.length > 0 &&
      choices.some((c) => !offers.some((o) => o.id === c || o.title === c));

    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-center text-sm font-extrabold text-slate-900">
          {widget.title}
        </h3>
        <div
          className={`grid gap-3 ${offers.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
          role="group"
          aria-label={widget.title}
        >
          {offers.map((offer, idx) => {
            const isSelected =
              selectedAnswer === offer.id || selectedAnswer === offer.title;
            const accent =
              idx % 2 === 0
                ? "from-amber-50/75 via-white to-orange-50/45"
                : "from-emerald-50/75 via-white to-teal-50/45";
            const offerBadge = `Offer ${String.fromCharCode(65 + idx)}`;
            return (
              <button
                key={offer.id}
                type="button"
                onClick={() => onSelectAnswer?.(offer.id)}
                aria-pressed={isSelected}
                className={`relative flex min-h-32 flex-col justify-between rounded-2xl border-2 bg-gradient-to-br p-4 text-left shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${accent} ${
                  isSelected
                    ? "border-indigo-600 ring-2 ring-indigo-300"
                    : "border-slate-200 hover:scale-[1.01] hover:border-indigo-300"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                      {offerBadge}
                    </span>
                    {offer.sticker && (
                      <span className="shrink-0 -rotate-2 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-amber-900 shadow-2xs">
                        {offer.sticker}
                      </span>
                    )}
                  </div>
                  <span className="block text-sm font-extrabold text-slate-900">
                    {offer.title}
                  </span>
                </div>
                <div className="mt-3 space-y-0.5">
                  <p className="text-2xl font-black tabular-nums text-slate-950">
                    {offer.price}
                  </p>
                  <p className="text-xs font-bold text-slate-700">
                    {offer.quantity}
                  </p>
                </div>
                {offer.footnote && (
                  <p className="mt-2 border-t border-slate-200/80 pt-1.5 text-[11px] font-medium text-slate-500">
                    {offer.footnote}
                  </p>
                )}
              </button>
            );
          })}
        </div>
        {showSeparateChoices && (
          <ChoiceButtons
            choices={choices}
            selectedAnswer={selectedAnswer}
            onSelectAnswer={onSelectAnswer}
          />
        )}
      </div>
    );
  }

  if (widget.variant === "growth_race") {
    const tracks = widget.tracks ?? [];
    const choices = widget.choices ?? [];
    const trackPalettes = [
      {
        box: "border-indigo-200 bg-indigo-50/70",
        label: "text-indigo-900",
        pill: "border-indigo-300 bg-white text-indigo-950",
      },
      {
        box: "border-emerald-200 bg-emerald-50/70",
        label: "text-emerald-900",
        pill: "border-emerald-300 bg-white text-emerald-950",
      },
      {
        box: "border-amber-200 bg-amber-50/70",
        label: "text-amber-900",
        pill: "border-amber-300 bg-white text-amber-950",
      },
    ];

    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-center text-sm font-extrabold text-slate-900">
          {widget.title}
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {tracks.map((track, tIdx) => {
            const palette = trackPalettes[tIdx % trackPalettes.length];
            return (
              <div
                key={`${tIdx}-${track.label}`}
                className={`space-y-2 rounded-2xl border-2 p-3 ${palette.box}`}
              >
                <p className={`text-xs font-extrabold uppercase tracking-wide ${palette.label}`}>
                  {track.label}
                </p>
                <div className="flex flex-wrap items-start gap-1.5">
                  {track.values.map((val, vIdx) => (
                    <div key={`${vIdx}-${val}`} className="flex items-start gap-1">
                      <div className="flex flex-col items-center gap-0.5">
                        <span
                          className={`inline-flex min-w-10 items-center justify-center rounded-xl border px-2.5 py-1.5 text-sm font-extrabold tabular-nums shadow-2xs ${palette.pill}`}
                        >
                          {val}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          Wk {vIdx + 1}
                        </span>
                      </div>
                      {vIdx < track.values.length - 1 && (
                        <span aria-hidden="true" className="pt-2 text-xs font-bold text-slate-400">
                          →
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <ChoiceButtons
          choices={choices}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      </div>
    );
  }

  if (widget.variant === "sneaky_chart") {
    const bars = widget.chart_bars ?? [];
    const zoomedMin = widget.baseline_min ?? 0;
    const trueMin = widget.true_min ?? 0;
    const activeMin = axisReset ? trueMin : zoomedMin;
    const maxDataVal = Math.max(activeMin + 1, ...bars.map((b) => b.value));
    const range = Math.max(1, maxDataVal - activeMin);

    const chartHeight = 128;
    const topPad = 26;
    const bottomPad = 34;
    const leftPad = 42;
    const rightPad = 16;
    const svgWidth = 380;
    const svgHeight = topPad + chartHeight + bottomPad;
    const plotWidth = svgWidth - leftPad - rightPad;
    const slotWidth = bars.length > 0 ? plotWidth / bars.length : plotWidth;
    const barWidth = Math.min(52, Math.max(20, slotWidth * 0.56));
    const midTick = Math.round((activeMin + maxDataVal) / 2);

    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">
            {widget.title}
          </h3>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
              axisReset
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-amber-300 bg-amber-50 text-amber-900"
            }`}
          >
            {axisReset
              ? `True baseline (${trueMin})`
              : `Zoomed axis (starts at ${zoomedMin})`}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-auto w-full"
          role="img"
          aria-label={`Chart: ${widget.title}, vertical axis starting at ${activeMin}. ${bars.map((b) => `${b.label}: ${b.value}`).join(", ")}`}
        >
          {[
            { frac: 0, label: activeMin },
            { frac: 0.5, label: midTick },
            { frac: 1, label: maxDataVal },
          ].map(({ frac, label }) => {
            const y = topPad + chartHeight * (1 - frac);
            return (
              <g key={frac}>
                <line
                  x1={leftPad}
                  y1={y}
                  x2={svgWidth - rightPad}
                  y2={y}
                  stroke={frac === 0 ? "#64748b" : "#e2e8f0"}
                  strokeWidth={frac === 0 ? 1.5 : 1}
                  strokeDasharray={frac === 0 ? undefined : "4 4"}
                />
                <text
                  x={leftPad - 6}
                  y={y + 4}
                  textAnchor="end"
                  fill={frac === 0 && !axisReset && zoomedMin > trueMin ? "#b45309" : "#475569"}
                  fontSize="11"
                  fontWeight={frac === 0 ? "800" : "600"}
                >
                  {label}
                </text>
              </g>
            );
          })}

          {bars.map((bar, idx) => {
            const ratio = Math.max(0, Math.min(1, (bar.value - activeMin) / range));
            const height = Math.max(4, ratio * chartHeight);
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
                  style={{ transition: "all 420ms cubic-bezier(0.22, 1, 0.36, 1)" }}
                />
                <text
                  x={cx}
                  y={Math.max(14, y - 6)}
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="12"
                  fontWeight="800"
                  style={{ transition: "all 420ms cubic-bezier(0.22, 1, 0.36, 1)" }}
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

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setAxisReset((prev) => !prev)}
            aria-pressed={axisReset}
            className={`min-h-11 rounded-xl border-2 px-4 text-xs font-extrabold shadow-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              axisReset
                ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                : "border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
            }`}
          >
            {axisReset
              ? `↩ Show Zoomed Axis (${zoomedMin})`
              : `🔍 Reset Axis to ${trueMin}`}
          </button>
        </div>

        <ChoiceButtons
          choices={widget.choices ?? []}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      </div>
    );
  }

  if (widget.variant === "feed_sim") {
    const history = widget.feed_history ?? [];
    const choices = widget.choices ?? [];

    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="space-y-1.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Watch History
          </p>
          <div className="flex flex-wrap gap-1.5" role="list" aria-label="Watch history">
            {history.map((item, idx) => (
              <span
                key={`${idx}-${item}`}
                role="listitem"
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700"
              >
                <span aria-hidden="true" className="text-[10px] text-indigo-500">
                  ▶
                </span>
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">
            Next-Up Recommendations
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2" role="group" aria-label="Next up videos">
            {choices.map((choice, idx) => {
              const isSelected = selectedAnswer === choice;
              return (
                <button
                  key={choice}
                  type="button"
                  onClick={() => onSelectAnswer?.(choice)}
                  aria-pressed={isSelected}
                  className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 p-3 text-left shadow-2xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    isSelected
                      ? "border-indigo-600 bg-indigo-50 text-indigo-950 ring-2 ring-indigo-300"
                      : "border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-black ${
                      isSelected
                        ? "bg-indigo-600 text-white"
                        : "bg-white text-indigo-600 shadow-2xs"
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <span className="text-xs font-bold leading-snug">{choice}</span>
                </button>
              );
            })}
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
