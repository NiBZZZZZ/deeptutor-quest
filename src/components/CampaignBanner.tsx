"use client";

export interface CampaignBannerData {
  id: string;
  title: string;
  currentChapter: number;
  totalChapters?: number;
  intro: string;
  eligibleNodeId: string;
}

export function CampaignBanner({
  campaign,
  onStartChapter,
}: {
  campaign: CampaignBannerData;
  onStartChapter: (eligibleNodeId: string) => void;
}) {
  const total = campaign.totalChapters ?? 5;
  const chapter = Math.max(1, Math.min(total, campaign.currentChapter));

  return (
    <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-amber-50/70 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-600">
            Story Campaign
          </p>
          <h2 className="text-base font-bold text-slate-900">{campaign.title}</h2>
        </div>
        <div
          className="flex items-center gap-1.5"
          aria-label={`Chapter ${chapter} of ${total}`}
        >
          {Array.from({ length: total }).map((_, idx) => {
            const num = idx + 1;
            const done = num < chapter;
            const active = num === chapter;
            return (
              <span
                key={num}
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                  done
                    ? "bg-emerald-500 text-white"
                    : active
                      ? "bg-indigo-600 text-white ring-2 ring-indigo-200"
                      : "bg-slate-200 text-slate-500"
                }`}
              >
                {num}
              </span>
            );
          })}
        </div>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-slate-700">{campaign.intro}</p>

      <div className="mt-3">
        <button
          type="button"
          onClick={() => onStartChapter(campaign.eligibleNodeId)}
          className="min-h-11 rounded-xl bg-indigo-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
        >
          ▶ Play Chapter {chapter}
        </button>
      </div>
    </section>
  );
}
