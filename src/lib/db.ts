import { Pool, type PoolClient } from "pg";
import type { SpendBucket } from "./types";

const globalForDb = globalThis as typeof globalThis & { __dtPgPool?: Pool };

export function normalizeDatabaseUrl(connectionString: string): string {
  try {
    const url = new URL(connectionString);
    if (
      url.hostname.endsWith(".pooler.supabase.com") &&
      (url.port === "5432" || url.port === "")
    ) {
      url.port = "6543";
      return url.toString();
    }
  } catch {
    // Fall back to the original connection string if URL parsing fails.
  }
  return connectionString;
}

export function getPool(): Pool {
  if (!globalForDb.__dtPgPool) {
    const rawConnectionString = process.env.DATABASE_URL;
    if (!rawConnectionString) {
      throw new Error("DATABASE_URL is not configured");
    }
    const connectionString = normalizeDatabaseUrl(rawConnectionString);
    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");
    globalForDb.__dtPgPool = new Pool({
      connectionString,
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      allowExitOnIdle: true,
      ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
    });
  }
  return globalForDb.__dtPgPool;
}

export function getCurrentMonthUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 7);
}

export interface SpendReservation {
  allowed: boolean;
  monthUtc: string;
  reservedCents: number;
  totalCents: number;
  capCents: number;
  alert80Needed: boolean;
}

export interface UsageLedgerInsert {
  monthUtc: string;
  sessionId?: string | null;
  turnId?: string | null;
  bucket: SpendBucket;
  vendor: string;
  modelOrStt: string;
  inputUnits: number;
  outputUnits: number;
  costUsdCents: number;
}

export interface SpendStore {
  reserveSpend(
    monthUtc: string,
    bucket: SpendBucket,
    estCents: number,
  ): Promise<SpendReservation>;
  reconcileSpend(
    monthUtc: string,
    bucket: SpendBucket,
    reservedCents: number,
    actualCents: number,
    ledger: UsageLedgerInsert,
  ): Promise<void>;
}

function bucketColumn(bucket: SpendBucket): "llm_cents" | "stt_cents" | "rubric_cents" {
  if (bucket === "llm") return "llm_cents";
  if (bucket === "stt") return "stt_cents";
  return "rubric_cents";
}

function bucketCapColumn(
  bucket: SpendBucket,
): "llm_cap_cents" | "stt_cap_cents" | "rubric_cap_cents" {
  if (bucket === "llm") return "llm_cap_cents";
  if (bucket === "stt") return "stt_cap_cents";
  return "rubric_cap_cents";
}

export async function ensureMonthRollup(
  client: Pool | PoolClient,
  monthUtc: string,
): Promise<void> {
  const defaultCap = Number(process.env.MONTHLY_CAP_CENTS ?? 4000);
  await client.query(
    `INSERT INTO monthly_spend_rollups (month_utc, cap_cents)
     VALUES ($1, $2)
     ON CONFLICT (month_utc) DO NOTHING`,
    [monthUtc, Number.isFinite(defaultCap) && defaultCap > 0 ? Math.floor(defaultCap) : 4000],
  );
}

export async function reserveSpend(
  monthUtc: string,
  bucket: SpendBucket,
  estCents: number,
  pool: Pool = getPool(),
): Promise<SpendReservation> {
  const safeEst = Math.max(0, Math.ceil(estCents));
  await ensureMonthRollup(pool, monthUtc);

  const result = await pool.query<{
    total_cents: number;
    cap_cents: number;
    alert_80_sent_at: string | null;
  }>(
    `UPDATE monthly_spend_rollups
     SET reserved_cents = reserved_cents + $2
     WHERE month_utc = $1
       AND (total_cents + reserved_cents + CEIL(reserved_micros / 10000.0) + $2) <= cap_cents
       AND (
         ($3 = 'llm'    AND llm_cents    + $2 <= llm_cap_cents    + GREATEST(0, cap_cents - llm_cap_cents - stt_cap_cents - rubric_cap_cents)) OR
         ($3 = 'stt'    AND stt_cents    + $2 <= stt_cap_cents    + GREATEST(0, cap_cents - llm_cap_cents - stt_cap_cents - rubric_cap_cents)) OR
         ($3 = 'rubric' AND rubric_cents + $2 <= rubric_cap_cents + GREATEST(0, cap_cents - llm_cap_cents - stt_cap_cents - rubric_cap_cents))
       )
     RETURNING total_cents, cap_cents, alert_80_sent_at`,
    [monthUtc, safeEst, bucket],
  );

  if (!result.rowCount || result.rowCount === 0) {
    const current = await pool.query<{
      total_cents: number;
      cap_cents: number;
      alert_80_sent_at: string | null;
    }>(
      `SELECT total_cents, cap_cents, alert_80_sent_at
       FROM monthly_spend_rollups WHERE month_utc = $1`,
      [monthUtc],
    );
    const row = current.rows[0] ?? {
      total_cents: 0,
      cap_cents: 4000,
      alert_80_sent_at: null,
    };
    return {
      allowed: false,
      monthUtc,
      reservedCents: 0,
      totalCents: row.total_cents,
      capCents: row.cap_cents,
      alert80Needed: row.total_cents >= Math.floor(row.cap_cents * 0.8) && !row.alert_80_sent_at,
    };
  }

  const row = result.rows[0];
  return {
    allowed: true,
    monthUtc,
    reservedCents: safeEst,
    totalCents: row.total_cents,
    capCents: row.cap_cents,
    alert80Needed:
      row.total_cents + safeEst >= Math.floor(row.cap_cents * 0.8) &&
      !row.alert_80_sent_at,
  };
}

