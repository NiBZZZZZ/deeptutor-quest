"use client";

import { useEffect, useState } from "react";
import type { WidgetPayload } from "@/lib/types";

type FermiBuilderPayload = Extract<WidgetPayload, { kind: "fermi_builder" }>;

function orderOfMagnitudeBadge(value: number): string {
  if (value <= 0) return "0";
  const exp = Math.floor(Math.log10(value));
  const label =
    exp <= 0
      ? "ones"
      : exp === 1
        ? "tens"
        : exp === 2
          ? "hundreds"
          : exp === 3
            ? "thousands"
            : exp === 4
              ? "ten-thousands"
              : exp === 5
                ? "hundred-thousands"
                : "millions+";
  return `~10^${exp} (${label})`;
}

export function FermiBuilderWidget({
  widget,
  onChangeValue,
  showHints = false,
}: {
  widget: FermiBuilderPayload;
  value?: string;
  onChangeValue: (val: string) => void;
  showHints?: boolean;
}) {
  const [values, setValues] = useState<number[]>(() =>
    widget.steps.map((s) => s.default_value),
  );
  const [touched, setTouched] = useState(false);

  const product = values.reduce((acc, v) => acc * v, 1);

  useEffect(() => {
    setValues(widget.steps.map((s) => s.default_value));
    setTouched(false);
  }, [widget.scenario, widget.steps]);

  useEffect(() => {
    onChangeValue(touched ? String(product) : "");
  }, [product, touched, onChangeValue]);

  const updateStep = (idx: number, nextRaw: number) => {
    const spec = widget.steps[idx];
    const clamped = Math.max(spec.min, Math.min(spec.max, nextRaw));
    setTouched(true);
    setValues((prev) => prev.map((v, i) => (i === idx ? clamped : v)));
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
            Live Fermi Estimate
          </p>
          <p className="text-lg font-extrabold text-indigo-950">
            {values.map((v) => v.toLocaleString()).join(" × ")} ={" "}
            <span className="text-indigo-700">
              {product.toLocaleString()} {widget.unit}
            </span>
          </p>
        </div>
        <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
          {orderOfMagnitudeBadge(product)}
        </span>
      </div>

      <div className="space-y-3">
        {widget.steps.map((spec, idx) => {
          const current = values[idx] ?? spec.default_value;
          return (
            <div
              key={spec.id}
              className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">{spec.label}</p>
                  {showHints && (
                    <p className="text-xs text-slate-600">{spec.anchor_hint}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateStep(idx, current - spec.step)}
                    aria-label={`Decrease ${spec.label}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-base font-extrabold text-slate-800 shadow-xs transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    −
                  </button>
                  <span className="min-w-20 text-center text-sm font-extrabold text-indigo-900">
                    {current.toLocaleString()} {spec.unit}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateStep(idx, current + spec.step)}
                    aria-label={`Increase ${spec.label}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-base font-extrabold text-slate-800 shadow-xs transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={spec.min}
                max={spec.max}
                step={spec.step}
                value={current}
                onChange={(e) => updateStep(idx, Number(e.target.value))}
                aria-label={spec.label}
                className="h-3 w-full cursor-pointer accent-indigo-600"
              />
              <div className="flex justify-between text-[11px] font-medium text-slate-500">
                <span>{spec.min.toLocaleString()}</span>
                <span>{spec.max.toLocaleString()}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
