"use client";

import { useEffect, useState } from "react";

export interface TrophyItem {
  code: string;
  label: string;
  clean_solves: number;
  target?: number;
  tamed: boolean;
}

export function TrophyCaseModal({
  open,
  onClose,
  trophies: initialTrophies,
}: {
  open: boolean;
  onClose: () => void;
  trophies?: TrophyItem[];
}) {
  const [trophies, setTrophies] = useState<TrophyItem[]>(initialTrophies ?? []);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialTrophies) {
      setTrophies(initialTrophies);
      return;
    }
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    fetch("/api/trophies")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            trophies?: TrophyItem[];
            tamed?: Array<{
              error_code: string;
              title: string;
              clean_solves_since_last: number;
              status: string;
            }>;
            in_training?: Array<{
              error_code: string;
              title: string;
              clean_solves_since_last: number;
              status: string;
            }>;
          } | null,
        ) => {
          if (cancelled || !data) return;
          if (Array.isArray(data.trophies)) {
            setTrophies(data.trophies);
            return;
          }
          const combined: TrophyItem[] = [
            ...(data.tamed ?? []).map((t) => ({
              code: t.error_code,
              label: t.title,
              clean_solves: t.clean_solves_since_last,
              target: 3,
              tamed: true,
            })),
            ...(data.in_training ?? []).map((t) => ({
              code: t.error_code,
              label: t.title,
              clean_solves: t.clean_solves_since_last,
              target: 3,
              tamed: false,
            })),
          ];
          setTrophies(combined);
        },
      )
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, initialTrophies]);

  if (!open) return null;

  const tamed = trophies.filter((t) => t.tamed);
  const inTraining = trophies.filter((t) => !t.tamed);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Tricks I Beat"
    >
      <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-amber-600">
              Trophy Case
            </p>
            <h2 className="text-xl font-bold text-slate-900">🏆 Tricks I Beat</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold text-slate-700 hover:bg-slate-100"
          >
            Close
          </button>
        </div>

        {loading ? (
          <p className="mt-6 text-center text-sm font-medium text-slate-500">
            Loading trophies...
          </p>
        ) : trophies.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center text-sm text-slate-600">
            Keep solving quests! When you beat a tricky mistake 3 times in a row, its badge appears here.
          </p>
        ) : (
          <div className="mt-4 space-y-5">
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                Tamed ({tamed.length})
              </h3>
              {tamed.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {tamed.map((t) => (
                    <div
                      key={t.code}
                      className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center"
                    >
                      <p className="text-2xl">🏅</p>
                      <p className="mt-1 text-xs font-bold text-emerald-950">{t.label}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No tricks tamed yet — you&apos;re close!</p>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-indigo-700">
                In Training ({inTraining.length})
              </h3>
              {inTraining.length > 0 ? (
                <ul className="space-y-2">
                  {inTraining.map((t) => {
                    const target = t.target ?? 3;
                    const pct = Math.min(100, Math.round((t.clean_solves / target) * 100));
                    return (
                      <li
                        key={t.code}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800">
                          <span>{t.label}</span>
                          <span className="tabular-nums text-indigo-700">
                            {t.clean_solves}/{target} clean solves
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-indigo-600 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">Every tracked trick is already tamed!</p>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
