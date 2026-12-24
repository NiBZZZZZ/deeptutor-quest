import { NextRequest, NextResponse } from "next/server";
import { requireParent } from "@/admin/auth";
import { getAllSkillNodes } from "@/curriculum/registry";
import { getPool } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import {
  getChildProfile,
  listChildProfiles,
  loadChildProgressMap,
} from "@/lib/progress-db";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest) {
  try {
    await requireParent();

    const childIdParam = req.nextUrl.searchParams.get("child_id");
    const daysParam = Number(req.nextUrl.searchParams.get("days") ?? "30");
    const days =
      Number.isFinite(daysParam) && daysParam > 0
        ? Math.min(365, Math.max(1, Math.round(daysParam)))
        : 30;
    const now = new Date();
    const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

    if (isDevMemoryMode()) {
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
          first_try_choice_accuracy_pct: null,
          thoughtful_pacing_pct: null,
          mastered_count: 0,
          total_nodes: getAllSkillNodes().length,
        },
        domains: [],
        skills: [],
        recent_sessions: [],
        dev_memory_mode: true,
      });
    }

    const pool = getPool();
    let childId = childIdParam;
    if (childId && !UUID_RE.test(childId)) {
      return NextResponse.json({ error: "Invalid child_id" }, { status: 400 });
    }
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

    const allNodes = getAllSkillNodes();
    const nodeMap = new Map(allNodes.map((n) => [n.id, n]));
    const [child, progressMap, sessionTotalsRes, sessionsRes, turnsRes] = await Promise.all([
      getChildProfile(pool, childId),
      loadChildProgressMap(pool, childId),
      pool.query<{
        total_sessions: string;
        total_active_seconds: string;
      }>(
        `SELECT COUNT(*)::text AS total_sessions,
                COALESCE(SUM(active_seconds), 0)::text AS total_active_seconds
         FROM sessions
         WHERE child_id = $1
           AND started_at >= $2::timestamptz`,
        [childId, from.toISOString()],
      ),
      pool.query<{
        id: string;
        started_at: string | Date;
        active_seconds: number;
        status: string;
        turns_count: string;
      }>(
        `SELECT s.id, s.started_at, s.active_seconds, s.status,
                COUNT(t.id)::text AS turns_count
         FROM sessions s
         LEFT JOIN transcript_turns t ON t.session_id = s.id
         WHERE s.child_id = $1
           AND s.started_at >= $2::timestamptz
         GROUP BY s.id
         ORDER BY s.started_at DESC
         LIMIT 30`,
        [childId, from.toISOString()],
      ),
      pool.query<{
        node_id: string;
        correct: boolean;
        unassisted: boolean;
        choice_card: boolean;
        timed: boolean;
        rushed: boolean;
        cnt: string;
      }>(
        `SELECT
           t.node_id,
           (t.response_cache->>'correct' = 'true') AS correct,
           (
             COALESCE((t.response_cache->>'attempt_hint_count')::int, (t.response_cache->>'hint_count')::int, 0) = 0
             OR t.response_cache->>'choice_reveal' = 'true'
           ) AS unassisted,
           (t.response_cache->>'choice_card' = 'true') AS choice_card,
           ((t.response_cache->>'response_time_ms') IS NOT NULL) AS timed,
           (t.response_cache->>'rushed' = 'true') AS rushed,
           COUNT(*)::text AS cnt
         FROM transcript_turns t
         JOIN sessions s ON s.id = t.session_id
         WHERE s.child_id = $1
           AND t.created_at >= $2::timestamptz
           AND t.response_cache->>'correct' IN ('true', 'false')
           AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
           AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
         GROUP BY t.node_id, correct, unassisted, choice_card, timed, rushed`,
        [childId, from.toISOString()],
      ),
    ]);

    if (!child) {
      return NextResponse.json({ error: "Child profile not found" }, { status: 404 });
    }

    const domainAgg = new Map<
      string,
      {
        domain_tag: string;
        mastered: number;
        in_progress: number;
        total: number;
        turns: number;
        correct: number;
      }
    >();
    const skills: Array<{
      node_id: string;
      title: string;
      domain_tag: string;
      status: string;
      streak: number;
      mastered_at: string | null;
    }> = [];

    let masteredCount = 0;
    for (const node of allNodes) {
      const d = domainAgg.get(node.domain_tag) ?? {
        domain_tag: node.domain_tag,
        mastered: 0,
        in_progress: 0,
        total: 0,
        turns: 0,
        correct: 0,
      };
      d.total += 1;
      const st = progressMap.get(node.id);
      if (st) {
        if (st.status === "mastered") {
          d.mastered += 1;
          masteredCount += 1;
        } else {
          d.in_progress += 1;
        }
        skills.push({
          node_id: node.id,
          title: node.title,
          domain_tag: node.domain_tag,
          status: st.status,
          streak: st.streak,
          mastered_at: null,
        });
      }
      domainAgg.set(node.domain_tag, d);
    }

    let totalTurns = 0;
    let totalCorrect = 0;
    let unassistedTotal = 0;
    let unassistedCorrect = 0;
    let choiceTotal = 0;
    let choiceCorrect = 0;
    let timedTotal = 0;
    let thoughtfulTotal = 0;
    for (const row of turnsRes.rows) {
      const cnt = Number(row.cnt ?? 0);
      totalTurns += cnt;
      if (row.correct) totalCorrect += cnt;
      if (row.unassisted) {
        unassistedTotal += cnt;
        if (row.correct) unassistedCorrect += cnt;
      }
      if (row.choice_card) {
        choiceTotal += cnt;
        if (row.correct) choiceCorrect += cnt;
      }
      if (row.timed) {
        timedTotal += cnt;
        if (!row.rushed) thoughtfulTotal += cnt;
      }
      const node = nodeMap.get(row.node_id);
      if (node) {
        const d = domainAgg.get(node.domain_tag);
        if (d) {
          d.turns += cnt;
          if (row.correct) d.correct += cnt;
        }
      }
    }

    const totalSessions = Number(sessionTotalsRes.rows[0]?.total_sessions ?? 0);
    const activeSeconds = Number(sessionTotalsRes.rows[0]?.total_active_seconds ?? 0);

    const domains = Array.from(domainAgg.values())
      .map((d) => ({
        domain_tag: d.domain_tag,
        label: d.domain_tag.replace(/_/g, " "),
        mastered: d.mastered,
        in_progress: d.in_progress,
        total: d.total,
        turns: d.turns,
        accuracy_pct: d.turns > 0 ? Math.round((d.correct / d.turns) * 100) : null,
      }))
      .sort((a, b) => b.turns - a.turns || b.mastered - a.mastered);

    return NextResponse.json({
      generated_at: now.toISOString(),
      window_days: days,
      period_start: from.toISOString(),
      period_end: now.toISOString(),
      child: {
        id: child.id,
        display_name: child.display_name,
        avatar: child.avatar,
        grade_band: child.grade_band,
        ux_skin: child.ux_skin,
        xp: child.xp,
      },
      totals: {
        sessions: totalSessions,
        active_minutes: Math.round(activeSeconds / 60),
        turns: totalTurns,
        accuracy_pct:
          totalTurns > 0 ? Math.round((totalCorrect / totalTurns) * 100) : null,
        unassisted_accuracy_pct:
          unassistedTotal > 0
            ? Math.round((unassistedCorrect / unassistedTotal) * 100)
            : null,
        first_try_choice_accuracy_pct:
          choiceTotal > 0 ? Math.round((choiceCorrect / choiceTotal) * 100) : null,
        thoughtful_pacing_pct:
          timedTotal > 0 ? Math.round((thoughtfulTotal / timedTotal) * 100) : null,
        mastered_count: masteredCount,
        total_nodes: allNodes.length,
      },
      domains,
      skills,
      recent_sessions: sessionsRes.rows.map((s) => ({
        id: s.id,
        started_at:
          s.started_at instanceof Date
            ? s.started_at.toISOString()
            : String(s.started_at),
        active_seconds: Number(s.active_seconds ?? 0),
        turns_count: Number(s.turns_count ?? 0),
        status: s.status,
      })),
    });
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
