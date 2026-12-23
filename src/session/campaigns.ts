import type { ThemeId } from "@/lib/types";

export interface CampaignChapter {
  chapter: 1 | 2 | 3 | 4 | 5;
  title: string;
  intro: string;
  cliffhanger: string;
  eligible_node_ids: string[];
}

export interface CampaignDefinition {
  id: string;
  theme: ThemeId;
  title: string;
  tagline: string;
  chapters: CampaignChapter[];
}

export const CAMPAIGNS: CampaignDefinition[] = [
  {
    id: "guild-lantern-heist",
    theme: "anime_guild",
    title: "The Lantern Heist",
    tagline: "Track down the stolen Guild Star-Lantern across five districts.",
    chapters: [
      {
        chapter: 1,
        title: "Missing from the Vault",
        intro: "At dawn, the Guild's golden Star-Lantern vanishes without a tripped alarm.",
        cliffhanger: "A chalk arrow on the courtyard stone points toward the Market Bridge!",
        eligible_node_ids: [
          "math-add-sub-bar",
          "logic-grid-2x2",
          "read-evidence-tap",
          "math-money-time",
        ],
      },
      {
        chapter: 2,
        title: "Echoes in the Market",
        intro: "Three merchants remember a hooded courier buying rope and ink at midnight.",
        cliffhanger: "The courier's receipt drops a coded signal pattern for the northern gate.",
        eligible_node_ids: [
          "math-number-line-jumps",
          "logic-sequence-rule",
          "math-fractions-equiv",
          "read-fact-opinion-inference",
        ],
      },
      {
        chapter: 3,
        title: "The Signal Gate",
        intro: "The gatekeeper will only lift the iron grate if you crack the beacon sequence.",
        cliffhanger: "Beyond the gate stands the Clocktower Archive—its doors already cracked open.",
        eligible_node_ids: [
          "math-balance-scale",
          "math-charts-estimation",
          "rhetoric-slot-builder",
          "logic-if-then-traps",
        ],
      },
      {
        chapter: 4,
        title: "Debate of the Rumor Mill",
        intro: "Two rival scouts blame each other using shaky rumors and sneaky charts.",
        cliffhanger: "You spot the real culprit's signature inside the guild's own rulebook!",
        eligible_node_ids: [
          "rhetoric-fallacy-spotter",
          "math-chart-detective",
          "rhetoric-weasel-xray",
          "logic-knights-knaves",
        ],
      },
      {
        chapter: 5,
        title: "Rooftop Showdown",
        intro: "Corner the lantern thief on the highest spire and prove the truth to the council.",
        cliffhanger: "The Star-Lantern shines again—your guild badge earns its new crest!",
        eligible_node_ids: [
          "rhetoric-open-argument",
          "math-remainder-division",
          "math-fraction-ops",
          "eng-constraint-forge",
        ],
      },
    ],
  },
  {
    id: "orbital-relay-drift",
    theme: "space_mechs",
    title: "Orbital Relay Drift",
    tagline: "Reboot the stranded frontier relay before the solar storm arrives.",
    chapters: [
      {
        chapter: 1,
        title: "Power Drops on Deck A",
        intro: "Backup beacons flicker across the hangar as Relay Seven goes dark.",
        cliffhanger: "A hull sensor pings from the outer cargo tube—something is still running.",
        eligible_node_ids: [
          "math-add-sub-bar",
          "math-number-line-jumps",
          "eng-robot-logic",
          "read-evidence-tap",
        ],
      },
      {
        chapter: 2,
        title: "Cargo Bot Detour",
        intro: "Your repair bot has to navigate jammed doors to deliver spare energy cells.",
        cliffhanger: "The cell tray locks onto a mystery counterweight inside the airlock.",
        eligible_node_ids: [
          "math-fractions-equiv",
          "math-balance-scale",
          "eng-robot-debug",
          "logic-grid-2x2",
        ],
      },
      {
        chapter: 3,
        title: "Telemetry Glitch",
        intro: "Mission control's feed shows contradictory readings from two solar wings.",
        cliffhanger: "One wing's cooling pipe is choking the entire reactor pipeline!",
        eligible_node_ids: [
          "math-charts-estimation",
          "science-fair-test",
          "ai-hallucination-hunter",
          "logic-venn-sets",
        ],
      },
      {
        chapter: 4,
        title: "Reactor Bottleneck",
        intro: "You have one upgrade kit to clear the slowest stage before the storm hits.",
        cliffhanger: "Power jumps to 92%—just enough to run the final launch sequence.",
        eligible_node_ids: [
          "eng-bottleneck-systems",
          "eng-coding-loops-sensors",
          "math-mult-area",
          "math-fermi-estimation",
        ],
      },
      {
        chapter: 5,
        title: "Relay Ignition",
        intro: "Coordinate parallel crew tasks and lock in the strongest mech loadout.",
        cliffhanger: "Relay Seven bursts back online—fleet comms echo across the sector!",
        eligible_node_ids: [
          "dm-critical-path",
          "eng-constraint-forge",
          "eng-design-tradeoff",
          "dm-expected-value",
        ],
      },
    ],
  },
  {
    id: "mist-ridge-rescue",
    theme: "animal_rescue",
    title: "Mist Ridge Rescue",
    tagline: "Guide the lost snow-fox cub back to the sanctuary valley.",
    chapters: [
      {
        chapter: 1,
        title: "Pawprints in the Frost",
        intro: "A ranger spots tiny prints near the creek bed just before fog rolls in.",
        cliffhanger: "The trail splits beside an old supply crate at Pine Fork.",
        eligible_node_ids: [
          "math-add-sub-bar",
          "logic-grid-2x2",
          "read-evidence-tap",
          "math-money-time",
        ],
      },
      {
        chapter: 2,
        title: "Packing the Med Kit",
        intro: "Split blankets, warm broth, and trail markers evenly across the rescue packs.",
        cliffhanger: "A radio chirp crackles from the ridge camera—movement near the cedar grove!",
        eligible_node_ids: [
          "math-number-line-jumps",
          "math-remainder-division",
          "math-fractions-equiv",
          "science-fair-test",
        ],
      },
      {
        chapter: 3,
        title: "Reading the Ridge Clues",
        intro: "Sort real field observations from wild guesses on the sanctuary clipboard.",
        cliffhanger: "The cub isn't alone—an injured owl is perched under the watchtower eaves.",
        eligible_node_ids: [
          "read-fact-opinion-inference",
          "math-charts-estimation",
          "logic-venn-sets",
          "science-cause-hypothesis",
        ],
      },
      {
        chapter: 4,
        title: "Storm Path Choice",
        intro: "Compare food supply trade-offs and spot the misleading weather chart.",
        cliffhanger: "A clear window opens along the east trail—thirty minutes to reach the cabin.",
        eligible_node_ids: [
          "math-chart-detective",
          "rw-unit-price-traps",
          "logic-sequence-rule",
          "rhetoric-slot-builder",
        ],
      },
      {
        chapter: 5,
        title: "Sanctuary Reunion",
        intro: "Present your rescue plan to the lead ranger and bring both animals home safe.",
        cliffhanger: "The snow-fox cub curls up beside its family under the sanctuary lanterns!",
        eligible_node_ids: [
          "rhetoric-open-argument",
          "math-probability",
          "eng-design-tradeoff",
          "rhetoric-counterargument",
        ],
      },
    ],
  },
  {
    id: "comets-playoff-run",
    theme: "sports",
    title: "Comets Playoff Run",
    tagline: "Lead the underdog Comets through five clutch games to the trophy.",
    chapters: [
      {
        chapter: 1,
        title: "Opening Scrimmage",
        intro: "Tryouts are over and the scoreboard needs fast, accurate play calling.",
        cliffhanger: "Coach hands you the clipboard for Friday's away match!",
        eligible_node_ids: [
          "math-add-sub-bar",
          "math-number-line-jumps",
          "math-money-time",
          "logic-grid-2x2",
        ],
      },
      {
        chapter: 2,
        title: "Splitting the Drills",
        intro: "Divide practice minutes and water bottles fairly across every squad.",
        cliffhanger: "The rival captain posts a sneaky hype chart claiming they can't lose.",
        eligible_node_ids: [
          "math-remainder-division",
          "math-mult-area",
          "math-fractions-equiv",
          "read-evidence-tap",
        ],
      },
      {
        chapter: 3,
        title: "Film Room Breakdown",
        intro: "Check the real game stats and catch the trick arguments on the sports blog.",
        cliffhanger: "You uncover a wide-open lane nobody on the other team guards!",
        eligible_node_ids: [
          "math-charts-estimation",
          "math-chart-detective",
          "rhetoric-fallacy-spotter",
          "logic-sequence-rule",
        ],
      },
      {
        chapter: 4,
        title: "Semifinal Strategy",
        intro: "Weigh risk and reward on the final play without falling for sunk-cost panic.",
        cliffhanger: "Buzzer-beater victory—the Comets punch their ticket to the championship!",
        eligible_node_ids: [
          "math-probability",
          "dm-expected-value",
          "rhetoric-slot-builder",
          "rw-compound-opportunity",
        ],
      },
      {
        chapter: 5,
        title: "Championship Final",
        intro: "Build the winning argument in the huddle and execute the final sequence.",
        cliffhanger: "Confetti drops over center court—the Comets lift the cup!",
        eligible_node_ids: [
          "rhetoric-open-argument",
          "dm-critical-path",
          "rhetoric-counterargument",
          "eng-constraint-forge",
        ],
      },
    ],
  },
];

export function getCampaignForTheme(theme: ThemeId): CampaignDefinition {
  return (
    CAMPAIGNS.find((campaign) => campaign.theme === theme) ?? CAMPAIGNS[0]
  );
}

export function getCampaignById(id: string): CampaignDefinition | null {
  return CAMPAIGNS.find((campaign) => campaign.id === id) ?? null;
}

export function doesNodeMatchChapter(
  campaign: CampaignDefinition,
  chapterNum: number,
  nodeId: string,
): boolean {
  const chapter = campaign.chapters.find((ch) => ch.chapter === chapterNum);
  if (!chapter) return false;
  return chapter.eligible_node_ids.includes(nodeId);
}
