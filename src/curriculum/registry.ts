import { createRng, randInt } from "@/curriculum/generators/prng";
import {
  gradeBandRange,
  type GradeBand,
  type SkillNode,
  type TrackBCard,
} from "@/lib/types";
import type { CurriculumPack, PlacementItem, TrackAGeneratorFn } from "./pack-types";
import { ALL_PACKS } from "./packs";

export function getEnabledPacks(): CurriculumPack[] {
  return ALL_PACKS;
}

export function getAllSkillNodes(): SkillNode[] {
  return ALL_PACKS.flatMap((pack) => pack.nodes);
}

export function getSkillNodesForBand(
  band: GradeBand,
  includeReach = false,
): SkillNode[] {
  const [minG, maxG] = gradeBandRange(band);
  const effectiveMin = includeReach ? Math.max(1, minG - 1) : minG;
  const effectiveMax = includeReach ? Math.min(12, maxG + 1) : maxG;
  return getAllSkillNodes().filter((node) => {
    const nMin = node.grade_min ?? 3;
    const nMax = node.grade_max ?? 5;
    return nMax >= effectiveMin && nMin <= effectiveMax;
  });
}

export function getSkillNodeById(id: string): SkillNode | undefined {
  return getAllSkillNodes().find((n) => n.id === id);
}

export function getAllTrackAGenerators(): Record<string, TrackAGeneratorFn> {
  const out: Record<string, TrackAGeneratorFn> = {};
  for (const pack of ALL_PACKS) {
    if (pack.generators) {
      Object.assign(out, pack.generators);
    }
  }
  return out;
}

export function getTrackAGenerator(nodeId: string): TrackAGeneratorFn | undefined {
  for (const pack of ALL_PACKS) {
    const gen = pack.generators?.[nodeId];
    if (gen) return gen;
  }
  return undefined;
}

export function getAllTrackBCards(): TrackBCard[] {
  return ALL_PACKS.flatMap((pack) => pack.trackBCards ?? []);
}

export function getTrackBCardFromRegistry(
  nodeId: string,
  seed: string,
  prevSeed?: string,
): TrackBCard | undefined {
  const allCards = getAllTrackBCards();
  const exact = allCards.find(
    (card) => card.node_id === nodeId && card.card_seed === seed,
  );
  if (exact) return exact;

  const matching = allCards.filter((card) => card.node_id === nodeId);
  if (matching.length === 0) return allCards[0];

  const pool =
    prevSeed && matching.length > 1
      ? matching.filter((card) => card.card_seed !== prevSeed)
      : matching;
  const rng = createRng(seed);
  return pool[randInt(rng, 0, pool.length - 1)];
}

export function getBandPlacementAnchors(band: GradeBand): PlacementItem[] {
  const items: PlacementItem[] = [];
  for (const pack of ALL_PACKS) {
    if (pack.placementItems) {
      for (const item of pack.placementItems) {
        if (item.grade_band === band) items.push(item);
      }
    }
  }
  return items;
}
