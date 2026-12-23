"use client";

import { useState } from "react";
import type { QuestMapNodeView } from "@/session/quest-map";

type DomainFilter = "all" | "math" | "logic" | "reading_rhetoric" | "science_eng";

const FILTER_TABS: Array<{ id: DomainFilter; label: string }> = [
  { id: "all", label: "All Quests" },
  { id: "math", label: "Math" },
  { id: "logic", label: "Logic" },
  { id: "reading_rhetoric", label: "Reading & Rhetoric" },
  { id: "science_eng", label: "Science & Eng" },
];

const DOMAIN_BADGE_STYLES: Record<string, string> = {
  math: "bg-indigo-100 text-indigo-700",
  logic: "bg-sky-100 text-sky-700",
  reading: "bg-emerald-100 text-emerald-700",
  rhetoric: "bg-violet-100 text-violet-700",
  science: "bg-teal-100 text-teal-800",
  engineering: "bg-orange-100 text-orange-800",
};

function matchesFilter(node: QuestMapNodeView, filter: DomainFilter): boolean {
  if (filter === "all") return true;
  if (filter === "math") return node.domain_tag === "math";
  if (filter === "logic") return node.domain_tag === "logic";
  if (filter === "reading_rhetoric") {
    return node.domain_tag === "reading" || node.domain_tag === "rhetoric";
  }
  return node.domain_tag === "science" || node.domain_tag === "engineering";
}

export function QuestMap({
  nodes,
  activeNodeId,
  onSelectNode,
}: {
  nodes: QuestMapNodeView[];
  activeNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}) {
  const [filter, setFilter] = useState<DomainFilter>("all");
  const visibleNodes = nodes.filter((n) => matchesFilter(n, filter));
  const masteredCount = nodes.filter((n) => n.status === "mastered").length;

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
            Quest Map
          </h2>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold tabular-nums text-emerald-800">
            {masteredCount} / {nodes.length} Mastered
          </span>
        </div>
        <span className="text-xs text-slate-500">
          Solve 3 in a row + Boss Stage to unlock the next area
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTER_TABS.map((tab) => {
          const isActive = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-11 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                isActive
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {visibleNodes.map((node) => {
          const locked = node.status === "locked";
          const active = node.id === activeNodeId;
          const badgeClass =
            DOMAIN_BADGE_STYLES[node.domain_tag] ?? "bg-slate-100 text-slate-600";
          return (
            <button
              key={node.id}
              type="button"
              disabled={locked}
              onClick={() => onSelectNode(node.id)}
              className={`rounded-xl border p-3 text-left transition ${
                locked
                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500"
                  : node.bossReady
                    ? "border-amber-400 bg-amber-50 text-amber-950 hover:border-amber-500"
                    : active
                      ? "border-indigo-500 bg-indigo-50 text-indigo-950"
                      : "border-slate-200 bg-slate-50 text-slate-900 hover:border-indigo-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    locked ? "bg-slate-200 text-slate-500" : badgeClass
                  }`}
                >
                  {node.domain_tag}
                </span>
                {node.gapFlag && !locked && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    Review Needed
                  </span>
                )}
                {node.bossReady && !node.gapFlag && (
                  <span className="animate-pulse rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                    ⚔️ Boss Stage
                  </span>
                )}
                {node.status === "mastered" && !node.bossReady && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    Mastered
                  </span>
                )}
                {!locked &&
                  node.status !== "mastered" &&
                  !node.bossReady &&
                  node.streak > 0 && (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      {Math.min(3, node.streak)}/3
                    </span>
                  )}
              </div>
              <p className="mt-1 text-sm font-bold">{node.title}</p>
              {locked && node.unlockRequirement && (
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {node.unlockRequirement}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
