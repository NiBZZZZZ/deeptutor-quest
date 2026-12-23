"use client";

import type { TrackBRubricResult } from "@/lib/types";

const PILL_CONFIG = [
  {
    key: "has_claim" as const,
    passLabel: "✓ Clear Claim",
    failLabel: "○ Add Your Claim",
  },
  {
    key: "reason_supports_claim" as const,
    passLabel: "✓ Reason Matches Claim",
    failLabel: "○ Explain Why",
  },
  {
    key: "cites_specific_detail" as const,
    passLabel: "✓ Clue from Story",
    failLabel: "○ Add a Story Clue",
  },
];

export function RubricChecklist({ rubric }: { rubric: TrackBRubricResult }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Answer checklist">
      {PILL_CONFIG.map(({ key, passLabel, failLabel }) => {
        const passed = rubric[key];
        return (
          <li
            key={key}
            className={`inline-flex min-h-8 items-center rounded-full border px-3 py-1 text-xs font-bold ${
              passed
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-amber-300 bg-amber-50 text-amber-800"
            }`}
          >
            {passed ? passLabel : failLabel}
          </li>
        );
      })}
    </ul>
  );
}
