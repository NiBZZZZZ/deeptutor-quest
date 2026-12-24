import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePairedChild } from "@/admin/auth";
import { checkDailyTimeCap } from "@/admin/caps";
import { getPool } from "@/lib/db";
import { getDevStore, isDevMemoryMode } from "@/lib/dev-store";
import { computeArcPhase } from "@/session/state-machine";

const HeartbeatSchema = z.object({
  session_id: z.string().min(1),
  delta_seconds: z.number().int().min(1).max(60),
});

function getLocalDateString(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function POST(req: NextRequest) {
  try {
    const { childId } = await requirePairedChild();
    const body = await req.json();
    const parsed = HeartbeatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid heartbeat payload" }, { status: 400 });
    }

    const { session_id, delta_seconds } = parsed.data;

    if (isDevMemoryMode()) {
      const store = getDevStore();
      const maxMinutes = Number(process.env.DAILY_MAX_MINUTES ?? 25);
      store.activeSeconds += delta_seconds;
      const arcPhase = computeArcPhase(store.activeSeconds, maxMinutes);
      return NextResponse.json({
        active_seconds: store.activeSeconds,
        max_minutes: maxMinutes,
        arc_phase: arcPhase,
        wrapped: arcPhase === "wrapped",
      });
    }

    const tz = process.env.FAMILY_TIMEZONE ?? "America/New_York";
    const dateLocal = getLocalDateString(tz);
    const pool = getPool();

    const cap = await checkDailyTimeCap({ childId, dateLocal, pool });
    const updatedCap = await pool.query<{ used_seconds: number; max_minutes: number }>(
      `UPDATE daily_caps
       SET used_seconds = used_seconds + $3
       WHERE child_id = $1 AND date_local = $2
       RETURNING used_seconds, max_minutes`,
      [childId, dateLocal, delta_seconds],
    );

    const usedSeconds = updatedCap.rows[0]?.used_seconds ?? cap.usedSeconds + delta_seconds;
    const maxMinutes = cap.unlimited
      ? 9999
      : (updatedCap.rows[0]?.max_minutes ?? cap.maxMinutes);
    const arcPhase = cap.unlimited
      ? "frontier"
      : computeArcPhase(usedSeconds, maxMinutes);
    const wrapped = !cap.unlimited && arcPhase === "wrapped";

    await pool.query(
      `UPDATE sessions
       SET active_seconds = active_seconds + $2,
           arc_phase = $3,
           status = CASE WHEN $4 THEN 'completed' ELSE status END
       WHERE id = $1 AND child_id = $5`,
      [session_id, delta_seconds, arcPhase, wrapped, childId],
    );

    return NextResponse.json({
      active_seconds: usedSeconds,
      max_minutes: maxMinutes,
      arc_phase: arcPhase,
      wrapped,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
