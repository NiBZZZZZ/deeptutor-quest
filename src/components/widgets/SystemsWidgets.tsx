"use client";

import { useEffect, useMemo, useState } from "react";
import type { WidgetPayload } from "@/lib/types";

type PipelineFlowPayload = Extract<WidgetPayload, { kind: "pipeline_flow" }>;
type OddsComparePayload = Extract<WidgetPayload, { kind: "odds_compare" }>;
type ConstraintForgePayload = Extract<WidgetPayload, { kind: "constraint_forge" }>;
type TaskDagPayload = Extract<WidgetPayload, { kind: "task_dag" }>;
type RookieBotPayload = Extract<WidgetPayload, { kind: "rookie_bot" }>;

function ChoiceRow({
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

export function PipelineFlowWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: PipelineFlowPayload;
  selectedAnswer?: string;
  onSelectAnswer?: (val: string) => void;
}) {
  const maxRate = Math.max(
    1,
    widget.incoming_rate ?? 0,
    ...widget.stages.map((s) => s.rate),
  );

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      {typeof widget.incoming_rate === "number" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-sky-50 px-3 py-1 text-xs font-extrabold text-sky-900">
            <span aria-hidden="true">📥</span>
            Incoming: {widget.incoming_rate}{" "}
            {widget.stages[0]?.unit ?? "units/hr"}
          </span>
        </div>
      )}

      <div
        className="flex flex-wrap items-stretch justify-center gap-2 overflow-x-auto pb-1 md:flex-nowrap"
        role="list"
        aria-label="Pipeline stations from left to right"
      >
        {widget.stages.map((stage, idx) => {
          const pct = Math.max(12, Math.min(100, Math.round((stage.rate / maxRate) * 100)));
          return (
            <div key={stage.id} className="flex flex-1 items-center gap-2" role="listitem">
              <div className="flex min-w-[6.5rem] flex-1 flex-col justify-between rounded-2xl border-2 border-indigo-200 bg-slate-50 p-3 shadow-xs">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500">
                    Station {idx + 1}
                  </span>
                  <p className="mt-0.5 text-xs font-extrabold text-slate-900">
                    {stage.label}
                  </p>
                </div>
                <div className="mt-2 space-y-1">
                  <p className="text-sm font-black tabular-nums text-indigo-900">
                    {stage.rate}{" "}
                    <span className="text-[10px] font-bold text-slate-500">
                      {stage.unit}
                    </span>
                  </p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
              {idx < widget.stages.length - 1 && (
                <span
                  aria-hidden="true"
                  className="shrink-0 text-lg font-black text-slate-400"
                >
                  →
                </span>
              )}
            </div>
          );
        })}
      </div>

      {widget.choices && widget.choices.length > 0 && (
        <ChoiceRow
          choices={widget.choices}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      )}
    </div>
  );
}

export function OddsCompareWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: OddsComparePayload;
  selectedAnswer?: string;
  onSelectAnswer: (val: string) => void;
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      {typeof widget.target_floor === "number" && (
        <div className="flex justify-center">
          <span className="rounded-full border border-indigo-300 bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-900">
            🎯 Target Floor: {widget.target_floor}
          </span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/70 p-3.5 shadow-xs">
          <span className="inline-flex rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
            Option A
          </span>
          <h4 className="mt-2 text-sm font-extrabold text-indigo-950">
            {widget.option_a.label}
          </h4>
          <p className="mt-1 text-xs font-medium leading-relaxed text-indigo-900/90">
            {widget.option_a.detail}
          </p>
        </div>

        <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-3.5 shadow-xs">
          <span className="inline-flex rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
            Option B
          </span>
          <h4 className="mt-2 text-sm font-extrabold text-emerald-950">
            {widget.option_b.label}
          </h4>
          <p className="mt-1 text-xs font-medium leading-relaxed text-emerald-900/90">
            {widget.option_b.detail}
          </p>
        </div>
      </div>

      {widget.sunk_cost_note && (
        <div
          role="note"
          className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950"
        >
          <span className="font-extrabold">Heads up:</span> {widget.sunk_cost_note}
        </div>
      )}

      <ChoiceRow
        choices={widget.choices}
        selectedAnswer={selectedAnswer}
        onSelectAnswer={onSelectAnswer}
      />
    </div>
  );
}

