"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import skillGraphData from "@/curriculum/skill-graph.json";
import type { SkillNode } from "@/lib/types";

const NODE_TITLE_MAP = new Map(
  (skillGraphData as SkillNode[]).map((n) => [n.id, n.title]),
);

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

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">
          Session Transcript: {sessionId}
        </h1>
        <Link
          href="/parent"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Back to Summary
        </Link>
      </div>

      {!loaded ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
          Loading transcript...
        </div>
      ) : turns.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          No answers recorded for this session yet.
        </div>
      ) : (
        <ul className="space-y-2">
          {turns.map((turn) => (
            <li
              key={turn.id}
              className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-4 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-bold text-slate-800">
                  {NODE_TITLE_MAP.get(turn.node_id) ?? turn.node_id}
                </span>
                <div className="flex items-center gap-2">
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
                  <span>
                    {turn.input_mode}
                    {turn.error_code ? ` · ${turn.error_code.replace(/_/g, " ")}` : ""}
                  </span>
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
