"use client";

import { useEffect, useMemo, useState } from "react";
import type { WidgetPayload } from "@/lib/types";

type BalanceScalePayload = Extract<WidgetPayload, { kind: "balance_scale" }>;

interface ParsedSide {
  coeff: number;
  constant: number;
  valid: boolean;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseSide(terms: string[], unknownLabel: string): ParsedSide {
  const label = unknownLabel.trim() || "x";
  const labelPattern = new RegExp(`^([+-]?\\d*(?:\\.\\d+)?)\\s*\\*?\\s*${escapeRegExp(label)}$`, "i");
  const numberPattern = /^[+-]?\d+(?:\.\d+)?$/;

  let coeff = 0;
  let constant = 0;

  for (const raw of terms) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    if (numberPattern.test(trimmed)) {
      constant += Number(trimmed);
      continue;
    }

    const match = trimmed.match(labelPattern);
    if (match) {
      const prefix = match[1];
      if (prefix === "" || prefix === "+") {
        coeff += 1;
      } else if (prefix === "-") {
        coeff -= 1;
      } else {
        coeff += Number(prefix);
      }
      continue;
    }

    return { coeff: 0, constant: 0, valid: false };
  }

  return { coeff, constant, valid: true };
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : Number(n.toFixed(2)).toString();
}

