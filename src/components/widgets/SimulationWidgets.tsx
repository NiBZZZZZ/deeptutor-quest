"use client";

import { useState } from "react";
import type { WidgetPayload } from "@/lib/types";

type LogicCircuitPayload = Extract<WidgetPayload, { kind: "logic_circuit" }>;
type TrustArenaPayload = Extract<WidgetPayload, { kind: "trust_arena" }>;
type VariableLabPayload = Extract<WidgetPayload, { kind: "variable_lab" }>;

type Bit = 0 | 1;
type GateOp = "AND" | "OR" | "NOT";

function evalGate(op: GateOp, vals: Bit[]): Bit {
  if (op === "NOT") return (vals[0] ?? 0) === 1 ? 0 : 1;
  if (op === "AND") return vals.every((v) => v === 1) ? 1 : 0;
  return vals.some((v) => v === 1) ? 1 : 0;
}

export function LogicCircuitWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
  revealState,
  disabled = false,
}: {
  widget: LogicCircuitPayload;
  selectedAnswer?: string;
  onSelectAnswer: (val: string) => void;
  revealState?: { picked: string; correct: string };
  disabled?: boolean;
}) {
  const [inputVals, setInputVals] = useState<Record<string, Bit>>(() => {
    const init: Record<string, Bit> = {};
    for (const inp of widget.inputs) init[inp.id] = inp.value;
    return init;
  });

  const [pickedGate, setPickedGate] = useState<GateOp | null>(() =>
    selectedAnswer === "AND" || selectedAnswer === "OR" || selectedAnswer === "NOT"
      ? selectedAnswer
      : null,
  );

  // Only reveal live output after submission so kids cannot flip switches until green
  const showOutput = Boolean(revealState);
  const wires: Record<string, Bit> = { ...inputVals };
  let allResolved = true;
  for (const g of widget.gates) {
    const op: GateOp | null = g.op === "editable" ? pickedGate : g.op;
    if (!op) {
      allResolved = false;
      wires[g.id] = 0;
      continue;
    }
    const inBits = g.in_ids.map((id) => wires[id] ?? 0);
    wires[g.id] = evalGate(op, inBits);
  }
  const lastGate = widget.gates[widget.gates.length - 1];
  const outputBit: Bit = allResolved && lastGate ? (wires[lastGate.id] ?? 0) : 0;
  const hitTarget = showOutput && allResolved && outputBit === widget.target_output;

  const toggleInput = (id: string) => {
    if (disabled) return;
    const next = { ...inputVals, [id]: inputVals[id] === 1 ? (0 as Bit) : (1 as Bit) };
    setInputVals(next);
    if (widget.mode === "toggle_inputs") {
      onSelectAnswer(widget.inputs.map((inp) => next[inp.id] ?? 0).join("-"));
    }
  };

  const selectGate = (op: GateOp) => {
    if (disabled) return;
    setPickedGate(op);
    onSelectAnswer(op);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-950 p-4 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-sky-300">
          Logic Circuit Lab
        </span>
        <span
          className={`rounded-full px-3 py-1 text-xs font-extrabold ${
            hitTarget
              ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400"
              : "bg-slate-800 text-slate-300"
          }`}
        >
          Target: {widget.target_output === 1 ? "ON (1)" : "OFF (0)"} • Output:{" "}
          {showOutput && allResolved ? (outputBit === 1 ? "ON (1)" : "OFF (0)") : "?"}
        </span>
      </div>

      {/* Live switches */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {widget.inputs.map((inp) => {
          const val = inputVals[inp.id] ?? inp.value;
          const active = val === 1;
          return (
            <button
              key={inp.id}
              type="button"
              disabled={inp.locked || disabled}
              onClick={() => toggleInput(inp.id)}
              className={`min-h-11 rounded-xl border px-3 py-2 text-left transition ${
                active
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.35)]"
                  : "border-slate-700 bg-slate-900 text-slate-300"
              } ${inp.locked || disabled ? "cursor-default opacity-80" : "hover:border-sky-400"}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">{inp.label}</span>
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-extrabold ${
                    active ? "bg-emerald-400 text-slate-950" : "bg-slate-700 text-slate-200"
                  }`}
                >
                  {val}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* SVG glowing wires + gates */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/80 p-3">
        <div className="flex flex-wrap items-center justify-center gap-3">
          {widget.gates.map((g) => {
            const out = wires[g.id] ?? 0;
            const resolvedOp = g.op === "editable" ? pickedGate : g.op;
            return (
              <div key={g.id} className="flex items-center gap-2">
                <div
                  className={`h-1 w-8 rounded-full transition ${
                    showOutput && out === 1
                      ? "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]"
                      : "bg-slate-700"
                  }`}
                />
                <div
                  className={`rounded-xl border px-4 py-2 text-center font-mono text-sm font-extrabold ${
                    g.op === "editable"
                      ? "border-amber-400 bg-amber-500/20 text-amber-200"
                      : "border-sky-500/60 bg-sky-500/15 text-sky-200"
                  }`}
                >
                  <div className="text-[10px] uppercase tracking-wider opacity-75">
                    {g.id} ({g.in_ids.join(", ")})
                  </div>
                  <div>{resolvedOp ?? "Pick Gate"}</div>
                </div>
                <div
                  className={`h-1 w-8 rounded-full transition ${
                    showOutput && out === 1 && allResolved
                      ? "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]"
                      : "bg-slate-700"
                  }`}
                />
              </div>
            );
          })}
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-full border-2 text-sm font-extrabold transition ${
              showOutput && allResolved && outputBit === 1
                ? "border-emerald-300 bg-emerald-400 text-slate-950 shadow-[0_0_24px_rgba(52,211,153,0.9)]"
                : "border-slate-600 bg-slate-800 text-slate-400"
            }`}
          >
            {showOutput && allResolved ? outputBit : "?"}
          </div>
        </div>
      </div>

      {widget.mode === "pick_gate" && (
        <div className="grid grid-cols-3 gap-2">
          {(["AND", "OR", "NOT"] as GateOp[]).map((op) => (
            <button
              key={op}
              type="button"
              disabled={disabled}
              onClick={() => selectGate(op)}
              className={`min-h-11 rounded-xl border text-sm font-extrabold transition ${
                pickedGate === op
                  ? "border-amber-300 bg-amber-400 text-slate-950"
                  : "border-slate-700 bg-slate-800 text-white hover:border-amber-400"
              } ${disabled ? "cursor-default opacity-70" : ""}`}
            >
              {op}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface DuelRound {
  you: "C" | "D";
  bot: "C" | "D";
  youDelta: number;
  botDelta: number;
}

export function TrustArenaWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: TrustArenaPayload;
  selectedAnswer?: string;
  onSelectAnswer: (val: string) => void;
}) {
  const [history, setHistory] = useState<DuelRound[]>([]);
  const [botStickyD, setBotStickyD] = useState(false);

  const youTotal = history.reduce((sum, r) => sum + r.youDelta, 0);
  const botTotal = history.reduce((sum, r) => sum + r.botDelta, 0);
  const maxRounds = widget.rounds || 5;
  const duelDone = history.length >= maxRounds;

  const playRound = (move: "C" | "D") => {
    if (duelDone || !widget.bot_rules) return;
    const prev = history[history.length - 1];
    let botMove: "C" | "D";
    if (!prev) {
      botMove = widget.bot_rules.start;
    } else if (widget.bot_rules.sticky_d && (botStickyD || prev.you === "D")) {
      botMove = "D";
    } else {
      botMove = prev.you === "C" ? widget.bot_rules.after_c : widget.bot_rules.after_d;
    }
    if (widget.bot_rules.sticky_d && move === "D") {
      setBotStickyD(true);
    }

    const { cc, cd, dc, dd } = widget.payoffs;
    const youDelta =
      move === "C" && botMove === "C"
        ? cc
        : move === "C" && botMove === "D"
          ? cd
          : move === "D" && botMove === "C"
            ? dc
            : dd;
    const botDelta =
      move === "C" && botMove === "C"
        ? cc
        : move === "C" && botMove === "D"
          ? dc
          : move === "D" && botMove === "C"
            ? cd
            : dd;

    setHistory((h) => [...h, { you: move, bot: botMove, youDelta, botDelta }]);
  };

  const resetDuel = () => {
    setHistory([]);
    setBotStickyD(false);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2">
        <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
          Trust Arena • {widget.visible_bot_name ? widget.visible_bot_name : "Mystery Bot"}
        </div>
        <div className="text-xs font-bold text-indigo-900">
          {widget.noise_pct !== undefined ? `Noise: ${widget.noise_pct}% • ` : ""}
          {maxRounds} {maxRounds === 1 ? "round" : "rounds"}
        </div>
      </div>

      {/* Payoff legend */}
      <div className="grid grid-cols-2 gap-2 text-center text-xs font-bold sm:grid-cols-4">
        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-900">
          Both Share: +{widget.payoffs.cc} / +{widget.payoffs.cc}
        </div>
        <div className="rounded-lg bg-amber-50 p-2 text-amber-900">
          You Keep: +{widget.payoffs.dc} / {widget.payoffs.cd}
        </div>
        <div className="rounded-lg bg-rose-50 p-2 text-rose-900">
          Bot Keeps: {widget.payoffs.cd} / +{widget.payoffs.dc}
        </div>
        <div className="rounded-lg bg-slate-100 p-2 text-slate-800">
          Both Keep: {widget.payoffs.dd} / {widget.payoffs.dd}
        </div>
      </div>

      {/* Interactive duel for deduce_bot */}
      {widget.bot_rules && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between text-sm font-extrabold">
            <span className="text-emerald-700">You: {youTotal}</span>
            <span className="text-xs text-slate-500">
              Round {Math.min(history.length + (duelDone ? 0 : 1), maxRounds)} / {maxRounds}
            </span>
            <span className="text-indigo-700">Bot: {botTotal}</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {history.map((r, i) => (
              <div
                key={i}
                className="flex flex-col items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold"
              >
                <span className="text-[10px] text-slate-400">R{i + 1}</span>
                <span>
                  {r.you === "C" ? "🪙" : "😈"} vs {r.bot === "C" ? "🪙" : "😈"}
                </span>
                <span className="text-[10px] text-slate-600">
                  {r.youDelta >= 0 ? `+${r.youDelta}` : r.youDelta} /{" "}
                  {r.botDelta >= 0 ? `+${r.botDelta}` : r.botDelta}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={duelDone}
              onClick={() => playRound("C")}
              className="min-h-11 flex-1 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-extrabold text-white transition hover:bg-emerald-700 disabled:opacity-40"
            >
              SHARE 🪙
            </button>
            <button
              type="button"
              disabled={duelDone}
              onClick={() => playRound("D")}
              className="min-h-11 flex-1 rounded-xl bg-rose-600 px-4 py-2 text-sm font-extrabold text-white transition hover:bg-rose-700 disabled:opacity-40"
            >
              KEEP 😈
            </button>
            {history.length > 0 && (
              <button
                type="button"
                onClick={resetDuel}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      )}

      {/* Answer choices */}
      <div className="grid grid-cols-2 gap-2">
        {widget.choices.map((choice) => {
          const active = selectedAnswer === choice;
          return (
            <button
              key={choice}
              type="button"
              onClick={() => onSelectAnswer(choice)}
              className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-extrabold transition ${
                active
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-300 bg-white text-slate-800 hover:border-indigo-400"
              }`}
            >
              {choice}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function VariableLabWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: VariableLabPayload;
  selectedAnswer?: string;
  onSelectAnswer: (val: string) => void;
}) {
  const [podA, setPodA] = useState<Record<string, number>>(() => ({ ...widget.pod_a }));
  const [podB, setPodB] = useState<Record<string, number>>(() => ({ ...widget.pod_b }));
  const [lastRun, setLastRun] = useState<{ a: number; b: number } | null>(null);

  const unit = widget.theme === "plant" ? "cm" : widget.theme === "rocket" ? "m" : "m/s";

  const comboKey = (vals: Record<string, number>) =>
    widget.variables.map((v) => vals[v.id] ?? 0).join("-");

  const setDial = (pod: "A" | "B", varId: string, optIdx: number) => {
    if (pod === "A") {
      setPodA((prev) => ({ ...prev, [varId]: optIdx }));
    } else {
      const next = { ...podB, [varId]: optIdx };
      setPodB(next);
      if (widget.mode === "configure_fair_test") {
        onSelectAnswer(comboKey(next));
      }
    }
  };

  const runTest = () => {
    const keyA = comboKey(podA);
    const keyB = comboKey(podB);
    const scoreA = widget.test_outcomes?.[keyA] ?? 40;
    const scoreB = widget.test_outcomes?.[keyB] ?? 40;
    setLastRun({ a: scoreA, b: scoreB });
  };

  const canEditA = widget.mode === "discover_cause";
  const canEditB = widget.mode === "configure_fair_test" || widget.mode === "discover_cause";

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(["A", "B"] as const).map((pod) => {
          const vals = pod === "A" ? podA : podB;
          const editable = pod === "A" ? canEditA : canEditB;
          return (
            <div
              key={pod}
              className={`space-y-2 rounded-xl border p-3 ${
                pod === "A" ? "border-sky-200 bg-sky-50/50" : "border-violet-200 bg-violet-50/50"
              }`}
            >
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Pod {pod}
              </div>
              {widget.variables.map((v) => (
                <div key={v.id} className="space-y-1">
                  <div className="text-xs font-bold text-slate-600">
                    {v.emoji} {v.label}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {v.options.map((opt, idx) => {
                      const active = (vals[v.id] ?? 0) === idx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={!editable}
                          onClick={() => setDial(pod, v.id, idx)}
                          className={`min-h-11 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                            active
                              ? pod === "A"
                                ? "border-sky-600 bg-sky-600 text-white"
                                : "border-violet-600 bg-violet-600 text-white"
                              : "border-slate-300 bg-white text-slate-700"
                          } ${!editable ? "cursor-default opacity-85" : ""}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {widget.mode === "discover_cause" && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={runTest}
            className="min-h-11 w-full rounded-xl bg-emerald-600 px-4 py-2 text-sm font-extrabold text-white transition hover:bg-emerald-700"
          >
            🧪 RUN TEST
          </button>

          {lastRun && (
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              {[
                { label: "Pod A", val: lastRun.a, color: "bg-sky-500" },
                { label: "Pod B", val: lastRun.b, color: "bg-violet-500" },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-slate-700">
                    <span>{bar.label}</span>
                    <span>
                      {bar.val} {unit}
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${bar.color}`}
                      style={{ width: `${Math.min(100, bar.val)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {widget.choices && widget.choices.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {widget.choices.map((choice) => {
            const active = selectedAnswer === choice;
            return (
              <button
                key={choice}
                type="button"
                onClick={() => onSelectAnswer(choice)}
                className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-extrabold transition ${
                  active
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-300 bg-white text-slate-800 hover:border-indigo-400"
                }`}
              >
                {choice}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
