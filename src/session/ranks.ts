export const XP_FIRST_TRY = 10;
export const XP_ASSISTED = 5;
export const XP_BOSS_DEFEAT = 30;
export const XP_PLACEMENT = 20;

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

export function getRankForXp(xp: number): {
  level: number;
  title: string;
  xp: number;
  nextLevelXp: number | null;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  let currentIdx = 0;

  for (let i = 0; i < RANKS.length; i += 1) {
    if (safeXp >= RANKS[i].minXp) {
      currentIdx = i;
    }
  }

  const current = RANKS[currentIdx];
  const next = RANKS[currentIdx + 1] ?? null;

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      xp: safeXp,
      nextLevelXp: null,
      progressPct: 100,
    };
  }

  const span = next.minXp - current.minXp;
  const earned = safeXp - current.minXp;
  const progressPct = Math.min(100, Math.max(0, Math.round((earned / span) * 100)));

  return {
    level: current.level,
    title: current.title,
    xp: safeXp,
    nextLevelXp: next.minXp,
    progressPct,
  };
}
