import type { Pool } from "pg";
import { getCurrentMonthUtc, getPool, reconcileSpend, reserveSpend } from "@/lib/db";
import type { SpendBucket } from "@/lib/types";

export const MAX_AUDIO_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_AUDIO_SECONDS = 45;
export const MAX_TURNS_PER_MINUTE = 6;
export const MAX_STT_UPLOADS_PER_MINUTE = 6;

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
}

export async function checkSlidingWindowRateLimit(params: {
  childId: string;
  endpoint: "turn" | "stt";
  pool?: Pool;
  limit?: number;
}): Promise<RateLimitResult> {
  const pool = params.pool ?? getPool();
  const limit =
    params.limit ??
    (params.endpoint === "stt" ? MAX_STT_UPLOADS_PER_MINUTE : MAX_TURNS_PER_MINUTE);

  if (params.endpoint === "turn") {
    const res = await pool.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt
       FROM transcript_turns t
       JOIN sessions s ON s.id = t.session_id
       WHERE s.child_id = $1
         AND t.role = 'child'
         AND t.created_at >= now() - interval '60 seconds'`,
      [params.childId],
    );
    const count = Number(res.rows[0]?.cnt ?? 0);
    return { allowed: count < limit, count, limit };
  }

  const res = await pool.query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt
     FROM usage_ledger u
     LEFT JOIN sessions s ON s.id = u.session_id
     WHERE (s.child_id = $1 OR u.session_id IS NULL)
       AND u.bucket = 'stt'
       AND u.vendor = 'deepgram'
       AND u.model_or_stt = 'nova-3'
       AND u.created_at >= now() - interval '60 seconds'`,
    [params.childId],
  );
  const count = Number(res.rows[0]?.cnt ?? 0);
  return { allowed: count < limit, count, limit };
}

export async function checkDailyTimeCap(params: {
  childId: string;
  dateLocal: string;
  pool?: Pool;
}): Promise<{
  allowed: boolean;
  unlimited: boolean;
  maxMinutes: number;
  usedSeconds: number;
}> {
  const pool = params.pool ?? getPool();
  const defaultMax = Number(process.env.DAILY_MAX_MINUTES ?? 25);

  const [userRes] = await Promise.all([
    pool.query<{ unlimited_time: boolean }>(
      `SELECT unlimited_time FROM users WHERE id = $1 LIMIT 1`,
      [params.childId],
    ),
    pool.query(
      `INSERT INTO daily_caps (child_id, date_local, max_minutes)
       VALUES ($1, $2, $3)
       ON CONFLICT (child_id, date_local) DO NOTHING`,
      [params.childId, params.dateLocal, Number.isFinite(defaultMax) ? defaultMax : 25],
    ),
  ]);

  const unlimited = Boolean(userRes.rows[0]?.unlimited_time);

  const res = await pool.query<{ max_minutes: number; used_seconds: number }>(
    `SELECT max_minutes, used_seconds
     FROM daily_caps
     WHERE child_id = $1 AND date_local = $2`,
    [params.childId, params.dateLocal],
  );

  const row = res.rows[0] ?? { max_minutes: 25, used_seconds: 0 };
  return {
    allowed: unlimited || row.used_seconds < row.max_minutes * 60,
    unlimited,
    maxMinutes: unlimited ? 9999 : row.max_minutes,
    usedSeconds: row.used_seconds,
  };
}

export async function reserveBucketBudget(bucket: SpendBucket, estCents: number) {
  return reserveSpend(getCurrentMonthUtc(), bucket, estCents);
}

export async function commitBucketBudget(params: {
  bucket: SpendBucket;
  reservedCents: number;
  actualCents: number;
  vendor: string;
  modelOrStt: string;
  inputUnits: number;
  outputUnits: number;
  sessionId?: string | null;
  turnId?: string | null;
}) {
  const monthUtc = getCurrentMonthUtc();
  return reconcileSpend(
    monthUtc,
    params.bucket,
    params.reservedCents,
    params.actualCents,
    {
      monthUtc,
      sessionId: params.sessionId ?? null,
      turnId: params.turnId ?? null,
      bucket: params.bucket,
      vendor: params.vendor,
      modelOrStt: params.modelOrStt,
      inputUnits: params.inputUnits,
      outputUnits: params.outputUnits,
      costUsdCents: params.actualCents,
    },
  );
}
