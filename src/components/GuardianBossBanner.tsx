"use client";

export function GuardianBossBanner({
  nodeTitle,
  shieldsRemaining,
  totalShields = 3,
  bossTitle,
}: {
  nodeTitle: string;
  shieldsRemaining: number;
  totalShields?: number;
  bossTitle?: string;
}) {
  const safeTotal = Math.max(1, totalShields);
  const intact = Math.max(0, Math.min(safeTotal, shieldsRemaining));
  const heading = bossTitle ?? "Guardian Boss";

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
