"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

interface ReportDomainRow {
  domain_tag: string;
  label?: string;
  mastered?: number;
  in_progress?: number;
  total?: number;
  turns?: number;
  accuracy_pct?: number | null;
}

interface ReportSkillRow {
  node_id: string;
  title?: string;
  domain_tag?: string;
  status?: string;
  streak?: number;
  mastered_at?: string | null;
}

interface ProgressReportPayload {
  generated_at?: string;
  window_days?: number;
  period_start?: string;
  period_end?: string;
  child?: {
    id?: string;
    display_name?: string;
    avatar?: string;
    grade_band?: string;
    ux_skin?: string;
    xp?: number;
  };
  totals?: {
    sessions?: number;
    active_minutes?: number;
    turns?: number;
    accuracy_pct?: number | null;
    first_try_choice_accuracy_pct?: number | null;
    unassisted_accuracy_pct?: number | null;
    mastered_count?: number;
    total_nodes?: number;
  };
  pacing_summary?: {
    thoughtful_pct?: number | null;
    avg_seconds?: number | null;
    rushed_count?: number;
  };
  domains?: ReportDomainRow[];
  skills?: ReportSkillRow[];
  recent_sessions?: Array<{
    id?: string;
    started_at?: string;
    active_seconds?: number;
    turns_count?: number;
    status?: string;
  }>;
  dev_memory_mode?: boolean;
}

const GRADE_BAND_LABELS: Record<string, string> = {
  "g1-2": "Grades 1–2",
  "g3-5": "Grades 3–5",
  "g6-8": "Grades 6–8",
  "g9-12": "Grades 9–12",
};

function formatDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

