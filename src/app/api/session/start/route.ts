import { NextResponse } from "next/server";
import { requirePairedChild } from "@/admin/auth";
import { checkDailyTimeCap } from "@/admin/caps";
import { getPool } from "@/lib/db";
import { getDefaultNodeProgress, getDevStore, isDevMemoryMode, serializeQuestMap } from "@/lib/dev-store";
import { getChildProfile, loadChildProgressMap } from "@/lib/progress-db";
import { getAllSkillNodes } from "@/curriculum/registry";
import type { GradeBand } from "@/lib/types";
import { pickNextRecommendedNode } from "@/session/conductor";
import { buildQuestMapView } from "@/session/quest-map";
import { computeArcPhase } from "@/session/state-machine";

function getLocalDateString(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function POST() {
  try {
    const { childId } = await requirePairedChild();
    const maxMinutes = Number(process.env.DAILY_MAX_MINUTES ?? 25);

    const NODES = getAllSkillNodes();

    if (isDevMemoryMode()) {
      const store = getDevStore();
      void getDefaultNodeProgress;
      const arcPhase = computeArcPhase(store.activeSeconds, maxMinutes);
      const rec = pickNextRecommendedNode({
        arcPhase,
        nodes: NODES,
        progressMap: store.progress,
      });
      return NextResponse.json({
        session_id: store.sessionId,
        arc_phase: arcPhase,
        active_seconds: store.activeSeconds,
        max_minutes: maxMinutes,
        turns_count: store.turns.length,
        quest_map: serializeQuestMap(store),
        recommended_node_id: rec.nodeId,
        recommended_mode: rec.mode,
        recommended_reason: rec.reason,
        is_diagnostic_probe: rec.isDiagnosticProbe,
        dev_memory_mode: true,
      });
    }

    const tz = process.env.FAMILY_TIMEZONE ?? "America/New_York";
    const dateLocal = getLocalDateString(tz);
    const pool = getPool();

    const cap = await checkDailyTimeCap({ childId, dateLocal, pool });
    if (!cap.allowed) {
      return NextResponse.json(
        {
          status: "wrapped",
          message: "Daily quest timer is complete. See you tomorrow!",
          used_seconds: cap.usedSeconds,
          max_minutes: cap.maxMinutes,
        },
        { status: 200 },
      );
    }

    const existing = await pool.query<{
      id: string;
      arc_phase: string;
      active_seconds: number;
    }>(
      `SELECT id, arc_phase, active_seconds
       FROM sessions
       WHERE child_id = $1 AND status = 'active'
       ORDER BY started_at DESC
       LIMIT 1`,
      [childId],
    );

    const [progressMap, childProfile] = await Promise.all([
      loadChildProgressMap(pool, childId),
      getChildProfile(pool, childId),
    ]);
    const learnerBand: GradeBand | undefined = childProfile?.grade_band;
    const questMap = buildQuestMapView(NODES, progressMap, new Date(), learnerBand);

    if (existing.rowCount && existing.rowCount > 0) {
      const row = existing.rows[0];
      const arcPhase = computeArcPhase(row.active_seconds, cap.maxMinutes);
      const rec = pickNextRecommendedNode({
        arcPhase,
        nodes: NODES,
        progressMap,
        learnerBand,
      });
      return NextResponse.json({
        session_id: row.id,
        arc_phase: arcPhase,
        active_seconds: row.active_seconds,
        max_minutes: cap.maxMinutes,
        quest_map: questMap,
        recommended_node_id: rec.nodeId,
        recommended_mode: rec.mode,
        recommended_reason: rec.reason,
        is_diagnostic_probe: rec.isDiagnosticProbe,
      });
    }

    const created = await pool.query<{ id: string }>(
      `INSERT INTO sessions (child_id, arc_phase, status)
       VALUES ($1, 'warmup', 'active')
       RETURNING id`,
      [childId],
    );

    const rec = pickNextRecommendedNode({
      arcPhase: "warmup",
      nodes: NODES,
      progressMap,
      learnerBand,
    });

    return NextResponse.json({
      session_id: created.rows[0].id,
      arc_phase: "warmup",
      active_seconds: 0,
      max_minutes: cap.maxMinutes,
      quest_map: questMap,
      recommended_node_id: rec.nodeId,
      recommended_mode: rec.mode,
      recommended_reason: rec.reason,
      is_diagnostic_probe: rec.isDiagnosticProbe,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
