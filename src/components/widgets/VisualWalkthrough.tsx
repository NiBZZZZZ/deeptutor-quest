"use client";

import { useEffect, useState } from "react";
import { ReadAloudButton } from "@/components/voice/ReadAloudButton";

export function VisualWalkthrough({
  canonicalAnswer,
  steps,
  fallbackReply,
  requireCheck = false,
  onCheckComplete,
  variant = "steps",
  pickedLabel,
  whyWrong,
  whyClue,
  headerText,
  autoRead = false,
}: {
  canonicalAnswer?: string;
  steps?: string[];
  fallbackReply?: string;
  requireCheck?: boolean;
  onCheckComplete?: () => void;
  variant?: "steps" | "choice_reveal";
  pickedLabel?: string;
  whyWrong?: string;
  whyClue?: string;
  headerText?: string;
  autoRead?: boolean;
}) {
  const hasSteps = Boolean(steps && steps.length > 0);
  const hasAnswer = Boolean(canonicalAnswer && canonicalAnswer.trim().length > 0);
  const [checkedStep, setCheckedStep] = useState<number | null>(null);

  const resetKey = `${canonicalAnswer ?? ""}|${steps?.join("||") ?? ""}|${whyClue ?? ""}`;
  useEffect(() => {
    setCheckedStep(null);
  }, [resetKey]);

  if (!hasSteps && !hasAnswer && !fallbackReply && !whyClue && !whyWrong) return null;

  if (variant === "choice_reveal") {
    const readText = [
      headerText ?? "Good try! Let's look at the clue.",
      !whyWrong && pickedLabel ? `Your pick: ${pickedLabel}` : "",
      whyWrong ? `Why your pick didn't fit: ${whyWrong}` : "",
      whyClue ? `The clue to spot: ${whyClue}` : "",
      canonicalAnswer ? `Best answer: ${canonicalAnswer}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div
        className="space-y-3 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-indigo-50/70 p-4"
        role="region"
        aria-label="Clue review"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-amber-200/80 text-xs font-bold text-amber-900"
            >
              🔎
            </span>
            <h4 className="text-xs font-extrabold uppercase tracking-wide text-amber-900">
              {headerText ?? "Good try! Let's look at the clue"}
            </h4>
          </div>
          <ReadAloudButton text={readText} label="Read clue" autoPlay={autoRead} />
        </div>

        {(whyWrong || pickedLabel) && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3 py-2 text-sm text-rose-950">
            <span className="font-bold">
              {whyWrong ? "Why your pick didn't fit: " : "Your pick: "}
            </span>
            <span>{whyWrong ?? pickedLabel}</span>
          </div>
        )}

        {(whyClue || fallbackReply) && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-sm text-emerald-950">
            <span className="font-bold">The clue to spot: </span>
            <span>{whyClue ?? fallbackReply}</span>
          </div>
        )}

        {hasSteps && (
          <ol className="space-y-1.5">
            {steps!.map((step, idx) => (
              <li
                key={`${idx}-${step}`}
                className="flex items-start gap-2 rounded-xl border border-white/80 bg-white/80 px-3 py-1.5 text-xs text-slate-800"
              >
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}

        {hasAnswer && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="text-xs font-semibold text-slate-600">Best answer:</span>
            <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-600 px-3 py-1 text-sm font-extrabold text-white shadow-xs">
              {canonicalAnswer}
            </span>
          </div>
        )}
      </div>
    );
  }

  const needsCheck = requireCheck && hasSteps && checkedStep === null;

  function handleSelectStep(idx: number) {
    setCheckedStep(idx);
    onCheckComplete?.();
  }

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
          {steps!.map((step, idx) => {
            const isPicked = checkedStep === idx;
            return (
              <li
                key={`${idx}-${step}`}
                className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 text-sm shadow-xs transition ${
                  isPicked
                    ? "border-emerald-300 bg-emerald-50/90 text-emerald-950"
                    : "border-white/80 bg-white/80 text-slate-800"
                }`}
              >
                <span
                  className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${
                    isPicked ? "bg-emerald-600" : "bg-indigo-600"
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            );
          })}
        </ol>
      ) : (
        fallbackReply && (
          <p className="rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-sm leading-relaxed text-slate-800">
            {fallbackReply}
          </p>
        )
      )}

      {needsCheck && (
        <div className="space-y-2 rounded-xl border border-indigo-200 bg-white/90 p-3">
          <p className="text-xs font-bold text-indigo-900">
            Got it — let me check the key step:
          </p>
          <p className="text-xs text-slate-600">
            Pick the step that helped you most to reveal the answer:
          </p>
          <div className="flex flex-wrap gap-2">
            {steps!.map((_, idx) => (
              <button
                key={`check-${idx}`}
                type="button"
                onClick={() => handleSelectStep(idx)}
                className="min-h-11 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 text-xs font-extrabold text-indigo-900 transition hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Step {idx + 1}
              </button>
            ))}
          </div>
        </div>
      )}

      {hasAnswer && !needsCheck && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs font-semibold text-slate-600">Final answer:</span>
          <span className="inline-flex items-center rounded-full border border-indigo-300 bg-indigo-600 px-3 py-1 text-sm font-extrabold text-white shadow-xs">
            {canonicalAnswer}
          </span>
          {requireCheck && checkedStep !== null && (
            <span className="text-xs font-bold text-emerald-700">
              ✓ Step {checkedStep + 1} checked!
            </span>
          )}
        </div>
      )}
    </div>
  );
}
