import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { getAllTrackBCards } from "@/curriculum/registry";
import {
  splitPublicAndGradingPayload,
  validateGeneratedTrackBCard,
  verifyCardBlindly,
} from "@/eval/card-validator";
import { getCurrentMonthUtc, reconcileGenMicros, reserveGenMicros } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import { callGeminiCardBatch, getCoachModel } from "@/lib/gemini";
import type { GradeBand, SkillNode, TrackBCard } from "@/lib/types";

const MAX_GEN_PER_CHILD_5MIN = 3;
const MAX_GEN_PER_CHILD_DAY = 15;
const FLASH_LITE_IN_MICROS_PER_M = 100_000; // $0.10 / 1M input tokens
const FLASH_LITE_OUT_MICROS_PER_M = 400_000; // $0.40 / 1M output tokens

function estimateCostMicros(inputTokens: number, outputTokens: number): number {
  return Math.max(
    1,
    Math.ceil(
      (inputTokens * FLASH_LITE_IN_MICROS_PER_M +
        outputTokens * FLASH_LITE_OUT_MICROS_PER_M) /
        1_000_000,
    ),
  );
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

/**
 * Generates and persists a batch of validated, non-duplicate Track B cards in Postgres.
 * Enforces advisory lock coalescing, per-child rate limits, microdollar budget reservation,
 * Stage 1 deterministic validation, and Stage 2 blind self-consistency verification.
 */
export async function maybeReplenishTrackBCards(params: {
  pool: Pool;
  node: SkillNode;
  gradeBand: GradeBand;
  childId: string;
  count?: number;
  timeoutMs?: number;
}): Promise<{ inserted: TrackBCard[]; skippedReason?: string }> {
  const { pool, node, gradeBand, childId, count = 4, timeoutMs = 8_000 } = params;

  if (isDevMemoryMode() || !process.env.GEMINI_API_KEY?.trim()) {
    return { inserted: [], skippedReason: "disabled" };
  }

  let lockKey = "";
  let lockedUntil: string | Date | null = null;
  const monthUtc = getCurrentMonthUtc();
  let reservedMicros = 0;
  let totalInTokens = 0;
  let totalOutTokens = 0;
  let modelUsed = getCoachModel();

  try {
    // Per-child sliding window & daily caps
    const rateRes = await pool.query<{ recent_5m: string; recent_day: string }>(
      `SELECT
         COUNT(*) FILTER (WHERE created_at >= now() - interval '5 minutes')::text AS recent_5m,
         COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours')::text AS recent_day
       FROM generated_cards
       WHERE created_for_child_id = $1`,
      [childId],
    );
    const recent5m = Number(rateRes.rows[0]?.recent_5m ?? 0);
    const recentDay = Number(rateRes.rows[0]?.recent_day ?? 0);
    if (recent5m >= MAX_GEN_PER_CHILD_5MIN * 4) {
      return { inserted: [], skippedReason: "rate_limit_5m" };
    }
    if (recentDay >= MAX_GEN_PER_CHILD_DAY) {
      return { inserted: [], skippedReason: "rate_limit_day" };
    }

    // Advisory lock row in card_gen_locks (45s TTL)
    lockKey = `${node.id}:${gradeBand}`;
    const lockRes = await pool.query<{ lock_key: string; locked_until: string | Date }>(
      `INSERT INTO card_gen_locks (lock_key, locked_until)
       VALUES ($1, now() + interval '45 seconds')
       ON CONFLICT (lock_key) DO UPDATE
         SET locked_until = now() + interval '45 seconds'
         WHERE card_gen_locks.locked_until < now()
       RETURNING lock_key, locked_until`,
      [lockKey],
    );
    if (!lockRes.rowCount || lockRes.rowCount === 0) {
      return { inserted: [], skippedReason: "lock_held" };
    }
    lockedUntil = lockRes.rows[0].locked_until;

    const estMicros = count * 600; // ~0.06c/card worst-case reservation for Flash-Lite
    const reservation = await reserveGenMicros(monthUtc, estMicros, pool);
    if (!reservation.allowed) {
      return { inserted: [], skippedReason: "budget_cap" };
    }
    reservedMicros = reservation.reservedMicros;

    const staticExamples = getAllTrackBCards()
      .filter((c) => c.node_id === node.id)
      .slice(0, 2);
    const sampleCard = staticExamples[0];
    const cardMode = sampleCard?.card_mode;
    const rung = sampleCard?.rung ?? node.rung;
    const effectiveCardMode = cardMode ?? (rung === 1 ? "tap_sentence" : undefined);

    const existingRes = await pool.query<{
      title_hash: string;
      content_hash: string;
      title: string | null;
    }>(
      `SELECT title_hash, content_hash, public_payload->>'title' AS title
       FROM generated_cards
       WHERE node_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [node.id],
    );

    const existingHashes = new Set<string>();
    const existingTitles: string[] = staticExamples.map((c) => c.title);
    for (const r of existingRes.rows) {
      existingHashes.add(r.title_hash);
      existingHashes.add(r.content_hash);
      if (r.title) existingTitles.push(r.title);
    }

    const targetIndices = Array.from({ length: count }, (_, i) => i % 4).join(", ");
    const systemPrompt = [
      "You are an expert K-12 curriculum author creating brand-new, age-safe, unambiguous reading & critical thinking cards.",
      `Target grade band: ${gradeBand}.`,
      `Skill node: ${node.id} — ${node.title}.`,
      effectiveCardMode ? `Card mode: ${effectiveCardMode}.` : `Rung: ${rung}.`,
      "Output ONLY a JSON object with a single key `cards` containing an array of card objects matching the example schema.",
      "Every sentence in `sentences` must end with punctuation (., !, or ?) and be unique.",
      effectiveCardMode === "source_check"
        ? "For source_check: include `source_log` (3-4 short facts), `supported_by_log_index` (length = sentences.length, null ONLY at `correct_sentence_index`), and `correct_sentence_index` pointing to the single hallucinated sentence."
        : "",
      effectiveCardMode === "weasel_xray"
        ? "For weasel_xray: include exactly 4 `weasel_options` that each appear VERBATIM inside the passage, with `correct_weasel_index` pointing to the single vague/weasel hedge phrase."
        : "",
      effectiveCardMode === "stamp_sort"
        ? "For stamp_sort: include exactly 3 `statements` with one FACT, one INFERENCE, and one OPINION (all 3 labels distinct)."
        : "",
      `Spread correct answers across indices [${targetIndices}].`,
      "Do NOT reuse any topic or title listed under avoid_titles.",
    ]
      .filter(Boolean)
      .join("\n");

    const userPrompt = JSON.stringify({
      count,
      avoid_titles: existingTitles.slice(0, 12),
      examples: staticExamples.map((ex) => ({
        title: ex.title,
        sentences: ex.sentences,
        prompt: ex.prompt,
        ...(ex.source_log ? { source_log: ex.source_log } : {}),
        ...(ex.weasel_options ? { weasel_options: ex.weasel_options } : {}),
        ...(ex.correct_weasel_index !== undefined
          ? { correct_weasel_index: ex.correct_weasel_index }
          : {}),
        ...(ex.correct_sentence_index !== undefined
          ? { correct_sentence_index: ex.correct_sentence_index }
          : {}),
        ...(ex.why_clue ? { why_clue: ex.why_clue } : {}),
        ...(ex.rubric_digest ? { rubric_digest: ex.rubric_digest } : {}),
        ...(ex.statements ? { statements: ex.statements } : {}),
        ...(ex.steelman_choices ? { steelman_choices: ex.steelman_choices } : {}),
        ...(ex.correct_steelman_index !== undefined
          ? { correct_steelman_index: ex.correct_steelman_index }
          : {}),
        ...(ex.audience_a ? { audience_a: ex.audience_a } : {}),
        ...(ex.audience_b ? { audience_b: ex.audience_b } : {}),
        ...(ex.left_pole ? { left_pole: ex.left_pole } : {}),
        ...(ex.right_pole ? { right_pole: ex.right_pole } : {}),
        ...(ex.if_stretch ? { if_stretch: ex.if_stretch } : {}),
        vocab_hints: ex.vocab_hints,
      })),
    });

    const batchRes = await callGeminiCardBatch({
      systemPrompt,
      userPrompt,
      timeoutMs,
    });

    totalInTokens = batchRes.inputTokens;
    totalOutTokens = batchRes.outputTokens;
    modelUsed = batchRes.model || getCoachModel();
    const inserted: TrackBCard[] = [];

    let rawCards: unknown[] = [];
    try {
      const parsed = JSON.parse(stripJsonFences(batchRes.rawText)) as { cards?: unknown[] };
      rawCards = Array.isArray(parsed.cards) ? parsed.cards : [];
    } catch {
      rawCards = [];
    }

    const stage1Passed: Array<{
      cardSeed: string;
      card: TrackBCard;
      titleHash: string;
      contentHash: string;
      public_payload: Record<string, unknown>;
      grading_payload: Record<string, unknown>;
    }> = [];

    for (const candidate of rawCards.slice(0, count)) {
      const cardSeed = `gen:${randomUUID()}`;
      const validated = validateGeneratedTrackBCard(candidate, {
        nodeId: node.id,
        cardSeed,
        rung,
        cardMode: effectiveCardMode,
        gradeBand,
        existingHashes,
        existingTitles,
      });
      if (!validated.ok) continue;

      const { public_payload, grading_payload } = splitPublicAndGradingPayload(
        validated.value.card,
      );
      stage1Passed.push({
        cardSeed,
        card: validated.value.card,
        titleHash: validated.value.titleHash,
        contentHash: validated.value.contentHash,
        public_payload,
        grading_payload,
      });
      existingHashes.add(validated.value.titleHash);
      existingHashes.add(validated.value.contentHash);
      existingTitles.push(validated.value.card.title);
    }

    const needsBlindVerify =
      effectiveCardMode === "source_check" ||
      effectiveCardMode === "tap_sentence" ||
      effectiveCardMode === "weasel_xray" ||
      effectiveCardMode === "stamp_sort";

    const verifiedResults = needsBlindVerify
      ? await Promise.allSettled(
          stage1Passed.map((item) =>
            verifyCardBlindly({
              cardMode: effectiveCardMode,
              publicPayload: item.public_payload,
              gradingPayload: item.grading_payload,
            }),
          ),
        )
      : stage1Passed.map(() => ({
          status: "fulfilled" as const,
          value: { ok: true, inputTokens: 0, outputTokens: 0 },
        }));

    for (let i = 0; i < stage1Passed.length; i += 1) {
      const item = stage1Passed[i];
      const v = verifiedResults[i];
      if (v.status !== "fulfilled") continue;
      totalInTokens += v.value.inputTokens;
      totalOutTokens += v.value.outputTokens;
      if (!v.value.ok) continue;

      const ins = await pool.query<{ card_seed: string }>(
        `INSERT INTO generated_cards (
          card_seed, node_id, track, grade_band, card_mode, rung,
          title_hash, content_hash, public_payload, grading_payload,
          model_used, created_for_child_id
        ) VALUES ($1, $2, 'B', $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10, $11)
        ON CONFLICT (node_id, title_hash) DO NOTHING
        RETURNING card_seed`,
        [
          item.cardSeed,
          node.id,
          gradeBand,
          effectiveCardMode ?? "default",
          rung,
          item.titleHash,
          item.contentHash,
          JSON.stringify(item.public_payload),
          JSON.stringify(item.grading_payload),
          modelUsed,
          childId,
        ],
      );
      if (ins.rowCount && ins.rowCount > 0) {
        inserted.push(item.card);
      }
    }

    return { inserted };
  } catch (err) {
    console.warn("[ai-card-gen] replenishment skipped:", err);
    return { inserted: [], skippedReason: "error" };
  } finally {
    if (reservedMicros > 0) {
      const actualMicros = estimateCostMicros(totalInTokens, totalOutTokens);
      await reconcileGenMicros(
        monthUtc,
        reservedMicros,
        totalInTokens > 0 || totalOutTokens > 0 ? actualMicros : 0,
        {
          monthUtc,
          vendor: "gemini",
          modelOrStt: modelUsed,
          inputUnits: totalInTokens,
          outputUnits: totalOutTokens,
        },
        pool,
      ).catch(() => {});
    }
    if (lockKey && lockedUntil) {
      await pool
        .query(
          `DELETE FROM card_gen_locks WHERE lock_key = $1 AND locked_until = $2`,
          [lockKey, lockedUntil],
        )
        .catch(() => {});
    }
  }
}
