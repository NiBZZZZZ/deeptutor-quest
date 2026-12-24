import type { Pool } from "pg";
import { getAllTrackBCards } from "@/curriculum/registry";
import { mergePublicAndGradingPayload } from "@/eval/card-validator";
import type { GradeBand, TrackBCard } from "@/lib/types";

export const GEN_SEED_REGEX =
  /^gen:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type ResolvedTrackBResult =
  | { status: "ok"; card: TrackBCard; isFreshAi: boolean }
  | { status: "not_found" }
  | { status: "expired" };

function isValidPublicPayload(payload: unknown): payload is Record<string, unknown> {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as Record<string, unknown>;
  return (
    Array.isArray(p.sentences) &&
    p.sentences.length > 0 &&
    typeof p.title === "string" &&
    p.title.trim().length > 0 &&
    typeof p.prompt === "string" &&
    p.prompt.trim().length > 0
  );
}

/**
 * Resolves an authoritative Track B card (including server-only grading keys)
 * from either Postgres generated_cards or the static registry.
 * NEVER falls back to static cards if a `gen:` seed is missing or expired.
 */
export async function resolveTrackBCard(
  pool: Pool | null,
  nodeId: string,
  cardSeed: string,
): Promise<ResolvedTrackBResult> {
  if (cardSeed.startsWith("gen:")) {
    if (!pool || !GEN_SEED_REGEX.test(cardSeed)) {
      return { status: "not_found" };
    }
    const res = await pool.query<{
      public_payload: Record<string, unknown>;
      grading_payload: Record<string, unknown>;
      expires_at: string | Date;
      quality_status: string;
    }>(
      `SELECT public_payload, grading_payload, expires_at, quality_status
       FROM generated_cards
       WHERE card_seed = $1 AND node_id = $2
       LIMIT 1`,
      [cardSeed, nodeId],
    );
    const row = res.rows[0];
    if (!row || row.quality_status !== "active") {
      return { status: "not_found" };
    }
    const expiresMs = new Date(row.expires_at).getTime();
    if (Number.isFinite(expiresMs) && expiresMs < Date.now()) {
      return { status: "expired" };
    }
    if (!isValidPublicPayload(row.public_payload)) {
      await pool
        .query(`UPDATE generated_cards SET quality_status = 'flagged' WHERE card_seed = $1`, [
          cardSeed,
        ])
        .catch(() => {});
      return { status: "not_found" };
    }
    const card = mergePublicAndGradingPayload(row.public_payload, row.grading_payload);
    return { status: "ok", card, isFreshAi: true };
  }

  const staticCard = getAllTrackBCards().find(
    (c) => c.node_id === nodeId && c.card_seed === cardSeed,
  );
  if (!staticCard) {
    return { status: "not_found" };
  }
  return { status: "ok", card: staticCard, isFreshAi: false };
}

/**
 * Loads ONLY public_payload (never grading_payload!) for active generated cards
 * matching (nodeId, gradeBand) so next-card physically cannot leak answers.
 */
export async function loadPublicGeneratedTrackBCards(
  pool: Pool,
  nodeId: string,
  gradeBand: GradeBand,
): Promise<TrackBCard[]> {
  const res = await pool.query<{
    card_seed: string;
    public_payload: Record<string, unknown>;
  }>(
    `SELECT card_seed, public_payload
     FROM generated_cards
     WHERE node_id = $1
       AND grade_band = $2
       AND quality_status = 'active'
       AND expires_at > now()
     ORDER BY times_served ASC, created_at DESC
     LIMIT 30`,
    [nodeId, gradeBand],
  );
  const validCards: TrackBCard[] = [];
  const badSeeds: string[] = [];
  for (const row of res.rows) {
    if (!isValidPublicPayload(row.public_payload)) {
      badSeeds.push(row.card_seed);
      continue;
    }
    validCards.push({
      ...(row.public_payload as unknown as TrackBCard),
      card_seed: row.card_seed,
      node_id: nodeId,
    });
  }
  if (badSeeds.length > 0) {
    await pool
      .query(
        `UPDATE generated_cards SET quality_status = 'flagged' WHERE card_seed = ANY($1::text[])`,
        [badSeeds],
      )
      .catch(() => {});
  }
  return validCards;
}
