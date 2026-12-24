"use client";

import type { UxSkin } from "@/lib/types";

export function GuardianBossBanner({
  nodeTitle,
  shieldsRemaining,
  totalShields = 3,
  bossTitle,
  uxSkin = "explorer",
}: {
  nodeTitle: string;
  shieldsRemaining: number;
  totalShields?: number;
  bossTitle?: string;
  uxSkin?: UxSkin;
}) {
  const safeTotal = Math.max(1, totalShields);
  const intact = Math.max(0, Math.min(safeTotal, shieldsRemaining));
  const heading = bossTitle ?? (uxSkin === "studio" ? "Mastery Check" : "Guardian Boss");

  if (uxSkin === "studio") {
    const completed = safeTotal - intact;
    return (
      <div
        className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900"
        role="region"
        aria-label={`Mastery Check for ${nodeTitle}: ${completed} of ${safeTotal} items completed`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              MASTERY CHECK · No hints
            </p>
            <h3 className="text-sm font-semibold text-slate-900">{nodeTitle}</h3>
          </div>

          <div
            className="flex items-center gap-1.5"
            aria-label={`${completed} of ${safeTotal} segments complete`}
          >
            {Array.from({ length: safeTotal }, (_, idx) => {
              const isDone = idx < completed;
              return (
                <span
                  key={idx}
                  aria-hidden="true"
                  className={`h-2.5 w-8 rounded-full border transition ${
                    isDone
                      ? "border-slate-900 bg-slate-900"
                      : "border-slate-300 bg-white"
                  }`}
                />
              );
            })}
            <span className="ml-1 text-xs font-semibold tabular-nums text-slate-600">
              {completed}/{safeTotal}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative overflow-hidden rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-purple-900 via-purple-800 to-amber-700 p-4 text-white shadow-sm"
      role="region"
      aria-label={`${heading} challenge for ${nodeTitle}: ${intact} of ${safeTotal} shields remaining`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-amber-200">
            ⚔️ Boss Battle
          </p>
          <h3 className="text-lg font-black leading-tight text-white">{heading}</h3>
          <p className="text-xs font-semibold text-purple-100">{nodeTitle}</p>
        </div>

        <div
          className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-black/20 px-3 py-2"
          aria-label={`${intact} of ${safeTotal} shields intact`}
        >
          {Array.from({ length: safeTotal }, (_, idx) => {
            const isIntact = idx < intact;
            return (
              <span
                key={idx}
                aria-hidden="true"
                className={`text-2xl leading-none transition ${
                  isIntact ? "opacity-100 drop-shadow-sm" : "scale-90 opacity-25 grayscale"
                }`}
              >
                🛡️
              </span>
            );
          })}
        </div>
      </div>

      <p className="mt-2.5 text-xs font-medium text-amber-100">
        Break all {safeTotal} shields with zero hints to master this skill!
      </p>
    </div>
  );
}