function formatSideTerms(coeff: number, constant: number, unknownLabel: string): string {
  const parts: string[] = [];
  if (coeff !== 0) {
    if (coeff === 1) parts.push(unknownLabel);
    else if (coeff === -1) parts.push(`-${unknownLabel}`);
    else parts.push(`${formatNumber(coeff)}${unknownLabel}`);
  }
  if (constant !== 0 || parts.length === 0) {
    if (parts.length > 0 && constant < 0) {
      return `${parts[0]} − ${formatNumber(Math.abs(constant))}`;
    }
    parts.push(formatNumber(constant));
  }
  return parts.join(" + ");
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function BalanceScale({ widget }: { widget: BalanceScalePayload }) {
  const widgetKey = `${widget.unknown_label}|${widget.left.join(",")}|${widget.right.join(",")}`;
  const [removedConst, setRemovedConst] = useState(0);
  const [testX, setTestX] = useState<number | null>(null);

  useEffect(() => {
    setRemovedConst(0);
    setTestX(null);
  }, [widgetKey]);

  const leftParsed = useMemo(
    () => parseSide(widget.left, widget.unknown_label),
    [widget.left, widget.unknown_label],
  );
  const rightParsed = useMemo(
    () => parseSide(widget.right, widget.unknown_label),
    [widget.right, widget.unknown_label],
  );

  const canInteract = leftParsed.valid && rightParsed.valid;

  const adjLeftConst = leftParsed.constant - removedConst;
  const adjRightConst = rightParsed.constant - removedConst;

  const canRemovePositive =
    canInteract &&
    leftParsed.constant > 0 &&
    rightParsed.constant > 0 &&
    removedConst < Math.min(leftParsed.constant, rightParsed.constant);
  const removableAmount = canRemovePositive
    ? Math.min(leftParsed.constant, rightParsed.constant) - removedConst
    : 0;

  const leftText = canInteract
    ? formatSideTerms(leftParsed.coeff, adjLeftConst, widget.unknown_label)
    : widget.left.join(" + ");
  const rightText = canInteract
    ? formatSideTerms(rightParsed.coeff, adjRightConst, widget.unknown_label)
    : widget.right.join(" + ");

  const leftVal =
    canInteract && testX !== null ? leftParsed.coeff * testX + adjLeftConst : null;
  const rightVal =
    canInteract && testX !== null ? rightParsed.coeff * testX + adjRightConst : null;
  const isBalanced =
    leftVal !== null && rightVal !== null && Math.abs(leftVal - rightVal) < 1e-6;

  // In SVG, positive rotation tilts the right side down; negative tilts the left side down.
  const tiltDeg =
    leftVal !== null && rightVal !== null
      ? isBalanced
        ? 0
        : clamp((rightVal - leftVal) * 1.4, -12, 12)
      : 0;

  const beamColor = isBalanced ? "#059669" : "#0f172a";

  function handleStepX(delta: number) {
    setTestX((prev) => {
      const base = prev ?? 0;
      return Math.max(0, base + delta);
    });
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
          Hands-On Balance Scale
        </span>
        {isBalanced ? (
          <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700">
            Balanced!
          </span>
        ) : leftVal !== null && rightVal !== null ? (
          <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
            {leftVal > rightVal ? "Left side heavier" : "Right side heavier"}
          </span>
        ) : (
          <span className="text-xs font-medium text-slate-400">
            Try testing {widget.unknown_label} below
          </span>
        )}
      </div>

      <svg
        viewBox="0 0 360 132"
        className="h-32 w-full overflow-visible"
        role="img"
        aria-label={`Balance scale with ${leftText} equal to ${rightText}`}
      >
        {/* Base & fulcrum */}
        <polygon points="158,124 202,124 180,76" fill={isBalanced ? "#059669" : "#475569"} />
        <circle cx={180} cy={74} r={5} fill="#ffffff" stroke={beamColor} strokeWidth={2.5} />

        {/* Tilting beam assembly */}
        <g
          style={{
            transform: `rotate(${tiltDeg}deg)`,
            transformOrigin: "180px 74px",
            transition: "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <line
            x1={44}
            y1={74}
            x2={316}
            y2={74}
            stroke={beamColor}
            strokeWidth={5}
            strokeLinecap="round"
          />

          {/* Left pan (counter-rotated to stay upright) */}
          <g
            style={{
              transform: `rotate(${-tiltDeg}deg)`,
              transformOrigin: "92px 74px",
              transition: "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <line x1={92} y1={74} x2={92} y2={58} stroke="#64748b" strokeWidth={3} />
            <rect
              x={30}
              y={22}
              width={124}
              height={38}
              rx={10}
              fill={isBalanced ? "#ecfdf5" : "#eef2ff"}
              stroke={isBalanced ? "#059669" : "#4f46e5"}
              strokeWidth={2}
            />
            <text
              x={92}
              y={46}
              textAnchor="middle"
              fill={isBalanced ? "#065f46" : "#312e81"}
              fontSize="15"
              fontWeight="700"
            >
              {leftText}
            </text>
            {leftVal !== null && (
              <text
                x={92}
                y={16}
                textAnchor="middle"
                fill={isBalanced ? "#047857" : "#4338ca"}
                fontSize="11"
                fontWeight="700"
              >
                = {formatNumber(leftVal)}
              </text>
            )}
          </g>

          {/* Right pan (counter-rotated to stay upright) */}
          <g
            style={{
              transform: `rotate(${-tiltDeg}deg)`,
              transformOrigin: "268px 74px",
              transition: "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <line x1={268} y1={74} x2={268} y2={58} stroke="#64748b" strokeWidth={3} />
            <rect
              x={206}
              y={22}
              width={124}
              height={38}
              rx={10}
              fill="#ecfdf5"
              stroke="#059669"
              strokeWidth={2}
            />
            <text
              x={268}
              y={46}
              textAnchor="middle"
              fill="#065f46"
              fontSize="15"
              fontWeight="700"
            >
              {rightText}
            </text>
            {rightVal !== null && (
              <text
                x={268}
                y={16}
                textAnchor="middle"
                fill="#047857"
                fontSize="11"
                fontWeight="700"
              >
                = {formatNumber(rightVal)}
              </text>
            )}
          </g>
        </g>
      </svg>

      {canInteract && (
        <div className="space-y-2.5 rounded-xl bg-slate-50 p-3">
          {(canRemovePositive || removedConst !== 0) && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {canRemovePositive && (
                <button
                  type="button"
                  onClick={() => setRemovedConst((prev) => prev + removableAmount)}
                  className="min-h-11 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-bold text-indigo-800 shadow-xs transition hover:border-indigo-400 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Remove constant from both sides
                </button>
              )}
              {removedConst !== 0 && (
                <>
                  <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-bold text-indigo-800">
                    −{formatNumber(removedConst)} each side
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRemovedConst(0);
                      setTestX(null);
                    }}
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                  >
                    Reset
                  </button>
                </>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-extrabold tabular-nums text-slate-800">
              Test {widget.unknown_label}: {testX === null ? "?" : formatNumber(testX)}
            </span>
            <button
              type="button"
              onClick={() => handleStepX(-1)}
              className="min-h-11 min-w-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-800 shadow-xs transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label={`Decrease test ${widget.unknown_label} by 1`}
            >
              −1
            </button>
            <button
              type="button"
              onClick={() => handleStepX(1)}
              className="min-h-11 min-w-11 rounded-xl border border-indigo-300 bg-indigo-50 px-3 text-sm font-bold text-indigo-900 shadow-xs transition hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label={`Increase test ${widget.unknown_label} by 1`}
            >
              +1
            </button>
            <button
              type="button"
              onClick={() => handleStepX(5)}
              className="min-h-11 min-w-11 rounded-xl border border-indigo-300 bg-indigo-50 px-3 text-sm font-bold text-indigo-900 shadow-xs transition hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label={`Increase test ${widget.unknown_label} by 5`}
            >
              +5
            </button>
          </div>
        </div>
      )}

      <p className="text-center text-xs font-medium text-slate-500">
        Find the value of{" "}
        <span className="font-bold text-indigo-700">{widget.unknown_label}</span> that
        keeps both sides equal.
      </p>
    </div>
  );
}
