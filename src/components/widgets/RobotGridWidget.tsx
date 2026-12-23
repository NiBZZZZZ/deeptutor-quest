"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { WidgetPayload } from "@/lib/types";

type RobotGridPayload = Extract<WidgetPayload, { kind: "robot_grid" }>;
type Dir = RobotGridPayload["start"]["dir"];

const DIRS: readonly Dir[] = ["N", "E", "S", "W"];

const DIR_DELTA: Record<Dir, { dr: number; dc: number }> = {
  N: { dr: -1, dc: 0 },
  E: { dr: 0, dc: 1 },
  S: { dr: 1, dc: 0 },
  W: { dr: 0, dc: -1 },
};

const DIR_ARROWS: Record<Dir, string> = {
  N: "↑",
  E: "→",
  S: "↓",
  W: "←",
};

const DIR_LABELS: Record<Dir, string> = {
  N: "north",
  E: "east",
  S: "south",
  W: "west",
};

interface TraceFrame {
  row: number;
  col: number;
  dir: Dir;
  cmdIndex: number; // -1 for start
}

function turnRight(dir: Dir): Dir {
  return DIRS[(DIRS.indexOf(dir) + 1) % 4];
}

function turnLeft(dir: Dir): Dir {
  return DIRS[(DIRS.indexOf(dir) + 3) % 4];
}

function computeTraceFrames(widget: RobotGridPayload): TraceFrame[] {
  const size = Math.max(1, widget.size);
  const frames: TraceFrame[] = [
    { row: widget.start.row, col: widget.start.col, dir: widget.start.dir, cmdIndex: -1 },
  ];
  let row = widget.start.row;
  let col = widget.start.col;
  let dir: Dir = widget.start.dir;

  const pushMove = (steps: number, cmdIndex: number) => {
    const delta = DIR_DELTA[dir];
    for (let i = 0; i < steps; i++) {
      const nextR = row + delta.dr;
      const nextC = col + delta.dc;
      if (nextR < 0 || nextR >= size || nextC < 0 || nextC >= size) break;
      row = nextR;
      col = nextC;
      frames.push({ row, col, dir, cmdIndex });
    }
  };

  widget.commands.forEach((rawCmd, cmdIndex) => {
    const cmd = rawCmd.trim().toUpperCase();
    const repeatMatch = cmd.match(/^REPEAT\s+(\d+)\s*:\s*(.+)$/);
    const count = repeatMatch ? Math.max(1, Number(repeatMatch[1])) : 1;
    const inner = repeatMatch ? repeatMatch[2].trim() : cmd;

    for (let r = 0; r < count; r++) {
      if (inner.includes("TURN RIGHT")) {
        dir = turnRight(dir);
        frames.push({ row, col, dir, cmdIndex });
      } else if (inner.includes("TURN LEFT")) {
        dir = turnLeft(dir);
        frames.push({ row, col, dir, cmdIndex });
      } else if (inner.includes("TURN AROUND")) {
        dir = turnRight(turnRight(dir));
        frames.push({ row, col, dir, cmdIndex });
      } else {
        const forwardMatch = inner.match(/FORWARD\s+(\d+)/);
        if (forwardMatch) {
          pushMove(Number(forwardMatch[1]), cmdIndex);
        } else {
          const backMatch = inner.match(/(?:BACK|REVERSE)\s+(\d+)/);
          if (backMatch) {
            const steps = Number(backMatch[1]);
            const delta = DIR_DELTA[dir];
            for (let i = 0; i < steps; i++) {
              const nextR = row - delta.dr;
              const nextC = col - delta.dc;
              if (nextR < 0 || nextR >= size || nextC < 0 || nextC >= size) break;
              row = nextR;
              col = nextC;
              frames.push({ row, col, dir, cmdIndex });
            }
          }
        }
      }
    }
  });

  return frames;
}

