import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  assertDevBypassSafe,
  CHILD_ACTIVE_COOKIE,
  CHILD_UNLOCKED_COOKIE,
  hashDeviceToken,
  PAIRED_DEVICE_COOKIE,
} from "@/admin/auth";
import { getPool } from "@/lib/db";
import { listChildProfiles } from "@/lib/progress-db";
import type { ChildProfile } from "@/lib/types";

const DEV_CHILD: ChildProfile = {
  id: "00000000-0000-0000-0000-000000000002",
  display_name: "Explorer",
  avatar: "🦊",
  theme: "anime_guild",
  xp: 0,
  placement_completed: true,
};

export async function GET() {
  if (assertDevBypassSafe()) {
    return NextResponse.json({
      paired: true,
      unlocked: true,
      dev_bypass: true,
      children: [DEV_CHILD],
      active_child: DEV_CHILD,
    });
  }

  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(PAIRED_DEVICE_COOKIE)?.value;
    if (!rawToken) {
      return NextResponse.json({
        paired: false,
        unlocked: false,
        children: [],
        active_child: null,
      });
    }

    const tokenHash = hashDeviceToken(rawToken);
    const pool = getPool();
    const res = await pool.query<{ id: string }>(
      `SELECT id
       FROM paired_devices
       WHERE token_hash = $1 AND revoked_at IS NULL
       LIMIT 1`,
      [tokenHash],
    );

    if (!res.rowCount || res.rowCount === 0) {
      return NextResponse.json({
        paired: false,
        unlocked: false,
        children: [],
        active_child: null,
      });
    }

    const deviceId = res.rows[0].id;
    const children = await listChildProfiles(pool);
    const activeCookieId = cookieStore.get(CHILD_ACTIVE_COOKIE)?.value;
    const activeChild =
      (activeCookieId ? children.find((c) => c.id === activeCookieId) : undefined) ??
      children[0] ??
      null;
    const activeChildId = activeChild?.id;

    const unlockedToken = cookieStore.get(CHILD_UNLOCKED_COOKIE)?.value;
    const unlocked = Boolean(
      unlockedToken &&
        ((activeChildId && unlockedToken === hashDeviceToken(`${deviceId}:${activeChildId}`)) ||
          unlockedToken === hashDeviceToken(deviceId)),
    );

    return NextResponse.json({
      paired: true,
      unlocked,
      children,
      active_child: unlocked ? activeChild : null,
    });
  } catch {
    return NextResponse.json({
      paired: false,
      unlocked: false,
      children: [],
      active_child: null,
    });
  }
}
