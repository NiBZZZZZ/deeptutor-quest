"use client";

import type { WidgetPayload } from "@/lib/types";

type BalanceScalePayload = Extract<WidgetPayload, { kind: "balance_scale" }>;

export function BalanceScale({ widget }: { widget: BalanceScalePayload }) {
  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <svg
        viewBox="0 0 360 120"
        className="h-28 w-full"
        role="img"
        aria-label={`Balance scale with ${widget.left.join(" plus ")} equal to ${widget.right.join(" plus ")}`}
      >
        {/* Base & fulcrum */}
        <polygon points="160,112 200,112 180,72" fill="#475569" />
        {/* Beam */}
        <line x1={48} y1={70} x2={312} y2={70} stroke="#0f172a" strokeWidth={5} strokeLinecap="round" />
        {/* Left pan */}
        <line x1={96} y1={70} x2={96} y2={58} stroke="#64748b" strokeWidth={3} />
        <rect x={36} y={24} width={120} height={36} rx={8} fill="#eef2ff" stroke="#4f46e5" strokeWidth={2} />
        <text x={96} y={47} textAnchor="middle" fill="#312e81" fontSize="15" fontWeight="700">
          {widget.left.join(" + ")}
        </text>
        {/* Right pan */}
        <line x1={264} y1={70} x2={264} y2={58} stroke="#64748b" strokeWidth={3} />
        <rect x={204} y={24} width={120} height={36} rx={8} fill="#ecfdf5" stroke="#059669" strokeWidth={2} />
        <text x={264} y={47} textAnchor="middle" fill="#065f46" fontSize="15" fontWeight="700">
          {widget.right.join(" + ")}
        </text>
      </svg>
      <p className="text-center text-xs font-medium text-slate-500">
        Find the value of <span className="font-bold text-indigo-700">{widget.unknown_label}</span> that keeps both sides equal.
      </p>
    </div>
  );
}
