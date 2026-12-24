"use client";

import { useState } from "react";
import { gradeBandRange, type GradeBand, type UxSkin } from "@/lib/types";
import type { QuestMapNodeView } from "@/session/quest-map";

type DomainFilter =
  | "all"
  | "math"
  | "logic"
  | "reading_rhetoric"
  | "science_eng"
  | "real_world_ai";

const REAL_WORLD_TAGS = new Set([
  "real_world",
  "real-world",
  "ai",
  "ai_literacy",
  "decision_making",
  "systems",
  "media_literacy",
  "financial",
  "finance",
]);

const FILTER_TABS: Array<{ id: DomainFilter; label: string }> = [
  { id: "all", label: "All Quests" },
  { id: "math", label: "Math" },
  { id: "logic", label: "Logic" },
  { id: "reading_rhetoric", label: "Reading & Rhetoric" },
  { id: "science_eng", label: "Science & Eng" },
  { id: "real_world_ai", label: "Real-World & AI" },
];

const STUDIO_FILTER_TABS: Array<{ id: DomainFilter; label: string }> = [
  { id: "all", label: "All Domains" },
  { id: "math", label: "Math" },
  { id: "logic", label: "Logic" },
  { id: "reading_rhetoric", label: "Reading & Rhetoric" },
  { id: "science_eng", label: "Science & Eng" },
  { id: "real_world_ai", label: "Applied & AI" },
];

const DOMAIN_BADGE_STYLES: Record<string, string> = {
  math: "bg-indigo-100 text-indigo-700",
  logic: "bg-sky-100 text-sky-700",
  reading: "bg-emerald-100 text-emerald-700",
  rhetoric: "bg-violet-100 text-violet-700",
  science: "bg-teal-100 text-teal-800",
  engineering: "bg-orange-100 text-orange-800",
};

function isRealWorldNode(node: QuestMapNodeView): boolean {
  const tags = (node as QuestMapNodeView & { tags?: string[] }).tags;
  if (Array.isArray(tags) && tags.some((t) => REAL_WORLD_TAGS.has(t.toLowerCase()))) {
    return true;
  }
  return (
    node.id.startsWith("rw-") ||
    node.id.startsWith("ai-") ||
    node.id.startsWith("dm-") ||
    node.id.startsWith("eng-")
  );
}

