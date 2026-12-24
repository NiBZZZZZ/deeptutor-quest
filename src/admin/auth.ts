import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getPool } from "@/lib/db";
import { getOrCreateChildUser } from "@/lib/progress-db";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const PAIRED_DEVICE_COOKIE = "dt_paired_device";
export const CHILD_UNLOCKED_COOKIE = "dt_child_unlocked";
export const CHILD_ACTIVE_COOKIE = "dt_active_child";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BACKOFF_SECONDS = 900;
const FREE_ATTEMPTS = 5;

export function assertDevBypassSafe(): boolean {
  const enabled = process.env.DEV_BYPASS_AUTH === "true";
  if (enabled && process.env.NODE_ENV === "production") {
    throw new Error("DEV_BYPASS_AUTH cannot be enabled in production");
  }
  return enabled;
}

export function hashPin(pin: string, saltHex?: string): string {
  const salt = saltHex ?? crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPinHash(pin: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const candidate = crypto.scryptSync(pin, salt, 64);
  const expected = Buffer.from(keyHex, "hex");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function hashDeviceToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function computePinBackoffSeconds(failedAttempts: number): number {
  if (failedAttempts <= FREE_ATTEMPTS) return 0;
  const exponent = failedAttempts - FREE_ATTEMPTS;
  return Math.min(MAX_BACKOFF_SECONDS, 30 * Math.pow(2, exponent - 1));
}

export function getPairedCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  };
}

export function getChildUnlockedCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 12,
  };
}

export function getChildActiveCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  };
}

export async function ensureFamilyBootstrap(
  authSubject: string,
): Promise<{ parentId: string; childId: string }> {
  const pool = getPool();
  const existing = await pool.query<{ id: string; auth_subject: string | null }>(
    `SELECT id, auth_subject FROM users WHERE role = 'parent' ORDER BY created_at ASC LIMIT 1`,
  );

  let parentId: string;
  if (existing.rowCount && existing.rowCount > 0) {
    if (existing.rows[0].auth_subject !== authSubject) {
      throw new Error("FORBIDDEN");
    }
    parentId = existing.rows[0].id;
  } else {
    const created = await pool.query<{ id: string }>(
      `INSERT INTO users (role, auth_subject) VALUES ('parent', $1) RETURNING id`,
      [authSubject],
    );
    parentId = created.rows[0].id;
  }

  const child = await getOrCreateChildUser(pool);
  return { parentId, childId: child.id };
}

export async function requireParent(): Promise<{ userId: string; authSubject: string }> {
  if (assertDevBypassSafe()) {
    return {
      userId: "00000000-0000-0000-0000-000000000001",
      authSubject: "dev-parent",
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("UNAUTHORIZED");
  }

  const { parentId } = await ensureFamilyBootstrap(user.id);
  return { userId: parentId, authSubject: user.id };
}

export async function requirePairedDevice(): Promise<{ childId: string; deviceId: string }> {
  if (assertDevBypassSafe()) {
    return {
      childId: "00000000-0000-0000-0000-000000000002",
      deviceId: "dev-device",
    };
  }

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(PAIRED_DEVICE_COOKIE)?.value;
  if (!rawToken) {
    throw new Error("UNAUTHORIZED");
  }

  const tokenHash = hashDeviceToken(rawToken);
  const pool = getPool();
  const res = await pool.query<{ id: string; user_id: string }>(
    `SELECT id, user_id
     FROM paired_devices
     WHERE token_hash = $1 AND revoked_at IS NULL
     LIMIT 1`,
    [tokenHash],
  );

  if (!res.rowCount || res.rowCount === 0) {
    throw new Error("UNAUTHORIZED");
  }

  const deviceId = res.rows[0].id;
  const activeChildId = cookieStore.get(CHILD_ACTIVE_COOKIE)?.value;
  let resolvedChildId = res.rows[0].user_id;
  if (activeChildId && UUID_RE.test(activeChildId)) {
    const childCheck = await pool.query<{ id: string }>(
      `SELECT id FROM users WHERE id = $1 AND role = 'child' LIMIT 1`,
      [activeChildId],
    );
    if (childCheck.rowCount && childCheck.rowCount > 0) {
      resolvedChildId = activeChildId;
    }
  }

  return { childId: resolvedChildId, deviceId };
}

export async function requirePairedChild(): Promise<{ childId: string; deviceId: string }> {
  if (assertDevBypassSafe()) {
    return {
      childId: "00000000-0000-0000-0000-000000000002",
      deviceId: "dev-device",
    };
  }

  const { childId, deviceId } = await requirePairedDevice();
  const cookieStore = await cookies();
  const unlockedToken = cookieStore.get(CHILD_UNLOCKED_COOKIE)?.value;
  const validUnlock = Boolean(
    unlockedToken &&
      (unlockedToken === hashDeviceToken(`${deviceId}:${childId}`) ||
        unlockedToken === hashDeviceToken(deviceId)),
  );
  if (!validUnlock) {
    throw new Error("UNAUTHORIZED");
  }

  return { childId, deviceId };
}
