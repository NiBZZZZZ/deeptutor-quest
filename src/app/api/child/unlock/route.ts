import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CHILD_ACTIVE_COOKIE,
  CHILD_UNLOCKED_COOKIE,
  computePinBackoffSeconds,
  getChildActiveCookieOptions,
  getChildUnlockedCookieOptions,
  hashDeviceToken,
  requirePairedDevice,
  verifyPinHash,
} from "@/admin/auth";
import { getPool } from "@/lib/db";
import { getChildProfile } from "@/lib/progress-db";

const UnlockSchema = z.object({
  pin: z.string().regex(/^\d{4}$/),
  child_id: z.string().uuid().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { childId: defaultChildId, deviceId } = await requirePairedDevice();
    const body = await req.json();
    const parsed = UnlockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "PIN must be 4 digits" }, { status: 400 });
    }

    const pool = getPool();
    let targetChildId = defaultChildId;
    if (parsed.data.child_id) {
      const check = await pool.query<{ id: string }>(
        `SELECT id FROM users WHERE id = $1 AND role = 'child' LIMIT 1`,
        [parsed.data.child_id],
      );
      if (!check.rowCount || check.rowCount === 0) {
        return NextResponse.json({ error: "Child profile not found" }, { status: 404 });
      }
      targetChildId = parsed.data.child_id;
    }

    const res = await pool.query<{
      pin_hash: string | null;
      failed_pin_attempts: number;
      locked_until: string | null;
    }>(
      `SELECT pin_hash, failed_pin_attempts, locked_until
       FROM users WHERE id = $1 AND role = 'child' LIMIT 1`,
      [targetChildId],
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
        [targetChildId, nextAttempts, lockedUntil],
      );

      return NextResponse.json(
        { error: "Incorrect PIN", retry_after_seconds: backoffSec },
        { status: backoffSec > 0 ? 429 : 401 },
      );
    }

    await pool.query(
      `UPDATE users SET failed_pin_attempts = 0, locked_until = NULL WHERE id = $1`,
      [targetChildId],
    );

    const activeChild = await getChildProfile(pool, targetChildId);
    const response = NextResponse.json({ unlocked: true, active_child: activeChild });
    response.cookies.set(
      CHILD_ACTIVE_COOKIE,
      targetChildId,
      getChildActiveCookieOptions(),
    );
    response.cookies.set(
      CHILD_UNLOCKED_COOKIE,
      hashDeviceToken(`${deviceId}:${targetChildId}`),
      getChildUnlockedCookieOptions(),
    );
    return response;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
