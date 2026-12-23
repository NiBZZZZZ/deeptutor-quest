import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireParent } from "@/admin/auth";
import { checkDailyTimeCap } from "@/admin/caps";
import { ensureMonthRollup, getCurrentMonthUtc, getPool } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import { getChildProfile, getOrCreateChildUser } from "@/lib/progress-db";

const PatchCapsSchema = z.object({
  child_id: z.string().uuid().optional(),
  cap_cents: z.number().int().min(500).max(10000).optional(),
  llm_cap_cents: z.number().int().min(0).max(10000).optional(),
  stt_cap_cents: z.number().int().min(0).max(10000).optional(),
  rubric_cap_cents: z.number().int().min(0).max(10000).optional(),
  max_minutes: z.number().int().min(5).max(120).optional(),
});

function getLocalDateString(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function GET(req: NextRequest) {
  try {
    await requireParent();

    const rawChildId = req.nextUrl.searchParams.get("child_id");
    let targetChildId: string | undefined;
    if (rawChildId) {
      const parsedId = z.string().uuid().safeParse(rawChildId);
      if (!parsedId.success) {
        return NextResponse.json({ error: "Invalid child_id" }, { status: 400 });
      }
      targetChildId = parsedId.data;
    }

    if (isDevMemoryMode()) {
      return NextResponse.json({
        cap_cents: 4000,
        llm_cap_cents: 1500,
        stt_cap_cents: 1000,
        rubric_cap_cents: 500,
        max_minutes: Number(process.env.DAILY_MAX_MINUTES ?? 25),
        dev_memory_mode: true,
      });
    }

    const pool = getPool();
    const monthUtc = getCurrentMonthUtc();
    await ensureMonthRollup(pool, monthUtc);

    const tz = process.env.FAMILY_TIMEZONE ?? "America/New_York";
    const dateLocal = getLocalDateString(tz);
    const child = targetChildId
      ? await getChildProfile(pool, targetChildId)
      : await getOrCreateChildUser(pool);
    if (!child) {
      return NextResponse.json({ error: "Child profile not found" }, { status: 404 });
    }
    const [res, cap] = await Promise.all([
      pool.query(
        `SELECT * FROM monthly_spend_rollups WHERE month_utc = $1`,
        [monthUtc],
      ),
      checkDailyTimeCap({ childId: child.id, dateLocal, pool }),
    ]);

    return NextResponse.json({
      ...res.rows[0],
      child_id: child.id,
      max_minutes: cap.maxMinutes,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireParent();
    const body = await req.json();
    const parsed = PatchCapsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid caps payload" }, { status: 400 });
    }

    if (isDevMemoryMode()) {
      return NextResponse.json({
        cap_cents: parsed.data.cap_cents ?? 4000,
        llm_cap_cents: parsed.data.llm_cap_cents ?? 1500,
        stt_cap_cents: parsed.data.stt_cap_cents ?? 1000,
        rubric_cap_cents: parsed.data.rubric_cap_cents ?? 500,
        max_minutes: parsed.data.max_minutes ?? 25,
        dev_memory_mode: true,
      });
    }

    const pool = getPool();
    const child = parsed.data.child_id
      ? await getChildProfile(pool, parsed.data.child_id)
      : await getOrCreateChildUser(pool);
    if (!child) {
      return NextResponse.json({ error: "Child profile not found" }, { status: 404 });
    }

    const monthUtc = getCurrentMonthUtc();
    await ensureMonthRollup(pool, monthUtc);

    const res = await pool.query(
      `UPDATE monthly_spend_rollups
       SET cap_cents = COALESCE($2, cap_cents),
           llm_cap_cents = COALESCE($3, llm_cap_cents),
           stt_cap_cents = COALESCE($4, stt_cap_cents),
           rubric_cap_cents = COALESCE($5, rubric_cap_cents)
       WHERE month_utc = $1
       RETURNING *`,
      [
        monthUtc,
        parsed.data.cap_cents ?? null,
        parsed.data.llm_cap_cents ?? null,
        parsed.data.stt_cap_cents ?? null,
        parsed.data.rubric_cap_cents ?? null,
      ],
    );

    const tz = process.env.FAMILY_TIMEZONE ?? "America/New_York";
    const dateLocal = getLocalDateString(tz);
    let maxMinutes: number;

    if (parsed.data.max_minutes !== undefined) {
      const capUpsert = await pool.query<{ max_minutes: number }>(
        `INSERT INTO daily_caps (child_id, date_local, max_minutes)
         VALUES ($1, $2, $3)
         ON CONFLICT (child_id, date_local)
         DO UPDATE SET max_minutes = EXCLUDED.max_minutes
         RETURNING max_minutes`,
        [child.id, dateLocal, parsed.data.max_minutes],
      );
      maxMinutes = capUpsert.rows[0]?.max_minutes ?? parsed.data.max_minutes;
    } else {
      const cap = await checkDailyTimeCap({ childId: child.id, dateLocal, pool });
      maxMinutes = cap.maxMinutes;
    }

    return NextResponse.json({
      ...res.rows[0],
      child_id: child.id,
      max_minutes: maxMinutes,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
