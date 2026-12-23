"use client";

export function VisualWalkthrough({
  canonicalAnswer,
  steps,
  fallbackReply,
}: {
  canonicalAnswer?: string;
  steps?: string[];
  fallbackReply?: string;
}) {
  const hasSteps = Boolean(steps && steps.length > 0);
  const hasAnswer = Boolean(canonicalAnswer && canonicalAnswer.trim().length > 0);

  if (!hasSteps && !hasAnswer && !fallbackReply) return null;

  return (
    <div
      className="space-y-3 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-indigo-50/70 p-4"
      role="region"
      aria-label="Step-by-step walkthrough"
    >
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-amber-200/80 text-xs font-bold text-amber-900"
        >
          💡
        </span>
        <h4 className="text-xs font-extrabold uppercase tracking-wide text-amber-900">
          Visual Walkthrough
        </h4>
      </div>

      {hasSteps ? (
        <ol className="space-y-2">
          {steps!.map((step, idx) => (
            <li
              key={`${idx}-${step}`}
              className="flex items-start gap-2.5 rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-sm text-slate-800 shadow-xs"
            >
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                {idx + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      ) : (
        fallbackReply && (
          <p className="rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-sm leading-relaxed text-slate-800">
            {fallbackReply}
          </p>
        )
      )}

      {hasAnswer && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs font-semibold text-slate-600">Final answer:</span>
          <span className="inline-flex items-center rounded-full border border-indigo-300 bg-indigo-600 px-3 py-1 text-sm font-extrabold text-white shadow-xs">
            {canonicalAnswer}
          </span>
        </div>
      )}
    </div>
  );
}
