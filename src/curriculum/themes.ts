import type { ThemeId, UxSkin } from "@/lib/types";

export interface ThemeConfig {
  id: ThemeId;
  label: string;
  emoji: string;
  badgeClass: string;
  accentBg: string;
  accentBar: string;
  rankTitles: [string, string, string, string, string, string];
  greeting: string;
  bossTitle: string;
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  anime_guild: {
    id: "anime_guild",
    label: "Anime Guild",
    emoji: "⚔️",
    badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-300",
    accentBg: "bg-indigo-600",
    accentBar: "bg-indigo-500",
    rankTitles: [
      "Scout",
      "Trailblazer",
      "Strategist",
      "Blade Master",
      "Guild Captain",
      "Grandmaster",
    ],
    greeting: "Ready to clear today's guild quest?",
    bossTitle: "Guild Guardian",
  },
  space_mechs: {
    id: "space_mechs",
    label: "Space Mechs",
    emoji: "🚀",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-300",
    accentBg: "bg-sky-600",
    accentBar: "bg-sky-500",
    rankTitles: [
      "Cadet",
      "Engineer",
      "Mech Pilot",
      "Flight Lead",
      "Star Commander",
      "Orbital Legend",
    ],
    greeting: "Systems online, pilot. Launch the mission!",
    bossTitle: "Orbital Warden",
  },
  animal_rescue: {
    id: "animal_rescue",
    label: "Animal Rescue",
    emoji: "🦊",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300",
    accentBg: "bg-emerald-600",
    accentBar: "bg-emerald-500",
    rankTitles: [
      "Tracker",
      "Ranger",
      "Wildlife Medic",
      "Pack Leader",
      "Sanctuary Warden",
      "Apex Guardian",
    ],
    greeting: "The sanctuary crew is counting on you today!",
    bossTitle: "Alpha Keeper",
  },
  sports: {
    id: "sports",
    label: "Championship Sports",
    emoji: "🏆",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
    accentBg: "bg-amber-600",
    accentBar: "bg-amber-500",
    rankTitles: [
      "Rookie",
      "Starter",
      "Playmaker",
      "All-Star",
      "Team Captain",
      "Hall of Fame",
    ],
    greeting: "Game time! Warm up and dominate the scoreboard.",
    bossTitle: "Championship Final",
  },
  studio_slate: {
    id: "studio_slate",
    label: "Studio Slate",
    emoji: "◻",
    badgeClass: "bg-slate-900 text-slate-100 border-slate-700",
    accentBg: "bg-slate-900",
    accentBar: "bg-slate-700",
    rankTitles: [
      "Tier 1",
      "Tier 2",
      "Tier 3",
      "Tier 4",
      "Tier 5",
      "Tier 6",
    ],
    greeting: "Focused session ready. Pick a skill to practice.",
    bossTitle: "Mastery Check",
  },
  studio_paper: {
    id: "studio_paper",
    label: "Studio Paper",
    emoji: "▪",
    badgeClass: "bg-stone-100 text-stone-800 border-stone-300",
    accentBg: "bg-stone-800",
    accentBar: "bg-stone-600",
    rankTitles: [
      "Level 1",
      "Level 2",
      "Level 3",
      "Level 4",
      "Level 5",
      "Level 6",
    ],
    greeting: "Ready when you are. Select a topic to begin.",
    bossTitle: "Mastery Check",
  },
};

export const EXPLORER_THEMES: ThemeConfig[] = [
  THEMES.anime_guild,
  THEMES.space_mechs,
  THEMES.animal_rescue,
  THEMES.sports,
];

export const STUDIO_THEMES: ThemeConfig[] = [
  THEMES.studio_slate,
  THEMES.studio_paper,
];

export const THEME_LIST: ThemeConfig[] = [
  ...EXPLORER_THEMES,
  ...STUDIO_THEMES,
];

export const AVATAR_OPTIONS: string[] = ["🦊", "🐺", "🐉", "🤖", "🦅", "🐼", "🚀", "⚡"];

export const INITIALS_AVATAR_OPTIONS: string[] = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "J",
  "K",
  "L",
  "M",
  "N",
  "R",
  "S",
  "T",
  "Z",
];

export const SKIN_LEXICON: Record<
  UxSkin,
  {
    mapTitle: string;
    bossLabel: string;
    rookieLabel: string;
    gauntletLabel: string;
    switchLabel: string;
    xpUnit: string;
    freshBadge: string;
    revealHeader: string;
    revealCta: string;
    skeletonLoading: string;
    streakResetNote: string;
    rushTapNote: string;
    teachMeLabel: string;
  }
> = {
  early_reader: {
    mapTitle: "My Adventure Map",
    bossLabel: "Star Challenge",
    rookieLabel: "Help Buddy",
    gauntletLabel: "Quick Practice",
    switchLabel: "Pick a Mission",
    xpUnit: "Stars",
    freshBadge: "✨ Brand-New Story",
    revealHeader: "Good try! Let's look at the clue",
    revealCta: "Got It — New Story! →",
    skeletonLoading: "✨ Making a brand-new story...",
    streakResetNote: "Fresh start! 3 stars in a row unlocks the Star Challenge.",
    rushTapNote: "Pause and read one clue first — you've got this!",
    teachMeLabel: "📖 Show Me How",
  },
  explorer: {
    mapTitle: "Quest Map",
    bossLabel: "Boss Stage",
    rookieLabel: "Teach the Rookie",
    gauntletLabel: "Speed Gauntlet",
    switchLabel: "Switch Quest",
    xpUnit: "XP",
    freshBadge: "✨ Fresh Quest",
    revealHeader: "Not quite — here's the clue",
    revealCta: "Got It — Try a Fresh Problem →",
    skeletonLoading: "✨ Crafting a fresh quest...",
    streakResetNote: "Streak reset (0/3) — next fresh card starts a new run.",
    rushTapNote: "Quick tap! Take a moment to check the clue next time.",
    teachMeLabel: "💡 Teach Me This",
  },
  studio: {
    mapTitle: "Skill Graph",
    bossLabel: "Mastery Check",
    rookieLabel: "Error Analysis",
    gauntletLabel: "Timed Review",
    switchLabel: "Change Topic",
    xpUnit: "Pts",
    freshBadge: "New Variant",
    revealHeader: "Answer Review",
    revealCta: "Continue to New Problem →",
    skeletonLoading: "Generating a new problem...",
    streakResetNote: "Mastery streak reset (0/3).",
    rushTapNote: "Submitted quickly — verify key details before locking in.",
    teachMeLabel: "Learn Concept",
  },
};