export async function reconcileSpend(
  monthUtc: string,
  bucket: SpendBucket,
  reservedCents: number,
  actualCents: number,
  ledger: UsageLedgerInsert,
  pool: Pool = getPool(),
): Promise<void> {
  const safeReserved = Math.max(0, Math.floor(reservedCents));
  const safeActual = Math.max(0, Math.ceil(actualCents));
  const col = bucketColumn(bucket);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE monthly_spend_rollups
       SET reserved_cents = GREATEST(0, reserved_cents - $2),
           ${col} = ${col} + $3,
           total_cents = total_cents + $3,
           alert_80_sent_at = CASE
             WHEN alert_80_sent_at IS NULL AND (total_cents + $3) >= FLOOR(cap_cents * 0.8)
             THEN now()
             ELSE alert_80_sent_at
           END
       WHERE month_utc = $1`,
      [monthUtc, safeReserved, safeActual],
    );

    await client.query(
      `INSERT INTO usage_ledger (
        month_utc, session_id, turn_id, bucket, vendor, model_or_stt,
        input_units, output_units, cost_usd_cents
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        ledger.monthUtc,
        ledger.sessionId ?? null,
        ledger.turnId ?? null,
        ledger.bucket,
        ledger.vendor,
        ledger.modelOrStt,
        ledger.inputUnits,
        ledger.outputUnits,
        safeActual,
      ],
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function reserveGenMicros(
  monthUtc: string,
  estMicros: number,
  pool: Pool = getPool(),
): Promise<{
  allowed: boolean;
  monthUtc: string;
  reservedMicros: number;
  genMicros: number;
  genCapCents: number;
}> {
  const safeEst = Math.max(0, Math.ceil(estMicros));
  await ensureMonthRollup(pool, monthUtc);

  const result = await pool.query<{
    gen_micros: string;
    gen_cap_cents: number;
  }>(
    `UPDATE monthly_spend_rollups
     SET reserved_micros = reserved_micros + $2
     WHERE month_utc = $1
       AND (gen_micros + reserved_micros + $2) <= (gen_cap_cents::bigint * 10000)
       AND (total_cents + reserved_cents + CEIL((reserved_micros + $2) / 10000.0)) <= cap_cents
     RETURNING gen_micros::text AS gen_micros, gen_cap_cents`,
    [monthUtc, safeEst],
  );

  if (!result.rowCount || result.rowCount === 0) {
    const current = await pool.query<{
      gen_micros: string;
      gen_cap_cents: number;
    }>(
      `SELECT gen_micros::text AS gen_micros, gen_cap_cents
       FROM monthly_spend_rollups WHERE month_utc = $1`,
      [monthUtc],
    );
    const row = current.rows[0] ?? { gen_micros: "0", gen_cap_cents: 300 };
    return {
      allowed: false,
      monthUtc,
      reservedMicros: 0,
      genMicros: Number(row.gen_micros ?? 0),
      genCapCents: row.gen_cap_cents ?? 300,
    };
  }

  const row = result.rows[0];
  return {
    allowed: true,
    monthUtc,
    reservedMicros: safeEst,
    genMicros: Number(row.gen_micros ?? 0),
    genCapCents: row.gen_cap_cents ?? 300,
  };
}

export async function reconcileGenMicros(
  monthUtc: string,
  reservedMicros: number,
  actualMicros: number,
  ledger: Omit<UsageLedgerInsert, "bucket" | "costUsdCents">,
  pool: Pool = getPool(),
): Promise<void> {
  const safeReserved = Math.max(0, Math.floor(reservedMicros));
  const safeActual = Math.max(0, Math.ceil(actualMicros));
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE monthly_spend_rollups
       SET reserved_micros = GREATEST(0, reserved_micros - $2),
           total_cents = total_cents + (
             FLOOR((gen_micros + $3) / 10000.0)::int - FLOOR(gen_micros / 10000.0)::int
           ),
           gen_micros = gen_micros + $3,
           alert_80_sent_at = CASE
             WHEN alert_80_sent_at IS NULL AND (
               total_cents + (
                 FLOOR((gen_micros + $3) / 10000.0)::int - FLOOR(gen_micros / 10000.0)::int
               )
             ) >= FLOOR(cap_cents * 0.8)
             THEN now()
             ELSE alert_80_sent_at
           END
       WHERE month_utc = $1`,
      [monthUtc, safeReserved, safeActual],
    );

    const wholeCents = Math.floor(safeActual / 10000);
    await client.query(
      `INSERT INTO usage_ledger (
        month_utc, session_id, turn_id, bucket, vendor, model_or_stt,
        input_units, output_units, cost_usd_cents, cost_micros
      ) VALUES ($1, $2, $3, 'gen', $4, $5, $6, $7, $8, $9)`,
      [
        ledger.monthUtc,
        ledger.sessionId ?? null,
        ledger.turnId ?? null,
        ledger.vendor,
        ledger.modelOrStt,
        ledger.inputUnits,
        ledger.outputUnits,
        wholeCents,
        safeActual,
      ],
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export { bucketCapColumn, bucketColumn };
