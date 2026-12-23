"use client";

import { useMemo, useState } from "react";
import type { WidgetPayload } from "@/lib/types";

type CubeNetPayload = Extract<WidgetPayload, { kind: "cube_net" }>;
type BinaryBeaconPayload = Extract<WidgetPayload, { kind: "binary_beacon" }>;
type SwitchTrackPayload = Extract<WidgetPayload, { kind: "switch_track" }>;
type RadarMinesPayload = Extract<WidgetPayload, { kind: "radar_mines" }>;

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
    <div
      className="flex flex-wrap gap-2 pt-1"
      role="group"
      aria-label="Answer choices"
    >
      {choices.map((choice) => {
        const isSelected = selectedAnswer === choice;
        return (
          <button
            key={choice}
            type="button"
            onClick={() => onSelectAnswer?.(choice)}
            aria-pressed={isSelected}
            className={`min-h-11 min-w-[3.5rem] rounded-xl border-2 px-4 py-2 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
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

const TAG_STYLES = [
  "",
  "border-amber-500 bg-amber-100 text-amber-950",
  "border-sky-500 bg-sky-100 text-sky-950",
  "border-rose-500 bg-rose-100 text-rose-950",
];

export function CubeNetWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: CubeNetPayload;
  selectedAnswer?: string;
  onSelectAnswer?: (val: string) => void;
}) {
  const [tags, setTags] = useState<Record<string, number>>({});
  const stepCoords = useMemo(() => {
    if (!widget.start || !widget.path) return [];
    const coords: Array<{ r: number; c: number; step: number }> = [
      { r: widget.start.r, c: widget.start.c, step: 0 },
    ];
    let r = widget.start.r;
    let c = widget.start.c;
    widget.path.forEach((dir, idx) => {
      if (dir === "N") r -= 1;
      if (dir === "S") r += 1;
      if (dir === "E") c += 1;
      if (dir === "W") c -= 1;
      coords.push({ r, c, step: idx + 1 });
    });
    return coords;
  }, [widget.start, widget.path]);

  const cycleTag = (key: string) => {
    setTags((prev) => ({
      ...prev,
      [key]: ((prev[key] ?? 0) + 1) % TAG_STYLES.length,
    }));
  };

  if (widget.mode === "tumble" && widget.grid_size && widget.start && widget.path) {
    const { rows, cols } = widget.grid_size;

    const coordMap = new Map<string, number>();
    stepCoords.forEach((sc) => coordMap.set(`${sc.r},${sc.c}`, sc.step));
    const finish = stepCoords[stepCoords.length - 1];

    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        {widget.initial_faces && (
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700">
            <span className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-indigo-900">
              Start TOP: {widget.initial_faces.top}
            </span>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              Front: {widget.initial_faces.front}
            </span>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              Back: {widget.initial_faces.back}
            </span>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              Left: {widget.initial_faces.left}
            </span>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              Right: {widget.initial_faces.right}
            </span>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              Bottom: {widget.initial_faces.bottom}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-indigo-700">
          {widget.path.map((dir, i) => (
            <span
              key={`${dir}-${i}`}
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1"
            >
              {i + 1}: {dir}
            </span>
          ))}
        </div>

        <div
          className="inline-grid gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(3rem, 3.5rem))` }}
        >
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => {
              const key = `${r},${c}`;
              const step = coordMap.get(key);
              const isStart = r === widget.start!.r && c === widget.start!.c;
              const isFinish = r === finish.r && c === finish.c;
              const tagIdx = tags[key] ?? 0;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => cycleTag(key)}
                  className={`flex min-h-11 min-w-11 flex-col items-center justify-center rounded-lg border-2 text-xs font-extrabold transition ${
                    tagIdx > 0
                      ? TAG_STYLES[tagIdx]
                      : isStart
                        ? "border-emerald-500 bg-emerald-100 text-emerald-950"
                        : isFinish
                          ? "border-indigo-500 bg-indigo-100 text-indigo-950"
                          : step !== undefined
                            ? "border-amber-300 bg-amber-50 text-amber-900"
                            : "border-slate-200 bg-white text-slate-400"
                  }`}
                >
                  {isStart
                    ? widget.initial_faces?.top ?? "S"
                    : isFinish
                      ? "★?"
                      : step !== undefined
                        ? `#${step}`
                        : "·"}
                </button>
              );
            }),
          )}
        </div>

        <ChoiceRow
          choices={widget.choices}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      </div>
    );
  }

  // Fold mode
  const cells = widget.cells ?? [];
  const maxR = Math.max(0, ...cells.map((c) => c.r));
  const maxC = Math.max(0, ...cells.map((c) => c.c));
  const cellMap = new Map<string, (typeof cells)[number]>();
  cells.forEach((cell) => cellMap.set(`${cell.r},${cell.c}`, cell));

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-col items-center gap-2">
        <div
          className="inline-grid gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3"
          style={{
            gridTemplateColumns: `repeat(${maxC + 1}, minmax(3rem, 3.75rem))`,
          }}
        >
          {Array.from({ length: maxR + 1 }).map((_, r) =>
            Array.from({ length: maxC + 1 }).map((__, c) => {
              const key = `${r},${c}`;
              const cell = cellMap.get(key);
              if (!cell) {
                return <div key={key} className="min-h-11 min-w-11" />;
              }
              const tagIdx = tags[key] ?? 0;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => cycleTag(key)}
                  aria-label={`Face ${cell.label}${cell.highlight ? " (highlighted)" : ""}`}
                  className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border-2 text-2xl font-black shadow-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    cell.highlight
                      ? "border-indigo-600 bg-indigo-100 text-indigo-950 ring-2 ring-indigo-300"
                      : tagIdx > 0
                        ? TAG_STYLES[tagIdx]
                        : "border-slate-300 bg-white text-slate-900 hover:border-indigo-300"
                  }`}
                >
                  {cell.label}
                </button>
              );
            }),
          )}
        </div>
        <p className="text-xs font-semibold text-slate-500">
          Tap any square to cycle color tags as you fold.
        </p>
      </div>

      <ChoiceRow
        choices={widget.choices}
        selectedAnswer={selectedAnswer}
        onSelectAnswer={onSelectAnswer}
      />
    </div>
  );
}

export function BinaryBeaconWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: BinaryBeaconPayload;
  selectedAnswer?: string;
  onSelectAnswer?: (val: string) => void;
}) {
  const [marked, setMarked] = useState<Record<number, boolean>>({});
  const [checkedRows, setCheckedRows] = useState<Record<number, boolean>>({});
  const [checkedCols, setCheckedCols] = useState<Record<number, boolean>>({});

  if (
    widget.mode === "parity_glitch" &&
    widget.grid &&
    widget.row_parity &&
    widget.col_parity
  ) {
    const rowLetters = ["A", "B", "C"];
    const grid = widget.grid;
    const rowParity = widget.row_parity;
    const colParity = widget.col_parity;

    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col items-center">
          <div className="inline-grid grid-cols-5 gap-2">
            {/* Header row */}
            <div />
            {[1, 2, 3].map((colNum) => (
              <div
                key={`h-${colNum}`}
                className="flex items-center justify-center text-xs font-extrabold text-slate-500"
              >
                {colNum}
              </div>
            ))}
            <div className="flex items-center justify-center text-[10px] font-extrabold uppercase text-indigo-600">
              Row P
            </div>

            {grid.map((row, r) => {
              const rowSumMod2 = row.reduce((a, b) => a + b, 0) % 2;
              const isRowBad = checkedRows[r] && rowSumMod2 !== rowParity[r];
              const isRowOk = checkedRows[r] && rowSumMod2 === rowParity[r];

              return (
                <>
                  <div
                    key={`rl-${r}`}
                    className="flex items-center justify-center text-xs font-extrabold text-slate-500"
                  >
                    {rowLetters[r]}
                  </div>
                  {row.map((bit, c) => {
                    const id = `${rowLetters[r]}${c + 1}`;
                    const isSelected = selectedAnswer === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectAnswer?.(id)}
                        className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border-2 text-lg font-black tabular-nums transition ${
                          isSelected
                            ? "border-indigo-600 bg-indigo-100 text-indigo-950 ring-2 ring-indigo-300"
                            : bit === 1
                              ? "border-amber-400 bg-amber-100 text-amber-950"
                              : "border-slate-200 bg-slate-100 text-slate-500"
                        }`}
                      >
                        {bit}
                      </button>
                    );
                  })}
                  <button
                    key={`rp-${r}`}
                    type="button"
                    onClick={() =>
                      setCheckedRows((prev) => ({ ...prev, [r]: !prev[r] }))
                    }
                    className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border-2 text-xs font-extrabold transition ${
                      isRowBad
                        ? "border-rose-500 bg-rose-100 text-rose-900"
                        : isRowOk
                          ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                          : "border-indigo-200 bg-indigo-50 text-indigo-800"
                    }`}
                    title="Tap to check this row's parity"
                  >
                    {rowParity[r]}
                  </button>
                </>
              );
            })}

            {/* Column parity row */}
            <div className="flex items-center justify-center text-[10px] font-extrabold uppercase text-indigo-600">
              Col P
            </div>
            {[0, 1, 2].map((c) => {
              const colSumMod2 = (grid[0][c] + grid[1][c] + grid[2][c]) % 2;
              const isColBad = checkedCols[c] && colSumMod2 !== colParity[c];
              const isColOk = checkedCols[c] && colSumMod2 === colParity[c];
              return (
                <button
                  key={`cp-${c}`}
                  type="button"
                  onClick={() =>
                    setCheckedCols((prev) => ({ ...prev, [c]: !prev[c] }))
                  }
                  className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border-2 text-xs font-extrabold transition ${
                    isColBad
                      ? "border-rose-500 bg-rose-100 text-rose-900"
                      : isColOk
                        ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                        : "border-indigo-200 bg-indigo-50 text-indigo-800"
                  }`}
                  title="Tap to check this column's parity"
                >
                  {colParity[c]}
                </button>
              );
            })}
            <div />
          </div>
          <p className="mt-2 text-xs font-semibold text-slate-500">
            Tap any Row P / Col P bulb to verify its parity.
          </p>
        </div>

        <ChoiceRow
          choices={widget.choices ?? []}
          selectedAnswer={selectedAnswer}
          onSelectAnswer={onSelectAnswer}
        />
      </div>
    );
  }

  const bits = widget.bits ?? [];
  const weights = widget.weights ?? [];

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-center gap-3">
        {bits.map((bit, i) => {
          const isLit = bit === 1;
          const isMarked = !!marked[i];
          return (
            <button
              key={i}
              type="button"
              onClick={() =>
                setMarked((prev) => ({ ...prev, [i]: !prev[i] }))
              }
              aria-pressed={isMarked}
              className={`flex min-h-[5.5rem] min-w-[4.25rem] flex-col items-center justify-between rounded-2xl border-2 p-2.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isMarked
                  ? "border-indigo-600 bg-indigo-100 ring-2 ring-indigo-300"
                  : isLit
                    ? "border-amber-400 bg-amber-100"
                    : "border-slate-200 bg-slate-100"
              }`}
            >
              <span className="text-xs font-extrabold text-slate-500">
                {weights[i]}
              </span>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-black ${
                  isLit
                    ? "border-amber-500 bg-amber-400 text-amber-950 shadow-xs"
                    : "border-slate-300 bg-slate-200 text-slate-500"
                }`}
              >
                {bit}
              </span>
              <span className="text-[10px] font-bold uppercase text-slate-500">
                {isLit ? "ON" : "OFF"}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-center text-xs font-semibold text-slate-500">
        Tap a bulb to highlight it while you add the lit weights.
      </p>
    </div>
  );
}

export function SwitchTrackWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: SwitchTrackPayload;
  selectedAnswer?: string;
  onSelectAnswer?: (val: string) => void;
}) {
  const initialMap = useMemo(() => {
    const m: Record<string, "L" | "R"> = {};
    widget.switches.forEach((s) => {
      m[s.id] = s.initial;
    });
    return m;
  }, [widget.switches]);

  const [dryRun, setDryRun] = useState<Record<string, "L" | "R">>(initialMap);

  const toggleSwitch = (id: string) => {
    setDryRun((prev) => ({
      ...prev,
      [id]: (prev[id] ?? initialMap[id]) === "L" ? "R" : "L",
    }));
  };

  const resetDryRun = () => setDryRun(initialMap);

  const nodePos = useMemo(() => {
    const m = new Map<string, { x: number; y: number }>();
    widget.switches.forEach((s) => m.set(s.id, { x: s.x, y: s.y }));
    widget.stations.forEach((st) => m.set(st.id, { x: st.x, y: st.y }));
    return m;
  }, [widget.switches, widget.stations]);

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <span className="rounded-full border border-sky-300 bg-sky-50 px-3 py-1 text-sky-900">
            Pods: {widget.pod_count}
          </span>
          {widget.target_station && (
            <span className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-emerald-900">
              Goal Station: {widget.target_station}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={resetDryRun}
          className="min-h-11 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
        >
          Reset Switches
        </button>
      </div>

      <div className="flex justify-center overflow-x-auto">
        <svg
          viewBox="0 0 360 235"
          className="h-auto w-full max-w-md select-none"
          role="img"
          aria-label="Railway switch tree diagram"
        >
          {/* Entry arrow */}
          <line
            x1="180"
            y1="4"
            x2="180"
            y2="24"
            stroke="#475569"
            strokeWidth="3"
          />

          {/* Track edges */}
          {widget.switches.map((s) => {
            const dir = dryRun[s.id] ?? s.initial;
            const leftPos = nodePos.get(s.left_target);
            const rightPos = nodePos.get(s.right_target);
            return (
              <g key={`edges-${s.id}`}>
                {leftPos && (
                  <line
                    x1={s.x}
                    y1={s.y}
                    x2={leftPos.x}
                    y2={leftPos.y}
                    stroke={dir === "L" ? "#4f46e5" : "#cbd5e1"}
                    strokeWidth={dir === "L" ? 4.5 : 2.5}
                    strokeDasharray={dir === "L" ? undefined : "5 5"}
                  />
                )}
                {rightPos && (
                  <line
                    x1={s.x}
                    y1={s.y}
                    x2={rightPos.x}
                    y2={rightPos.y}
                    stroke={dir === "R" ? "#4f46e5" : "#cbd5e1"}
                    strokeWidth={dir === "R" ? 4.5 : 2.5}
                    strokeDasharray={dir === "R" ? undefined : "5 5"}
                  />
                )}
              </g>
            );
          })}

          {/* Stations */}
          {widget.stations.map((st) => {
            const isTarget = widget.target_station === st.id;
            return (
              <g key={st.id}>
                <rect
                  x={st.x - 22}
                  y={st.y - 16}
                  width="44"
                  height="32"
                  rx="8"
                  fill={isTarget ? "#d1fae5" : "#f1f5f9"}
                  stroke={isTarget ? "#059669" : "#64748b"}
                  strokeWidth="2.5"
                />
                <text
                  x={st.x}
                  y={st.y + 5}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight="800"
                  fill={isTarget ? "#065f46" : "#0f172a"}
                >
                  {st.label}
                </text>
              </g>
            );
          })}

          {/* Switches (clickable via overlay buttons below for 44px touch targets) */}
          {widget.switches.map((s) => {
            const dir = dryRun[s.id] ?? s.initial;
            return (
              <g key={s.id} className="pointer-events-none">
                <circle
                  cx={s.x}
                  cy={s.y}
                  r="20"
                  fill="#eef2ff"
                  stroke="#4f46e5"
                  strokeWidth="2.5"
                />
                <text
                  x={s.x}
                  y={s.y - 2}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="800"
                  fill="#312e81"
                >
                  {s.id}
                </text>
                <text
                  x={s.x}
                  y={s.y + 11}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="900"
                  fill="#4338ca"
                >
                  {dir}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* 44px+ iPad-friendly dry-run toggle buttons */}
      <div className="flex flex-wrap justify-center gap-2">
        {widget.switches.map((s) => {
          const dir = dryRun[s.id] ?? s.initial;
          return (
            <button
              key={`btn-${s.id}`}
              type="button"
              onClick={() => toggleSwitch(s.id)}
              className="min-h-11 rounded-xl border-2 border-indigo-200 bg-indigo-50 px-3.5 text-xs font-extrabold text-indigo-900 hover:border-indigo-400"
            >
              {s.id}: {dir === "L" ? "← Left" : "Right →"}
            </button>
          );
        })}
      </div>

      <ChoiceRow
        choices={widget.choices}
        selectedAnswer={selectedAnswer}
        onSelectAnswer={onSelectAnswer}
      />
    </div>
  );
}

export function RadarGridWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
}: {
  widget: RadarMinesPayload;
  selectedAnswer?: string;
  onSelectAnswer?: (val: string) => void;
}) {
  const [activeClue, setActiveClue] = useState<{ r: number; c: number } | null>(
    null,
  );
  const [marks, setMarks] = useState<Record<string, "none" | "mine" | "safe">>(
    {},
  );

  const cellMap = useMemo(() => {
    const m = new Map<string, (typeof widget.cells)[number]>();
    widget.cells.forEach((cell) => m.set(`${cell.r},${cell.c}`, cell));
    return m;
  }, [widget.cells]);

  const isInRing = (r: number, c: number) => {
    if (!activeClue) return false;
    return (
      Math.abs(r - activeClue.r) <= 1 && Math.abs(c - activeClue.c) <= 1
    );
  };

  const toggleMark = (key: string) => {
    setMarks((prev) => {
      const cur = prev[key] ?? "none";
      const next = cur === "none" ? "mine" : cur === "mine" ? "safe" : "none";
      return { ...prev, [key]: next };
    });
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-col items-center gap-2">
        <div
          className="inline-grid gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-2.5"
          style={{
            gridTemplateColumns: `repeat(${widget.cols}, minmax(3rem, 3.5rem))`,
          }}
        >
          {Array.from({ length: widget.rows }).map((_, r) =>
            Array.from({ length: widget.cols }).map((__, c) => {
              const key = `${r},${c}`;
              const cell = cellMap.get(key);
              const inRing = isInRing(r, c);
              const isClue = typeof cell?.clue === "number";
              const isActiveClue =
                activeClue?.r === r && activeClue?.c === c;
              const mark = marks[key] ?? "none";

              if (isClue) {
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setActiveClue((prev) =>
                        prev?.r === r && prev?.c === c ? null : { r, c },
                      )
                    }
                    className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border-2 text-base font-black tabular-nums transition ${
                      isActiveClue
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : inRing
                          ? "border-indigo-400 bg-indigo-50 text-indigo-900"
                          : "border-slate-300 bg-white text-slate-800 hover:border-indigo-300"
                    }`}
                    aria-label={`Clue ${cell.clue} at row ${r + 1} column ${c + 1}`}
                  >
                    {cell.clue}
                  </button>
                );
              }

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    if (cell?.label && onSelectAnswer) {
                      onSelectAnswer(cell.label);
                    } else {
                      toggleMark(key);
                    }
                  }}
                  className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border-2 text-sm font-black transition ${
                    cell?.label && selectedAnswer === cell.label
                      ? "border-indigo-600 bg-indigo-100 text-indigo-950 ring-2 ring-indigo-300"
                      : mark === "mine"
                        ? "border-rose-500 bg-rose-100 text-rose-900"
                        : mark === "safe"
                          ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                          : inRing
                            ? "border-amber-400 bg-amber-100 text-amber-950"
                            : "border-slate-400 bg-slate-200 text-slate-800 hover:bg-slate-300"
                  }`}
                  aria-label={
                    cell?.label
                      ? `Candidate tile ${cell.label}`
                      : `Hidden tile row ${r + 1} column ${c + 1}`
                  }
                >
                  {cell?.label
                    ? cell.label
                    : mark === "mine"
                      ? "!"
                      : mark === "safe"
                        ? "✓"
                        : "?"}
                </button>
              );
            }),
          )}
        </div>
        <p className="text-xs font-semibold text-slate-500">
          Tap any clue number to highlight its 3×3 neighbor ring.
        </p>
      </div>

      <ChoiceRow
        choices={widget.choices}
        selectedAnswer={selectedAnswer}
        onSelectAnswer={onSelectAnswer}
      />
    </div>
  );
}
