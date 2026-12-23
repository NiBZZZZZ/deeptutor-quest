"use client";

import type { WidgetPayload } from "@/lib/types";

type RobotGridPayload = Extract<WidgetPayload, { kind: "robot_grid" }>;

const DIR_ARROWS: Record<RobotGridPayload["start"]["dir"], string> = {
  N: "↑",
  E: "→",
  S: "↓",
  W: "←",
};

const DIR_LABELS: Record<RobotGridPayload["start"]["dir"], string> = {
  N: "north",
  E: "east",
  S: "south",
  W: "west",
};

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
}: {
  widget: RobotGridPayload;
  selectedAnswer?: string;
  onSelectAnswer: (tileLabel: string) => void;
}) {
  const size = Math.max(1, widget.size);
  const wallSet = new Set(widget.walls.map((w) => `${w.row},${w.col}`));
  const normalizedSelected = selectedAnswer?.trim().toUpperCase() ?? "";

  const cols = Array.from({ length: size }, (_, c) => c);
  const rows = Array.from({ length: size }, (_, r) => r);

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      {widget.commands.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Command Blocks
          </p>
          <ol className="flex flex-wrap gap-2" aria-label="Robot commands in order">
            {widget.commands.map((cmd, idx) => (
              <li
                key={`${idx}-${cmd}`}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-xs ${commandBlockStyle(cmd, idx)}`}
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/80 text-[11px] font-extrabold text-slate-800">
                  {idx + 1}
                </span>
                <span>{cmd}</span>
              </li>
            ))}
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
                        isStart
                          ? `Tile ${tileLabel}, robot start facing ${DIR_LABELS[widget.start.dir]}${isSelected ? ", selected" : ""}`
                          : `Tile ${tileLabel}${isSelected ? ", selected" : ""}`
                      }
                      className={`relative flex h-12 w-full flex-col items-center justify-center rounded-xl border-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1 sm:h-14 ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-100 text-indigo-900 shadow-sm ring-2 ring-indigo-300"
                          : isStart
                            ? "border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/50"
                      }`}
                    >
                      {isStart ? (
                        <span className="flex items-center gap-0.5 text-base leading-none">
                          <span aria-hidden="true">🤖</span>
                          <span
                            aria-hidden="true"
                            className="font-black text-emerald-700"
                          >
                            {DIR_ARROWS[widget.start.dir]}
                          </span>
                        </span>
                      ) : (
                        <span className="text-xs font-bold">{tileLabel}</span>
                      )}
                      {isStart && (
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
        <span>Tap the tile where the robot finishes!</span>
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
