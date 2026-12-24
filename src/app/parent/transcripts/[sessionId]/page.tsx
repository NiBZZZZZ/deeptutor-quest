"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import skillGraphData from "@/curriculum/skill-graph.json";
import type { ErrorCode, SkillNode } from "@/lib/types";

const NODE_TITLE_MAP = new Map(
  (skillGraphData as SkillNode[]).map((n) => [n.id, n.title]),
);

const ERROR_LABELS: Record<ErrorCode, string> = {
  arithmetic_slip: "Calculation slip",
  place_value: "Tens & ones place value",
  sign_error: "Mixed up add vs. subtract",
  fraction_unreduced: "Fraction not simplified",
  fraction_equiv: "Fraction mismatch",
  remainder_invalid: "Leftover larger than divisor",
  logic_contradiction: "Clue mismatch",
  logic_missing_constraint: "Missed a logic rule",
  missing_claim: "Missing main claim",
  weak_reason: "Reason needs a clearer link",
  missing_evidence: "Missing clue from the story",
  logic_converse_trap: "Reversed an if/then rule",
  logic_inverse_trap: "Assumed 'not P' means 'not Q'",
  unit_price_trap: "Compared total instead of unit price",
  ignored_constraint: "Missed a build limit",
  bottleneck_miss: "Upgraded a non-bottleneck station",
  sunk_cost_fallacy: "Chased past losses",
  critical_path_slip: "Summed parallel tasks linearly",
  estimation_off_scale: "Estimate was far off scale",
  spatial_orientation: "Rotated or folded cube face incorrectly",
  confounded_variable: "Changed more than one test variable",
  short_term_greed: "Picked short-term move over long-term trust",
  syntax_malformed: "Math notation syntax slip",
  algebra_equivalence: "Algebraic expression not equivalent",
  unsimplified_form: "Expression needs simplifying",
  unfactored_form: "Expression needs factoring",
  coordinate_swapped: "Swapped x and y coordinates",
  inequality_direction: "Inequality sign flipped",
  inequality_boundary: "Inclusive vs. strict boundary slip",
  missing_solution: "Missed a valid solution",
  extraneous_solution: "Included an extra invalid solution",
  exponent_magnitude: "Power-of-10 exponent off",
  percent_decimal_shift: "Percent/decimal shifted by 100×",
};

function getErrorLabel(code: string): string {
  return (ERROR_LABELS as Record<string, string>)[code] ?? code.replace(/_/g, " ");
}

type TranscriptFilter = "all" | "needs_help";

interface TurnRow {
  id: string;
  node_id: string;
  card_seed: string;
  role: string;
  input_mode: string;
  content: string;
  prompt?: string;
  tutor_reply?: string;
  correct?: boolean;
  coach_source?: string;
  intent: string | null;
  error_code: string | null;
  created_at: string;
}

export default function TranscriptDrillDownPage() {
  const params = useParams<{ sessionId: string }>();
  const sessionId = params.sessionId;
  const [turns, setTurns] = useState<TurnRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<TranscriptFilter>("all");

  useEffect(() => {
    if (!sessionId) return;
    fetch(`/api/parent/transcripts/${encodeURIComponent(sessionId)}`)
      .then((res) => (res.ok ? res.json() : { turns: [] }))
      .then((data: { turns?: TurnRow[] }) => {
        setTurns(data.turns ?? []);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [sessionId]);

  const needsHelpTurns = useMemo(
    () => turns.filter((t) => t.correct === false || Boolean(t.error_code)),
    [turns],
  );

  const visibleTurns = filter === "needs_help" ? needsHelpTurns : turns;

  const sessionDateLabel = useMemo(() => {
    const first = turns[0]?.created_at;
    if (!first) return null;
    const d = new Date(first);
    if (Number.isNaN(d.getTime())) return null;
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(d);
  }, [turns]);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Session Transcript</h1>
          {sessionDateLabel && (
            <p className="text-xs text-slate-500">{sessionDateLabel}</p>
          )}
        </div>
        <Link
          href="/parent"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Back to Summary
        </Link>
      </div>

      {loaded && turns.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-full border px-4 py-1.5 text-xs font-bold transition ${
              filter === "all"
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
            }`}
          >
            All ({turns.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("needs_help")}
            className={`rounded-full border px-4 py-1.5 text-xs font-bold transition ${
              filter === "needs_help"
                ? "border-rose-600 bg-rose-600 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-rose-300"
            }`}
          >
            Missed / Needed Help ({needsHelpTurns.length})
          </button>
        </div>
      )}

      {!loaded ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
          Loading transcript...
        </div>
      ) : turns.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          No answers recorded for this session yet.
        </div>
      ) : visibleTurns.length === 0 ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
          No missed answers or slip-ups in this session!
        </div>
      ) : (
        <ul className="space-y-2">
          {visibleTurns.map((turn) => (
            <li
              key={turn.id}
              className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-4 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-bold text-slate-800">
                  {NODE_TITLE_MAP.get(turn.node_id) ?? turn.node_id}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {typeof turn.correct === "boolean" && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        turn.correct
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {turn.correct ? "Pass" : "Try again"}
                    </span>
                  )}
                  {turn.error_code && (
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                      {getErrorLabel(turn.error_code)}
                    </span>
                  )}
                  <span>{turn.input_mode}</span>
                </div>
              </div>
              {turn.prompt && (
                <p className="text-xs text-slate-600">{turn.prompt}</p>
              )}
              <p className="font-medium text-slate-900">
                Child: {turn.content}
              </p>
              {turn.tutor_reply && (
                <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <span className="font-semibold text-slate-800">
                    Tutor{turn.coach_source ? ` (${turn.coach_source})` : ""}:
                  </span>{" "}
                  {turn.tutor_reply}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