function csvEscape(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function buildReportCsv(report: ProgressReportPayload): string {
  const lines: string[] = [];
  const childName = report.child?.display_name ?? "Student";
  const gradeBand = report.child?.grade_band
    ? GRADE_BAND_LABELS[report.child.grade_band] ?? report.child.grade_band
    : "";
  const totals = report.totals ?? {};

  lines.push("Section,Field,Value,Extra 1,Extra 2,Extra 3");
  lines.push(
    ["Summary", "Student", childName, gradeBand, `Window: ${report.window_days ?? 30} days`, formatDate(report.generated_at)]
      .map(csvEscape)
      .join(","),
  );
  lines.push(
    ["Summary", "Sessions", totals.sessions ?? 0, "Active Minutes", totals.active_minutes ?? 0, ""]
      .map(csvEscape)
      .join(","),
  );
  lines.push(
    [
      "Summary",
      "Total Turns",
      totals.turns ?? 0,
      "Accuracy %",
      totals.accuracy_pct ?? "",
      totals.unassisted_accuracy_pct !== undefined && totals.unassisted_accuracy_pct !== null
        ? `Unassisted: ${totals.unassisted_accuracy_pct}%`
        : "",
    ]
      .map(csvEscape)
      .join(","),
  );
  lines.push(
    [
      "Summary",
      "Mastered Quests",
      totals.mastered_count ?? 0,
      "Total Quests",
      totals.total_nodes ?? 0,
      "",
    ]
      .map(csvEscape)
      .join(","),
  );
  lines.push(
    [
      "Summary",
      "First-Try Choice Accuracy %",
      totals.first_try_choice_accuracy_pct ?? "",
      "Thoughtful Pace %",
      report.pacing_summary?.thoughtful_pct ?? "",
      typeof report.pacing_summary?.avg_seconds === "number"
        ? `Avg ${report.pacing_summary.avg_seconds}s`
        : "",
    ]
      .map(csvEscape)
      .join(","),
  );

  lines.push("");
  lines.push("Domain,Mastered,In Progress,Total,Turns,Accuracy %");
  for (const d of report.domains ?? []) {
    lines.push(
      [
        d.label ?? d.domain_tag,
        d.mastered ?? 0,
        d.in_progress ?? 0,
        d.total ?? 0,
        d.turns ?? 0,
        d.accuracy_pct ?? "",
      ]
        .map(csvEscape)
        .join(","),
    );
  }

  if (report.skills && report.skills.length > 0) {
    lines.push("");
    lines.push("Skill ID,Title,Domain,Status,Streak,Mastered Date");
    for (const s of report.skills) {
      lines.push(
        [
          s.node_id,
          s.title ?? s.node_id,
          s.domain_tag ?? "",
          s.status ?? "",
          s.streak ?? 0,
          s.mastered_at ? formatDate(s.mastered_at) : "",
        ]
          .map(csvEscape)
          .join(","),
      );
    }
  }

  return lines.join("\n");
}

function ReportContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const childId = searchParams.get("child_id");
  const initialDays = Number(searchParams.get("days") ?? "30");
  const [days, setDays] = useState<number>(
    Number.isFinite(initialDays) && initialDays > 0 ? initialDays : 30,
  );
  const [report, setReport] = useState<ProgressReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (childId) params.set("child_id", childId);
        params.set("days", String(days));
        const res = await fetch(`/api/parent/report?${params.toString()}`);
        if (res.status === 401 || res.status === 403) {
          router.replace("/parent/login");
          return;
        }
        if (!res.ok) {
          throw new Error("Could not load progress report.");
        }
        const data = (await res.json()) as ProgressReportPayload;
        if (active) setReport(data);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load report.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [childId, days]);

  function handleDownloadCsv() {
    if (!report) return;
    const csv = buildReportCsv(report);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = (report.child?.display_name ?? "student")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `deeptutor-report-${safeName}-${days}d.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const studentName = report?.child?.display_name ?? "Student";
  const gradeLabel = report?.child?.grade_band
    ? GRADE_BAND_LABELS[report.child.grade_band] ?? report.child.grade_band
    : "Grades 1–12";
  const totals = report?.totals ?? {};
  const domains = report?.domains ?? [];
  const skills = report?.skills ?? [];

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6 print:max-w-none print:p-0">
      <style jsx global>{`
        @media print {
          body {
            background: #ffffff !important;
            color: #0f172a !important;
          }
          @page {
            margin: 0.6in;
          }
        }
      `}</style>

      {/* Screen-only toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/parent"
          className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Back to Parent Dashboard
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Report window"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>Last 365 days</option>
          </select>
          <button
            type="button"
            disabled={!report}
            onClick={handleDownloadCsv}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            Download CSV
          </button>
          <button
            type="button"
            disabled={!report}
            onClick={() => window.print()}
            className="min-h-11 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Print / Save PDF
          </button>
        </div>
      </div>

      {loading ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Preparing progress report...
        </section>
      ) : error ? (
        <section className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-medium text-rose-900">
          {error}
        </section>
      ) : (
        <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-8 print:rounded-none print:border-0 print:p-0">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-700">
                DeepTutor Quest · Homeschool Portfolio
              </p>
              <h1 className="mt-1 text-3xl font-bold text-slate-900">
                Progress Report: {report?.child?.avatar ? `${report.child.avatar} ` : ""}
                {studentName}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {gradeLabel} · Reporting Window: Last {report?.window_days ?? days} days
                {report?.period_start
                  ? ` (${formatDate(report.period_start)} – ${formatDate(report.period_end)})`
                  : ""}
              </p>
            </div>
            <div className="text-right text-xs text-slate-500">
              <p className="font-semibold text-slate-700">Generated</p>
              <p>{formatDate(report?.generated_at)}</p>
            </div>
          </header>

          {/* Summary KPI Grid */}
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Study Time
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {totals.active_minutes ?? 0} min
              </p>
              <p className="text-xs text-slate-500">
                {totals.sessions ?? 0} {totals.sessions === 1 ? "session" : "sessions"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Problems Solved
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {totals.turns ?? 0}
              </p>
              <p className="text-xs text-slate-500">in selected window</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Accuracy
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {typeof totals.accuracy_pct === "number" ? `${totals.accuracy_pct}%` : "—"}
              </p>
              <p className="text-xs text-slate-500">
                {typeof totals.unassisted_accuracy_pct === "number"
                  ? `${totals.unassisted_accuracy_pct}% unassisted`
                  : "overall rate"}
                {typeof totals.first_try_choice_accuracy_pct === "number"
                  ? ` · ${totals.first_try_choice_accuracy_pct}% first-try choice`
                  : ""}
              </p>
              {typeof report?.pacing_summary?.thoughtful_pct === "number" && (
                <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                  Thoughtful pace: {report.pacing_summary.thoughtful_pct}%
                </p>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Quests Mastered
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {totals.mastered_count ?? 0}
                {totals.total_nodes ? (
                  <span className="text-sm font-medium text-slate-500">
                    {" "}
                    / {totals.total_nodes}
                  </span>
                ) : null}
              </p>
              <p className="text-xs text-slate-500">cumulative mastery</p>
            </div>
          </section>

          {/* Domain Mastery Table */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
              Domain Mastery Breakdown
            </h2>
            {domains.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Domain</th>
                      <th className="px-4 py-2.5 text-right">Mastered</th>
                      <th className="px-4 py-2.5 text-right">In Progress</th>
                      <th className="px-4 py-2.5 text-right">Turns</th>
                      <th className="px-4 py-2.5 text-right">Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {domains.map((d) => (
                      <tr key={d.domain_tag}>
                        <td className="px-4 py-2.5 font-semibold capitalize text-slate-900">
                          {d.label ?? d.domain_tag}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {d.mastered ?? 0}
                          {d.total ? ` / ${d.total}` : ""}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {d.in_progress ?? 0}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {d.turns ?? 0}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                          {typeof d.accuracy_pct === "number" ? `${d.accuracy_pct}%` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
                No domain activity recorded in this reporting window yet.
              </p>
            )}
          </section>

          {/* Skill Ledger */}
          {skills.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                Skill Mastery Ledger
              </h2>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Skill</th>
                      <th className="px-4 py-2.5">Domain</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Streak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {skills.map((s) => (
                      <tr key={s.node_id}>
                        <td className="px-4 py-2 font-medium text-slate-900">
                          {s.title ?? s.node_id}
                        </td>
                        <td className="px-4 py-2 capitalize text-slate-600">
                          {s.domain_tag ?? "—"}
                        </td>
                        <td className="px-4 py-2 capitalize text-slate-700">
                          {s.status ?? "—"}
                        </td>
                        <td className="px-4 py-2 text-right text-slate-700">
                          {s.streak ?? 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </article>
      )}
    </main>
  );
}

export default function ParentReportPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-4xl p-6 text-sm text-slate-600">
          Loading progress report...
        </main>
      }
    >
      <ReportContent />
    </Suspense>
  );
}
