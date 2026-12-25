"use client";

import { useMemo, useState } from "react";
import { evalMathAst, parseMathExpr } from "@/eval/math-ast";

/* -------------------------------------------------------------------------- */
/* 1. TenFrameWidget                                                          */
/* -------------------------------------------------------------------------- */

export function TenFrameWidget({
  mode,
  filled = 0,
  target = 10,
  tens = 0,
  ones = 0,
  pattern_items = [],
  choices,
  prompt,
  onSelectChoice,
}: {
  mode: "bonds" | "place_value" | "pattern";
  filled?: number;
  target?: number;
  tens?: number;
  ones?: number;
  pattern_items?: string[];
  choices?: string[];
  prompt: string;
  onSelectChoice?: (choice: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const safeTarget = Math.max(10, Math.min(20, target));
  const frameCount = safeTarget > 10 ? 2 : 1;

  function handlePick(choice: string) {
    setSelected(choice);
    onSelectChoice?.(choice);
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-base font-bold text-slate-900">{prompt}</p>

      {mode === "bonds" && (
        <div className="space-y-3">
          {Array.from({ length: frameCount }, (_, fIdx) => (
            <div
              key={fIdx}
              className="grid grid-cols-5 gap-2 rounded-xl border-2 border-slate-300 bg-slate-50 p-2.5"
              aria-label={`Ten frame ${fIdx + 1}`}
            >
              {Array.from({ length: 10 }, (_, cellIdx) => {
                const absIdx = fIdx * 10 + cellIdx;
                const isFilled = absIdx < filled;
                const isGoal = absIdx < safeTarget;
                return (
                  <div
                    key={cellIdx}
                    className={`flex min-h-14 items-center justify-center rounded-xl border-2 text-lg font-black transition ${
                      isFilled
                        ? "border-indigo-500 bg-indigo-500 text-white"
                        : isGoal
                          ? "border-dashed border-amber-400 bg-amber-50 text-amber-700"
                          : "border-slate-200 bg-white text-slate-300"
                    }`}
                  >
                    {isFilled ? "●" : isGoal ? "?" : ""}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {mode === "place_value" && (
        <div className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Tens ({tens})
            </span>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: Math.max(0, tens) }, (_, i) => (
                <div
                  key={i}
                  className="flex h-16 w-7 flex-col justify-between rounded-md border border-indigo-600 bg-indigo-500 p-0.5"
                  aria-hidden="true"
                >
                  {Array.from({ length: 5 }, (_, r) => (
                    <span key={r} className="h-0.5 w-full bg-indigo-200/70" />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Ones ({ones})
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: Math.max(0, ones) }, (_, i) => (
                <div
                  key={i}
                  className="h-6 w-6 rounded-md border border-amber-600 bg-amber-400"
                  aria-hidden="true"
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {mode === "pattern" && (
        <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          {pattern_items.map((item, idx) => (
            <div
              key={idx}
              className={`flex min-h-14 min-w-14 items-center justify-center rounded-xl border-2 px-3 text-xl font-bold ${
                item === "?"
                  ? "border-dashed border-amber-500 bg-amber-50 text-amber-800"
                  : "border-slate-300 bg-white text-slate-900"
              }`}
            >
              {item}
            </div>
          ))}
        </div>
      )}

      {choices && choices.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {choices.map((choice) => {
            const active = selected === choice;
            return (
              <button
                key={choice}
                type="button"
                onClick={() => handlePick(choice)}
                className={`min-h-14 rounded-xl border-2 px-3 py-2 text-base font-bold transition ${
                  active
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-300 bg-slate-50 text-slate-900 hover:border-indigo-400 hover:bg-indigo-50"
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

/* -------------------------------------------------------------------------- */
/* 2. CoordinatePlotterWidget                                                 */
/* -------------------------------------------------------------------------- */

const DEFAULT_CURVE_COLORS = ["#2563eb", "#dc2626", "#059669", "#7c3aed"];

export function CoordinatePlotterWidget({
  x_range,
  y_range,
  grid_step = 1,
  static_points = [],
  static_curves = [],
  choices,
  prompt,
  onSelectChoice,
}: {
  mode: "plot_points" | "read_graph" | "draw_line" | "transform_curve";
  x_range: [number, number];
  y_range: [number, number];
  grid_step?: number;
  static_points?: Array<{ x: number; y: number; label?: string; open?: boolean }>;
  static_curves?: Array<{ expr: string; label?: string; color?: string }>;
  choices?: string[];
  prompt: string;
  onSelectChoice?: (choice: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const width = 320;
  const height = 260;
  const pad = 28;
  const [xMin, xMax] = x_range;
  const [yMin, yMax] = y_range;
  const step = Math.max(0.5, grid_step);

  const toSvgX = (x: number) => pad + ((x - xMin) / Math.max(1e-6, xMax - xMin)) * (width - pad * 2);
  const toSvgY = (y: number) =>
    height - pad - ((y - yMin) / Math.max(1e-6, yMax - yMin)) * (height - pad * 2);

  const xTicks = useMemo(() => {
    const out: number[] = [];
    for (let x = Math.ceil(xMin / step) * step; x <= xMax + 1e-9; x += step) {
      out.push(Number(x.toFixed(4)));
    }
    return out;
  }, [xMin, xMax, step]);

  const yTicks = useMemo(() => {
    const out: number[] = [];
    for (let y = Math.ceil(yMin / step) * step; y <= yMax + 1e-9; y += step) {
      out.push(Number(y.toFixed(4)));
    }
    return out;
  }, [yMin, yMax, step]);

  const curvePaths = useMemo(() => {
    const samples = 120;
    return static_curves.map((curve, idx) => {
      const cleanedExpr = curve.expr
        .replace(/^\s*(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, "")
        .replace(/[−–—]/g, "-")
        .trim();
      const parsed = parseMathExpr(cleanedExpr);
      if (!parsed.ok) {
        return { d: "", label: curve.label, color: curve.color ?? DEFAULT_CURVE_COLORS[idx % DEFAULT_CURVE_COLORS.length] };
      }
      const segments: string[] = [];
      let penDown = false;
      for (let i = 0; i <= samples; i++) {
        const x = xMin + (i / samples) * (xMax - xMin);
        if (!parsed.ok || !parsed.ast) continue;
        const y = evalMathAst(parsed.ast, { x });
        if (y === null || !Number.isFinite(y) || y < yMin - (yMax - yMin) * 0.5 || y > yMax + (yMax - yMin) * 0.5) {
          penDown = false;
          continue;
        }
        const sx = toSvgX(x).toFixed(2);
        const sy = toSvgY(y).toFixed(2);
        segments.push(`${penDown ? "L" : "M"}${sx},${sy}`);
        penDown = true;
      }
      return {
        d: segments.join(" "),
        label: curve.label,
        color: curve.color ?? DEFAULT_CURVE_COLORS[idx % DEFAULT_CURVE_COLORS.length],
      };
    });
  }, [static_curves, xMin, xMax, yMin, yMax]);

  const axisX = toSvgX(0);
  const axisY = toSvgY(0);
  const showYAxis = xMin <= 0 && xMax >= 0;
  const showXAxis = yMin <= 0 && yMax >= 0;

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-semibold text-slate-900">{prompt}</p>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="mx-auto h-auto w-full max-w-md"
          role="img"
          aria-label="Coordinate plane"
        >
          <defs>
            <clipPath id="dt-plot-clip">
              <rect x={pad} y={pad} width={width - 2 * pad} height={height - 2 * pad} />
            </clipPath>
          </defs>
          {/* Grid lines */}
          {xTicks.map((x) => (
            <line
              key={`gx-${x}`}
              x1={toSvgX(x)}
              y1={pad}
              x2={toSvgX(x)}
              y2={height - pad}
              stroke="#e2e8f0"
              strokeWidth="1"
            />
          ))}
          {yTicks.map((y) => (
            <line
              key={`gy-${y}`}
              x1={pad}
              y1={toSvgY(y)}
              x2={width - pad}
              y2={toSvgY(y)}
              stroke="#e2e8f0"
              strokeWidth="1"
            />
          ))}

          {/* Axes */}
          {showXAxis && (
            <line
              x1={pad}
              y1={axisY}
              x2={width - pad}
              y2={axisY}
              stroke="#334155"
              strokeWidth="1.75"
            />
          )}
          {showYAxis && (
            <line
              x1={axisX}
              y1={pad}
              x2={axisX}
              y2={height - pad}
              stroke="#334155"
              strokeWidth="1.75"
            />
          )}

          {/* Tick labels */}
          {xTicks
            .filter((x) => x !== 0 && Number.isInteger(x))
            .map((x) => (
              <text
                key={`lx-${x}`}
                x={toSvgX(x)}
                y={(showXAxis ? Math.min(height - pad + 14, axisY + 14) : height - pad + 14)}
                textAnchor="middle"
                fontSize="9"
                fill="#475569"
              >
                {x}
              </text>
            ))}
          {yTicks
            .filter((y) => y !== 0 && Number.isInteger(y))
            .map((y) => (
              <text
                key={`ly-${y}`}
                x={(showYAxis ? Math.max(pad - 6, axisX - 6) : pad - 6)}
                y={toSvgY(y) + 3}
                textAnchor="end"
                fontSize="9"
                fill="#475569"
              >
                {y}
              </text>
            ))}

          {/* Curves */}
          <g clipPath="url(#dt-plot-clip)">
            {curvePaths.map(
              (curve, idx) =>
                curve.d && (
                  <path
                    key={`c-${idx}`}
                    d={curve.d}
                    fill="none"
                    stroke={curve.color}
                    strokeWidth="2.25"
                  />
                ),
            )}
          </g>

          {/* Points */}
          {static_points.map((pt, idx) => {
            const cx = toSvgX(pt.x);
            const cy = toSvgY(pt.y);
            return (
              <g key={`p-${idx}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r="4.5"
                  fill={pt.open ? "#ffffff" : "#0f172a"}
                  stroke="#0f172a"
                  strokeWidth="2"
                />
                {pt.label && (
                  <text
                    x={cx + 7}
                    y={cy - 6}
                    fontSize="10"
                    fontWeight="600"
                    fill="#0f172a"
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {static_curves.some((c) => c.label) && (
        <div className="flex flex-wrap gap-2">
          {curvePaths.map(
            (curve, idx) =>
              curve.label && (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: curve.color }}
                  />
                  {curve.label}
                </span>
              ),
          )}
        </div>
      )}

      {choices && choices.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {choices.map((choice) => {
            const active = selected === choice;
            return (
              <button
                key={choice}
                type="button"
                onClick={() => {
                  setSelected(choice);
                  onSelectChoice?.(choice);
                }}
                className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-900 hover:border-slate-500 hover:bg-slate-50"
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

/* -------------------------------------------------------------------------- */
/* 3. CodeTraceWidget                                                         */
/* -------------------------------------------------------------------------- */

export function CodeTraceWidget({
  language_label,
  lines,
  watched_vars,
  choices,
  prompt,
  onSelectChoice,
}: {
  mode: "predict_output" | "fix_bug_line" | "complexity_match";
  language_label: "Pseudocode" | "Python" | "SQL";
  lines: string[];
  watched_vars?: string[];
  choices?: string[];
  prompt: string;
  onSelectChoice?: (choice: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">{prompt}</p>
        <span className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-700">
          {language_label}
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100">
        {lines.map((line, idx) => (
          <div key={idx} className="flex gap-3 whitespace-pre">
            <span className="w-6 shrink-0 select-none text-right tabular-nums text-slate-500">
              {idx + 1}
            </span>
            <span>{line}</span>
          </div>
        ))}
      </div>

      {watched_vars && watched_vars.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Watch:
          </span>
          {watched_vars.map((v) => (
            <span
              key={v}
              className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-800"
            >
              {v}
            </span>
          ))}
        </div>
      )}

      {choices && choices.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {choices.map((choice) => {
            const active = selected === choice;
            return (
              <button
                key={choice}
                type="button"
                onClick={() => {
                  setSelected(choice);
                  onSelectChoice?.(choice);
                }}
                className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-900 hover:border-slate-500 hover:bg-slate-50"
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

/* -------------------------------------------------------------------------- */
/* 4. DataDistributionWidget                                                  */
/* -------------------------------------------------------------------------- */

export function DataDistributionWidget({
  mode,
  title,
  values,
  points,
  matrix,
  choices,
  prompt,
  onSelectChoice,
}: {
  mode: "box_histogram" | "scatter_regression" | "bayes_grid" | "probability_sim";
  title: string;
  values?: number[];
  points?: Array<{ x: number; y: number }>;
  matrix?: {
    row_labels: [string, string];
    col_labels: [string, string];
    cells: [[number, number], [number, number]];
  };
  choices?: string[];
  prompt: string;
  onSelectChoice?: (choice: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {title}
        </p>
        <p className="mt-0.5 text-sm font-semibold text-slate-900">{prompt}</p>
      </div>

      {/* Bar / Histogram for values */}
      {values && values.length > 0 && mode !== "bayes_grid" && (() => {
        const maxVal = Math.max(1, ...values);
        const w = 320;
        const h = 150;
        const pad = 22;
        const barW = (w - pad * 2) / values.length;
        return (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
            <svg viewBox={`0 0 ${w} ${h}`} className="mx-auto h-auto w-full max-w-md">
              <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="#64748b" />
              {values.map((v, idx) => {
                const bh = (Math.max(0, v) / maxVal) * (h - pad * 2);
                const x = pad + idx * barW + 2;
                const y = h - pad - bh;
                return (
                  <g key={idx}>
                    <rect
                      x={x}
                      y={y}
                      width={Math.max(4, barW - 4)}
                      height={bh}
                      rx="3"
                      fill="#334155"
                    />
                    <text
                      x={x + Math.max(4, barW - 4) / 2}
                      y={h - pad + 12}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#475569"
                    >
                      {v}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })()}

      {/* Scatter plot for points */}
      {points && points.length > 0 && (() => {
        const xs = points.map((p) => p.x);
        const ys = points.map((p) => p.y);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        const w = 320;
        const h = 180;
        const pad = 24;
        const sx = (x: number) =>
          pad + ((x - minX) / Math.max(1e-6, maxX - minX || 1)) * (w - pad * 2);
        const sy = (y: number) =>
          h - pad - ((y - minY) / Math.max(1e-6, maxY - minY || 1)) * (h - pad * 2);
        return (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
            <svg viewBox={`0 0 ${w} ${h}`} className="mx-auto h-auto w-full max-w-md">
              <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="#475569" />
              <line x1={pad} y1={pad} x2={pad} y2={h - pad} stroke="#475569" />
              {points.map((pt, idx) => (
                <circle key={idx} cx={sx(pt.x)} cy={sy(pt.y)} r="4" fill="#2563eb" />
              ))}
            </svg>
          </div>
        );
      })()}

      {/* 2x2 Frequency Table for bayes_grid */}
      {matrix && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-700">
                <th className="border border-slate-300 px-3 py-2 text-left text-xs font-bold uppercase" />
                <th className="border border-slate-300 px-3 py-2 text-center font-semibold">
                  {matrix.col_labels[0]}
                </th>
                <th className="border border-slate-300 px-3 py-2 text-center font-semibold">
                  {matrix.col_labels[1]}
                </th>
                <th className="border border-slate-300 px-3 py-2 text-center font-semibold">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {[0, 1].map((r) => {
                const rowSum = matrix.cells[r][0] + matrix.cells[r][1];
                return (
                  <tr key={r}>
                    <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-semibold text-slate-800">
                      {matrix.row_labels[r]}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-center tabular-nums">
                      {matrix.cells[r][0]}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-center tabular-nums">
                      {matrix.cells[r][1]}
                    </td>
                    <td className="border border-slate-300 bg-slate-50 px-3 py-2 text-center font-semibold tabular-nums">
                      {rowSum}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-slate-50 font-semibold">
                <td className="border border-slate-300 px-3 py-2 text-slate-800">
                  Total
                </td>
                <td className="border border-slate-300 px-3 py-2 text-center tabular-nums">
                  {matrix.cells[0][0] + matrix.cells[1][0]}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-center tabular-nums">
                  {matrix.cells[0][1] + matrix.cells[1][1]}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-center tabular-nums">
                  {matrix.cells[0][0] +
                    matrix.cells[0][1] +
                    matrix.cells[1][0] +
                    matrix.cells[1][1]}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {choices && choices.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {choices.map((choice) => {
            const active = selected === choice;
            return (
              <button
                key={choice}
                type="button"
                onClick={() => {
                  setSelected(choice);
                  onSelectChoice?.(choice);
                }}
                className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-900 hover:border-slate-500 hover:bg-slate-50"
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