export function ConstraintForgeWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: ConstraintForgePayload;
  selectedAnswer?: string;
  onSelectAnswer: (val: string) => void;
}) {
  const [picked, setPicked] = useState<Record<number, string>>({});

  const resetKey = widget.slots
    .map((s) => `${s.slot_name}:${s.options.map((o) => o.code).join(",")}`)
    .join("|");

  useEffect(() => {
    setPicked({});
  }, [resetKey]);

  const totals = useMemo(() => {
    let cost = 0;
    let weight = 0;
    let power = 0;
    widget.slots.forEach((slot, idx) => {
      const code = picked[idx];
      const opt = slot.options.find((o) => o.code === code);
      if (opt) {
        cost += opt.cost;
        weight += opt.weight;
        power += opt.power;
      }
    });
    return { cost, weight, power };
  }, [widget.slots, picked]);

  const allPicked =
    widget.slots.length > 0 && widget.slots.every((_, idx) => Boolean(picked[idx]));
  const costOk = totals.cost <= widget.max_cost;
  const weightOk = totals.weight <= widget.max_weight;
  const powerOk = totals.power >= widget.min_power;

  const comboCode = allPicked
    ? widget.slots.map((_, idx) => picked[idx]).join("-")
    : "";

  function pickOption(slotIdx: number, code: string) {
    const next = { ...picked, [slotIdx]: code };
    setPicked(next);
    if (widget.slots.every((_, idx) => Boolean(next[idx]))) {
      const nextCombo = widget.slots.map((_, idx) => next[idx]).join("-");
      onSelectAnswer(nextCombo);
    }
  }

  function clearLoadout() {
    setPicked({});
    onSelectAnswer("");
  }

  const costPct = widget.max_cost > 0 ? Math.min(100, Math.round((totals.cost / widget.max_cost) * 100)) : 0;
  const weightPct = widget.max_weight > 0 ? Math.min(100, Math.round((totals.weight / widget.max_weight) * 100)) : 0;
  const powerPct = widget.min_power > 0 ? Math.min(100, Math.round((totals.power / widget.min_power) * 100)) : 0;

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      {/* Live Constraint Meters */}
      <div className="grid gap-2.5 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-extrabold">
            <span className="text-slate-700">Cost</span>
            <span className={costOk ? "text-emerald-700" : "text-rose-700"}>
              {totals.cost} / {widget.max_cost} {costOk ? "✓" : "Over!"}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                costOk ? "bg-emerald-500" : "bg-rose-500"
              }`}
              style={{ width: `${costPct}%` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-extrabold">
            <span className="text-slate-700">Weight</span>
            <span className={weightOk ? "text-emerald-700" : "text-rose-700"}>
              {totals.weight} / {widget.max_weight} {weightOk ? "✓" : "Over!"}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                weightOk ? "bg-emerald-500" : "bg-rose-500"
              }`}
              style={{ width: `${weightPct}%` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-extrabold">
            <span className="text-slate-700">Power (min)</span>
            <span className={powerOk ? "text-emerald-700" : "text-rose-700"}>
              {totals.power} / {widget.min_power} {powerOk ? "✓" : "Low!"}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                powerOk ? "bg-emerald-500" : "bg-rose-500"
              }`}
              style={{ width: `${powerPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Slots */}
      <div className="space-y-3">
        {widget.slots.map((slot, slotIdx) => (
          <div key={`${slotIdx}-${slot.slot_name}`} className="space-y-1.5">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
              {slot.slot_name}
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {slot.options.map((opt) => {
                const isSelected = picked[slotIdx] === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => pickOption(slotIdx, opt.code)}
                    aria-pressed={isSelected}
                    className={`flex min-h-11 flex-col items-start rounded-xl border-2 p-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-50 text-indigo-950 shadow-xs ring-2 ring-indigo-300"
                        : "border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {opt.code}
                      </span>
                      <span className="truncate text-xs font-extrabold">{opt.label}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] font-semibold tabular-nums text-slate-600">
                      <span>💰 {opt.cost}</span>
                      <span>⚖️ {opt.weight}</span>
                      <span>⚡ {opt.power}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Status footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="text-slate-600">Loadout:</span>
          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 font-mono text-indigo-900">
            {comboCode || selectedAnswer || "Pick all slots"}
          </span>
        </div>
        {Object.keys(picked).length > 0 && (
          <button
            type="button"
            onClick={clearLoadout}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            Clear loadout
          </button>
        )}
      </div>
    </div>
  );
}

function computeTaskLanes(tasks: TaskDagPayload["tasks"]): TaskDagPayload["tasks"][] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const depthMemo = new Map<string, number>();

  const getDepth = (id: string, visiting: Set<string>): number => {
    if (depthMemo.has(id)) return depthMemo.get(id)!;
    if (visiting.has(id)) return 0;
    const task = byId.get(id);
    if (!task || task.deps.length === 0) {
      depthMemo.set(id, 0);
      return 0;
    }
    visiting.add(id);
    let maxParent = -1;
    for (const dep of task.deps) {
      if (byId.has(dep)) {
        maxParent = Math.max(maxParent, getDepth(dep, visiting));
      }
    }
    visiting.delete(id);
    const depth = maxParent + 1;
    depthMemo.set(id, depth);
    return depth;
  };

  const lanes: TaskDagPayload["tasks"][] = [];
  for (const task of tasks) {
    const d = getDepth(task.id, new Set());
    while (lanes.length <= d) lanes.push([]);
    lanes[d].push(task);
  }
  return lanes;
}

export function TaskDagWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: TaskDagPayload;
  selectedAnswer?: string;
  onSelectAnswer?: (val: string) => void;
}) {
  const lanes = useMemo(() => computeTaskLanes(widget.tasks), [widget.tasks]);

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      {widget.delayed_task_id && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-900"
        >
          ⏱ Delay Alert: Task <span className="font-mono">{widget.delayed_task_id}</span>{" "}
          takes +{widget.delay_mins ?? 0} min longer!
        </div>
      )}

      <div className="flex flex-wrap gap-3 overflow-x-auto sm:flex-nowrap">
        {lanes.map((lane, laneIdx) => (
          <div
            key={`lane-${laneIdx}`}
            className="flex min-w-[9.5rem] flex-1 flex-col gap-2 rounded-xl bg-slate-50 p-2.5"
          >
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              {laneIdx === 0 ? "Start (Parallel)" : `Wave ${laneIdx + 1}`}
            </span>
            {lane.map((task) => {
              const isDelayed = widget.delayed_task_id === task.id;
              return (
                <div
                  key={task.id}
                  className={`rounded-xl border-2 p-2.5 shadow-2xs ${
                    isDelayed
                      ? "border-rose-300 bg-rose-50"
                      : "border-indigo-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {task.id}
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-indigo-900">
                      {task.mins}m
                      {isDelayed && widget.delay_mins ? ` +${widget.delay_mins}m` : ""}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-bold text-slate-800">
                    {task.label}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-slate-500">
                    {task.deps.length > 0
                      ? `After: ${task.deps.join(", ")}`
                      : "No wait"}
                  </p>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {widget.choices && widget.choices.length > 0 && (
        <ChoiceRow
          choices={widget.choices}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      )}
    </div>
  );
}

export function RookieBotWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: RookieBotPayload;
  selectedAnswer?: string;
  onSelectAnswer: (val: string) => void;
}) {
  const stepValues = widget.rookie_steps.map((step, idx) => {
    const fallback = `Step ${step.step_num}`;
    const candidate = widget.choices[idx];
    if (
      widget.choices.length === widget.rookie_steps.length &&
      candidate &&
      candidate.toLowerCase().startsWith(fallback.toLowerCase())
    ) {
      return candidate;
    }
    return fallback;
  });

  const hasExtraChoices =
    widget.choices.length > 0 &&
    widget.choices.some((c) => !stepValues.includes(c));

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      {/* Friendly Rookie Bot header */}
      <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3">
        <span
          aria-hidden="true"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-xl shadow-xs"
        >
          🤖
        </span>
        <div className="space-y-0.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">
            Rookie Bot Attempt
          </p>
          <p className="text-sm font-bold text-slate-900">
            {widget.problem_prompt}
          </p>
        </div>
      </div>

      {/* Clickable step cards */}
      <div className="space-y-2" role="group" aria-label="Rookie Bot steps">
        {widget.rookie_steps.map((step, idx) => {
          const emitVal = stepValues[idx];
          const isSelected = selectedAnswer === emitVal;
          return (
            <button
              key={step.step_num}
              type="button"
              onClick={() => onSelectAnswer(emitVal)}
              aria-pressed={isSelected}
              className={`flex min-h-11 w-full items-start gap-3 rounded-2xl border-2 px-3.5 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                isSelected
                  ? "border-amber-500 bg-amber-50 text-amber-950 shadow-xs ring-2 ring-indigo-300"
                  : "border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40"
              }`}
            >
              <span
                className={`inline-flex h-7 shrink-0 items-center justify-center rounded-full px-2.5 text-xs font-extrabold ${
                  isSelected
                    ? "bg-amber-500 text-white"
                    : "bg-indigo-600 text-white"
                }`}
              >
                Step {step.step_num}
              </span>
              <span className="pt-0.5 text-sm font-semibold leading-snug">
                {step.text}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-center text-xs font-medium text-slate-500">
        Tap the first step where Rookie Bot made a mistake!
      </p>

      {hasExtraChoices && (
        <ChoiceRow
          choices={widget.choices}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      )}
    </div>
  );
}