function matchesFilter(node: QuestMapNodeView, filter: DomainFilter): boolean {
  if (filter === "all") return true;
  if (filter === "real_world_ai") return isRealWorldNode(node);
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
  recommendedNodeId,
  gradeBand,
  uxSkin = "explorer",
  onSelectNode,
}: {
  nodes: QuestMapNodeView[];
  activeNodeId: string | null;
  recommendedNodeId?: string | null;
  gradeBand?: GradeBand;
  uxSkin?: UxSkin;
  onSelectNode: (nodeId: string, mode?: "boss" | "recharge" | "frontier") => void;
}) {
  const [filter, setFilter] = useState<DomainFilter>("all");
  const [showAllGrades, setShowAllGrades] = useState(false);

  const scopedNodes = (() => {
    if (!gradeBand || showAllGrades) return nodes;
    const [bandMin, bandMax] = gradeBandRange(gradeBand);
    return nodes.filter((n) => {
      if (
        n.status === "mastered" ||
        n.status === "practicing" ||
        n.streak > 0 ||
        n.id === recommendedNodeId ||
        n.id === activeNodeId
      ) {
        return true;
      }
      const nMin = n.grade_min ?? 3;
      const nMax = n.grade_max ?? 5;
      return nMin <= bandMax + 1 && nMax >= bandMin;
    });
  })();

  const hiddenCount = nodes.length - scopedNodes.length;
  const visibleNodes = scopedNodes.filter((n) => matchesFilter(n, filter));
  const masteredCount = scopedNodes.filter((n) => n.status === "mastered").length;
  const rechargeCount = scopedNodes.filter((n) => n.reviewDue).length;

  if (uxSkin === "studio") {
    const domains = [
      { key: "math", label: "Math" },
      { key: "logic", label: "Logic" },
      { key: "reading", label: "Reading" },
      { key: "rhetoric", label: "Rhetoric" },
      { key: "science", label: "Science" },
      { key: "engineering", label: "Engineering" },
    ] as const;

    const domainBars = domains
      .map((d) => {
        const group = nodes.filter((n) => n.domain_tag === d.key);
        const done = group.filter((n) => n.status === "mastered").length;
        const pct = group.length > 0 ? Math.round((done / group.length) * 100) : 0;
        return { ...d, total: group.length, done, pct };
      })
      .filter((d) => d.total > 0);

    return (
      <div className="space-y-4 rounded-xl border border-slate-300 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
              Skill Graph
            </h2>
            {gradeBand && (
              <span className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                {gradeBand.replace("g", "G")}
              </span>
            )}
            <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-700">
              {masteredCount} / {scopedNodes.length} Mastered
            </span>
            {rechargeCount > 0 && (
              <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-amber-900">
                {rechargeCount} Review Due
              </span>
            )}
            {(hiddenCount > 0 || showAllGrades) && (
              <button
                type="button"
                onClick={() => setShowAllGrades((v) => !v)}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {showAllGrades ? "My Grade Level" : `Explore All Grades (+${hiddenCount})`}
              </button>
            )}
          </div>
          <span className="text-xs text-slate-500">
            3 consecutive correct + Mastery Check to complete
          </span>
        </div>

        {domainBars.length > 0 && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {domainBars.map((bar) => (
              <div
                key={bar.key}
                className="rounded-lg border border-slate-200 bg-slate-50 p-2.5"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>{bar.label}</span>
                  <span className="tabular-nums text-slate-500">
                    {bar.done}/{bar.total}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-slate-900 transition-all"
                    style={{ width: `${bar.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {STUDIO_FILTER_TABS.map((tab) => {
            const isActive = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-11 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  isActive
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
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
            const isRecommended = node.id === recommendedNodeId && !locked;
            const mode: "boss" | "recharge" | "frontier" = node.bossReady
              ? "boss"
              : node.reviewDue
                ? "recharge"
                : "frontier";

            return (
              <button
                key={node.id}
                type="button"
                disabled={locked}
                onClick={() => onSelectNode(node.id, mode)}
                className={`min-h-11 rounded-lg border p-3 text-left transition ${
                  locked
                    ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                    : active
                      ? "border-slate-900 bg-slate-100 text-slate-950"
                      : node.bossReady || node.reviewDue
                        ? "border-amber-400 bg-amber-50/70 text-slate-950 hover:border-amber-500"
                        : "border-slate-200 bg-white text-slate-900 hover:border-slate-400"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {node.domain_tag}
                  </span>
                  {node.bossReady && !node.gapFlag && (
                    <span className="rounded border border-slate-900 bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      Mastery Check
                    </span>
                  )}
                  {node.reviewDue && !node.bossReady && (
                    <span className="rounded border border-amber-400 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                      Review Due
                    </span>
                  )}
                  {node.gapFlag && !locked && (
                    <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      Needs Review
                    </span>
                  )}
                  {node.status === "mastered" && !node.bossReady && !node.reviewDue && (
                    <span className="rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                      Mastered
                    </span>
                  )}
                  {isRecommended && !node.bossReady && !node.reviewDue && node.status !== "mastered" && (
                    <span className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                      Next Up
                    </span>
                  )}
                  {!locked &&
                    node.status !== "mastered" &&
                    !node.bossReady &&
                    node.streak > 0 && (
                      <span className="text-[11px] font-semibold tabular-nums text-slate-600">
                        {Math.min(3, node.streak)}/3
                      </span>
                    )}
                </div>
                <p className="mt-1 text-sm font-semibold">{node.title}</p>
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

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
            Quest Map
          </h2>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold tabular-nums text-emerald-800">
            {masteredCount} / {scopedNodes.length} Mastered
          </span>
          {rechargeCount > 0 && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
              ⚡ {rechargeCount} Shield{rechargeCount > 1 ? "s" : ""} Due
            </span>
          )}
          {(hiddenCount > 0 || showAllGrades) && (
            <button
              type="button"
              onClick={() => setShowAllGrades((v) => !v)}
              className="min-h-11 rounded-full border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
            >
              {showAllGrades ? "My Grade Level" : `Explore All Grades (+${hiddenCount})`}
            </button>
          )}
        </div>
        <span className="text-xs text-slate-500">
          3 in a row + Boss Stage to master · Recharge to grow shields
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
          const isRecommended = node.id === recommendedNodeId && !locked;
          const badgeClass =
            DOMAIN_BADGE_STYLES[node.domain_tag] ?? "bg-slate-100 text-slate-600";
          const mode: "boss" | "recharge" | "frontier" = node.bossReady
            ? "boss"
            : node.reviewDue
              ? "recharge"
              : "frontier";
          return (
            <button
              key={node.id}
              type="button"
              disabled={locked}
              onClick={() => onSelectNode(node.id, mode)}
              className={`min-h-11 rounded-xl border p-3 text-left transition ${
                locked
                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500"
                  : node.bossReady || node.reviewDue
                    ? "border-amber-400 bg-amber-50 text-amber-950 hover:border-amber-500"
                    : active
                      ? "border-indigo-500 bg-indigo-50 text-indigo-950"
                      : "border-slate-200 bg-slate-50 text-slate-900 hover:border-indigo-300"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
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
                {node.reviewDue && !node.bossReady && (
                  <span className="animate-pulse rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                    ⚡ Recharge
                  </span>
                )}
                {node.status === "mastered" && !node.bossReady && !node.reviewDue && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    🛡️{node.shieldStrength} Mastered
                  </span>
                )}
                {isRecommended && !node.bossReady && !node.reviewDue && node.status !== "mastered" && (
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                    Today&apos;s Pick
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
