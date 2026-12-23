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

const OPTIONAL_PILL_CONFIG = [
  {
    key: "addresses_opposing_concern" as const,
    passLabel: "✓ Answered Other Side",
    failLabel: "○ Address Other Side",
  },
  {
    key: "matches_audience" as const,
    passLabel: "✓ Fit the Listener",
    failLabel: "○ Fit the Listener",
  },
  {
    key: "names_source_flaw" as const,
    passLabel: "✓ Named Source Flaw",
    failLabel: "○ Name Source Flaw",
  },
];

export function RubricChecklist({ rubric }: { rubric: TrackBRubricResult }) {
  const pills = [
    ...PILL_CONFIG.map(({ key, passLabel, failLabel }) => ({
      key,
      passed: rubric[key],
      passLabel,
      failLabel,
    })),
    ...OPTIONAL_PILL_CONFIG.flatMap(({ key, passLabel, failLabel }) =>
      typeof rubric[key] === "boolean"
        ? [{ key, passed: rubric[key] as boolean, passLabel, failLabel }]
        : [],
    ),
  ];

  return (
    <ul className="flex flex-wrap gap-2" aria-label="Answer checklist">
      {pills.map(({ key, passed, passLabel, failLabel }) => (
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
      ))}
    </ul>
  );
}
