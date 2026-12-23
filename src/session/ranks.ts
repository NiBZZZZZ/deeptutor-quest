import { THEMES } from "@/curriculum/themes";
import type { ThemeId } from "@/lib/types";

export const XP_FIRST_TRY = 10;
export const XP_ASSISTED = 5;
export const XP_BOSS_DEFEAT = 30;
export const XP_PLACEMENT = 20;
const PRESTIGE_STEP = 150;

export interface RankTier {
  level: number;
  title: string;
  minXp: number;
}

export const RANKS: RankTier[] = [
  { level: 1, title: "Scout", minXp: 0 },
  { level: 2, title: "Trailblazer", minXp: 50 },
  { level: 3, title: "Strategist", minXp: 120 },
  { level: 4, title: "Mech Pilot", minXp: 220 },
  { level: 5, title: "Guild Captain", minXp: 350 },
  { level: 6, title: "Grandmaster", minXp: 500 },
];

export function getRankForXp(
  xp: number,
  themeId?: ThemeId,
): {
  level: number;
  title: string;
  xp: number;
  nextLevelXp: number | null;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const themeTitles = themeId ? THEMES[themeId]?.rankTitles : undefined;
  let currentIdx = 0;

  for (let i = 0; i < RANKS.length; i += 1) {
    if (safeXp >= RANKS[i].minXp) {
      currentIdx = i;
    }
  }

  const baseTitle = themeTitles?.[currentIdx] ?? RANKS[currentIdx].title;
  const current = RANKS[currentIdx];
  const next = RANKS[currentIdx + 1] ?? null;

  if (!next) {
    const prestige = Math.floor((safeXp - current.minXp) / PRESTIGE_STEP);
    const tierStart = current.minXp + prestige * PRESTIGE_STEP;
    const nextLevelXp = tierStart + PRESTIGE_STEP;
    const progressPct = Math.min(
      100,
      Math.max(0, Math.round(((safeXp - tierStart) / PRESTIGE_STEP) * 100)),
    );

    return {
      level: current.level + prestige,
      title: prestige > 0 ? `${baseTitle} ★${prestige}` : baseTitle,
      xp: safeXp,
      nextLevelXp,
      progressPct,
    };
  }

  const span = next.minXp - current.minXp;
  const earned = safeXp - current.minXp;
  const progressPct = Math.min(100, Math.max(0, Math.round((earned / span) * 100)));

  return {
    level: current.level,
    title: baseTitle,
    xp: safeXp,
    nextLevelXp: next.minXp,
    progressPct,
  };
}
