import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CHILD_UNLOCKED_COOKIE,
  computePinBackoffSeconds,
  getChildUnlockedCookieOptions,
  hashDeviceToken,
  requirePairedChild,
  verifyPinHash,
} from "@/admin/auth";
import { getPool } from "@/lib/db";

const UnlockSchema = z.object({
  pin: z.string().regex(/^\d{4}$/),
});

export async function POST(req: NextRequest) {
  try {
    const { childId, deviceId } = await requirePairedChild();
    const body = await req.json();
    const parsed = UnlockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "PIN must be 4 digits" }, { status: 400 });
    }

    const pool = getPool();
    const res = await pool.query<{
      pin_hash: string | null;
      failed_pin_attempts: number;
      locked_until: string | null;
    }>(
      `SELECT pin_hash, failed_pin_attempts, locked_until
       FROM users WHERE id = $1 LIMIT 1`,
      [childId],
    );

    const row = res.rows[0];
    if (!row || !row.pin_hash) {
      return NextResponse.json({ error: "Child PIN not configured" }, { status: 401 });
    }

    if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
      return NextResponse.json(
        { error: "Too many attempts. Try again later.", locked_until: row.locked_until },
        { status: 429 },
      );
    }

    if (!verifyPinHash(parsed.data.pin, row.pin_hash)) {
      const nextAttempts = row.failed_pin_attempts + 1;
      const backoffSec = computePinBackoffSeconds(nextAttempts);
      const lockedUntil =
        backoffSec > 0 ? new Date(Date.now() + backoffSec * 1000).toISOString() : null;

      await pool.query(
        `UPDATE users
         SET failed_pin_attempts = $2, locked_until = $3
         WHERE id = $1`,
        [childId, nextAttempts, lockedUntil],
      );

      return NextResponse.json(
        { error: "Incorrect PIN", retry_after_seconds: backoffSec },
        { status: backoffSec > 0 ? 429 : 401 },
      );
    }

    await pool.query(
      `UPDATE users SET failed_pin_attempts = 0, locked_until = NULL WHERE id = $1`,
      [childId],
    );

    const response = NextResponse.json({ unlocked: true });
    response.cookies.set(
      CHILD_UNLOCKED_COOKIE,
      hashDeviceToken(deviceId),
      getChildUnlockedCookieOptions(),
    );
    return response;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
