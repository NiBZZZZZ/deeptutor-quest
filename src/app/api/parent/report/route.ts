import { NextRequest, NextResponse } from "next/server";
import { requireParent } from "@/admin/auth";
import { getPool } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import { getChildProgressReport, listChildProfiles } from "@/lib/progress-db";

export async function GET(req: NextRequest) {
  try {
    await requireParent();

    const childIdParam = req.nextUrl.searchParams.get("child_id");
    const daysParam = Number(req.nextUrl.searchParams.get("days") ?? "30");
    const days =
      Number.isFinite(daysParam) && daysParam > 0
        ? Math.min(365, Math.max(1, Math.round(daysParam)))
        : 30;

    if (isDevMemoryMode()) {
      const now = new Date();
      const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
      return NextResponse.json({
        generated_at: now.toISOString(),
        window_days: days,
        period_start: from.toISOString(),
        period_end: now.toISOString(),
        child: {
          id: childIdParam ?? "dev-child-1",
          display_name: "Explorer",
          avatar: "🚀",
          grade_band: "g3-5",
          ux_skin: "explorer",
          xp: 0,
        },
        totals: {
          sessions: 0,
          active_minutes: 0,
          turns: 0,
          accuracy_pct: null,
          unassisted_accuracy_pct: null,
          mastered_count: 0,
          total_nodes: 0,
        },
        domains: [],
        skills: [],
        recent_sessions: [],
        dev_memory_mode: true,
      });
    }

    const pool = getPool();
    let childId = childIdParam;
    if (!childId) {
      const children = await listChildProfiles(pool);
      if (children.length === 0) {
        return NextResponse.json(
          { error: "No student profiles found." },
          { status: 404 },
        );
      }
      childId = children[0].id;
    }

    const report = await getChildProgressReport(pool, childId, days);
    return NextResponse.json(report);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("[parent/report] error:", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