function commandBlockStyle(command: string, index: number): string {
  const lower = command.toLowerCase();
  if (lower.includes("left")) {
    return "border-amber-300 bg-amber-100 text-amber-900";
  }
  if (lower.includes("right")) {
    return "border-purple-300 bg-purple-100 text-purple-900";
  }
  if (lower.includes("back") || lower.includes("reverse")) {
    return "border-rose-300 bg-rose-100 text-rose-900";
  }
  const cycle = [
    "border-indigo-300 bg-indigo-100 text-indigo-900",
    "border-emerald-300 bg-emerald-100 text-emerald-900",
    "border-sky-300 bg-sky-100 text-sky-900",
  ];
  return cycle[index % cycle.length];
}

export function RobotGridWidget({
  widget,
  selectedAnswer,
  onSelectAnswer,
  replayMode = false,
}: {
  widget: RobotGridPayload;
  selectedAnswer?: string;
  onSelectAnswer: (tileLabel: string) => void;
  replayMode?: boolean;
}) {
  const size = Math.max(1, widget.size);
  const wallSet = new Set(widget.walls.map((w) => `${w.row},${w.col}`));
  const normalizedSelected = selectedAnswer?.trim().toUpperCase() ?? "";

  const cols = Array.from({ length: size }, (_, c) => c);
  const rows = Array.from({ length: size }, (_, r) => r);

  const traceFrames = useMemo(
    () => (replayMode ? computeTraceFrames(widget) : []),
    [replayMode, widget],
  );
  const [frameIndex, setFrameIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setIsPlaying(false);
    setFrameIndex(null);
    if (timerRef.current) clearTimeout(timerRef.current);
  }, [replayMode, widget.start.row, widget.start.col, widget.start.dir, widget.commands]);

  useEffect(() => {
    if (!isPlaying || !replayMode || traceFrames.length === 0) return;
    const current = frameIndex ?? 0;
    if (current >= traceFrames.length - 1) {
      setIsPlaying(false);
      return;
    }
    timerRef.current = setTimeout(() => {
      setFrameIndex(current + 1);
    }, 520);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isPlaying, frameIndex, replayMode, traceFrames.length]);

  const activeFrame =
    replayMode && frameIndex !== null ? traceFrames[frameIndex] ?? null : null;
  const visitedTrail = useMemo(() => {
    if (!replayMode || frameIndex === null) return new Set<string>();
    const set = new Set<string>();
    for (let i = 0; i <= frameIndex; i++) {
      const f = traceFrames[i];
      if (f) set.add(`${f.row},${f.col}`);
    }
    return set;
  }, [replayMode, frameIndex, traceFrames]);

  function startTrace() {
    if (traceFrames.length === 0) return;
    setFrameIndex(0);
    setIsPlaying(true);
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      {widget.commands.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Command Blocks
            </p>
            {replayMode && (
              <button
                type="button"
                onClick={startTrace}
                className="min-h-11 rounded-xl border border-emerald-400 bg-emerald-50 px-3 text-xs font-extrabold text-emerald-900 shadow-xs transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                {isPlaying ? "↺ Restart Trace" : "▶ Trace Path"}
              </button>
            )}
          </div>
          <ol className="flex flex-wrap gap-2" aria-label="Robot commands in order">
            {widget.commands.map((cmd, idx) => {
              const isActiveCmd = activeFrame?.cmdIndex === idx;
              return (
                <li
                  key={`${idx}-${cmd}`}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-xs transition ${commandBlockStyle(cmd, idx)} ${
                    isActiveCmd ? "scale-[1.03] ring-2 ring-indigo-500" : ""
                  }`}
                >
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/80 text-[11px] font-extrabold text-slate-800">
                    {idx + 1}
                  </span>
                  <span>{cmd}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <div className="overflow-x-auto">
        <div
          className="mx-auto inline-grid items-center gap-1.5"
          style={{
            gridTemplateColumns: `auto repeat(${size}, minmax(3rem, 3.75rem))`,
          }}
          role="group"
          aria-label={`${size} by ${size} robot grid`}
        >
          {/* Corner spacer */}
          <div aria-hidden="true" className="h-7 w-7" />
          {/* Column headers 1..size */}
          {cols.map((c) => (
            <div
              key={`col-${c}`}
              aria-hidden="true"
              className="flex h-7 items-center justify-center text-xs font-extrabold text-slate-500"
            >
              {c + 1}
            </div>
          ))}

          {/* Rows A.. */}
          {rows.map((r) => {
            const rowLabel = String.fromCharCode(65 + r);
            return (
              <div key={`row-group-${r}`} className="contents">
                <div
                  aria-hidden="true"
                  className="flex h-12 w-7 items-center justify-center text-xs font-extrabold text-slate-500 sm:h-14"
                >
                  {rowLabel}
                </div>
                {cols.map((c) => {
                  const tileLabel = `${rowLabel}${c + 1}`;
                  const isStart = widget.start.row === r && widget.start.col === c;
                  const isWall = wallSet.has(`${r},${c}`);
                  const isSelected = normalizedSelected === tileLabel;
                  const isBotHere = activeFrame
                    ? activeFrame.row === r && activeFrame.col === c
                    : isStart;
                  const botDir = activeFrame && isBotHere ? activeFrame.dir : widget.start.dir;
                  const isVisited = visitedTrail.has(`${r},${c}`) && !isBotHere;

                  if (isWall) {
                    return (
                      <button
                        key={tileLabel}
                        type="button"
                        disabled
                        aria-label={`Tile ${tileLabel}, wall`}
                        className="flex h-12 w-full flex-col items-center justify-center rounded-xl border-2 border-slate-800 bg-slate-700 text-xs font-bold text-slate-300 sm:h-14"
                      >
                        <span aria-hidden="true" className="text-base leading-none">
                          🧱
                        </span>
                        <span className="sr-only">Wall</span>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={tileLabel}
                      type="button"
                      onClick={() => onSelectAnswer(tileLabel)}
                      aria-pressed={isSelected}
                      aria-label={
                        isBotHere
                          ? `Tile ${tileLabel}, robot facing ${DIR_LABELS[botDir]}${isSelected ? ", selected" : ""}`
                          : `Tile ${tileLabel}${isSelected ? ", selected" : ""}`
                      }
                      className={`relative flex h-12 w-full flex-col items-center justify-center rounded-xl border-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1 sm:h-14 ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-100 text-indigo-900 shadow-sm ring-2 ring-indigo-300"
                          : isBotHere
                            ? "border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                            : isVisited
                              ? "border-sky-300 bg-sky-50 text-sky-900"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/50"
                      }`}
                    >
                      {isBotHere ? (
                        <span className="flex items-center gap-0.5 text-base leading-none">
                          <span aria-hidden="true">🤖</span>
                          <span
                            aria-hidden="true"
                            className="font-black text-emerald-700"
                          >
                            {DIR_ARROWS[botDir]}
                          </span>
                        </span>
                      ) : (
                        <span className="text-xs font-bold">{tileLabel}</span>
                      )}
                      {isBotHere && (
                        <span className="mt-0.5 text-[10px] font-bold leading-none text-slate-500">
                          {tileLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs font-medium text-slate-600">
        <span>
          {activeFrame
            ? `Tracing: ${String.fromCharCode(65 + activeFrame.row)}${activeFrame.col + 1} facing ${DIR_LABELS[activeFrame.dir]}`
            : "Tap the tile where the robot finishes!"}
        </span>
        <span className="inline-flex items-center gap-1 text-slate-500">
          <span aria-hidden="true">🤖{DIR_ARROWS[widget.start.dir]}</span>
          Start ({DIR_LABELS[widget.start.dir]})
        </span>
        {widget.walls.length > 0 && (
          <span className="inline-flex items-center gap-1 text-slate-500">
            <span aria-hidden="true">🧱</span>
            Wall
          </span>
        )}
      </div>
    </div>
  );
}
