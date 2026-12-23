"use client";

import type { QuestMapNodeView } from "@/session/quest-map";

export function QuestMap({
  nodes,
  activeNodeId,
  onSelectNode,
}: {
  nodes: QuestMapNodeView[];
  activeNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}) {
  return (
    <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
          Quest Map
        </h2>
        <span className="text-xs text-slate-500">
          Solve 3 in a row + Boss Stage to unlock the next area
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {nodes.map((node) => {
          const locked = node.status === "locked";
          const active = node.id === activeNodeId;
          return (
            <button
              key={node.id}
              type="button"
              disabled={locked}
              onClick={() => onSelectNode(node.id)}
              className={`rounded-xl border p-3 text-left transition ${
                locked
                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500"
                  : active
                    ? "border-indigo-500 bg-indigo-50 text-indigo-950"
                    : "border-slate-200 bg-slate-50 text-slate-900 hover:border-indigo-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase text-slate-500">
                  Track {node.track} · {node.domain_tag}
                </span>
                {node.gapFlag && !locked && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    Review Needed
                  </span>
                )}
                {node.bossReady && !node.gapFlag && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    Boss Stage
                  </span>
                )}
                {node.status === "mastered" && !node.bossReady && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    Mastered
                  </span>
                )}
                {!locked && node.status !== "mastered" && !node.bossReady && node.streak > 0 && (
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
