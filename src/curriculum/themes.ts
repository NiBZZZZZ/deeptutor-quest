import type { ThemeId } from "@/lib/types";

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
};

export const THEME_LIST: ThemeConfig[] = [
  THEMES.anime_guild,
  THEMES.space_mechs,
  THEMES.animal_rescue,
  THEMES.sports,
];

export const AVATAR_OPTIONS: string[] = ["🦊", "🐺", "🐉", "🤖", "🦅", "🐼", "🚀", "⚡"];
