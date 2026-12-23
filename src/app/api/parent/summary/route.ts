import { NextRequest, NextResponse } from "next/server";
import { requireParent } from "@/admin/auth";
import skillGraphData from "@/curriculum/skill-graph.json";
import { getCurrentMonthUtc, getPool } from "@/lib/db";
import { getDevStore, isDevMemoryMode } from "@/lib/dev-store";
import { listChildProfiles, loadChildProgressMap } from "@/lib/progress-db";
import type { ChildProfile, SkillNode } from "@/lib/types";

const NODE_TITLE_MAP = new Map(
  (skillGraphData as SkillNode[]).map((n) => [n.id, n.title]),
);

export async function GET(req: NextRequest) {
  try {
    await requireParent();
    const monthUtc = getCurrentMonthUtc();
    const requestedChildId = req.nextUrl.searchParams.get("child_id");

    if (isDevMemoryMode()) {
      const store = getDevStore();
      const devChild: ChildProfile = {
        id: "dev-child-1",
        display_name: "Explorer",
        avatar: "🚀",
        theme: "anime_guild",
        xp: 0,
        placement_completed: true,
      };
      const errorCounts = new Map<string, number>();
      for (const turn of store.turns) {
        if (turn.error_code) {
          errorCounts.set(turn.error_code, (errorCounts.get(turn.error_code) ?? 0) + 1);
        }
      }
      const topErrors = Array.from(errorCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([error_code, cnt]) => ({ error_code, cnt }));

      const skillsProgress = Array.from(store.progress.entries()).map(
        ([node_id, state]) => ({
          node_id,
          title: NODE_TITLE_MAP.get(node_id) ?? node_id,
          status: state.status,
          streak: state.streak,
          boss_ready: Boolean(
            state.status !== "mastered" &&
              (state.streak >= 3 ||
                (state.bossDueAt && state.bossDueAt.getTime() <= Date.now())),
          ),
          gap_flag: state.gapFlag,
        }),
      );

      const prerequisiteGaps = skillsProgress.filter((s) => s.gap_flag);
      const totalCents = store.llmCents + store.rubricCents;

      return NextResponse.json({
        month_utc: monthUtc,
        child_id: devChild.id,
        child_profile: devChild,
        children: [devChild],
        spend: {
          llm_cents: store.llmCents,
          stt_cents: 0,
          rubric_cents: store.rubricCents,
          reserved_cents: 0,
          total_cents: totalCents,
          llm_cap_cents: 1500,
          stt_cap_cents: 1000,
          rubric_cap_cents: 500,
          cap_cents: 4000,
          alert_80_sent_at: null,
        },
        alert_80_banner: false,
        skills_progress: skillsProgress,
        prerequisite_gaps: prerequisiteGaps,
        top_errors: topErrors,
        turns_count: store.turns.length,
        recent_sessions: [
          {
            id: store.sessionId,
            started_at: store.startedAt,
            arc_phase: "warmup",
            active_seconds: store.activeSeconds,
            status: "active",
          },
        ],
        offline_prompt:
          "Ask him to explain one clue from today's puzzle and name a second way to check the answer.",
        dev_memory_mode: true,
      });
    }

    const pool = getPool();
    const children = await listChildProfiles(pool);
    const selectedChild =
      children.find((c) => c.id === requestedChildId) ?? children[0];

    const [spendRes, progressMap, errorRes, sessionRes, turnsRes] = await Promise.all([
      pool.query(
        `SELECT llm_cents, stt_cents, rubric_cents, reserved_cents, total_cents,
                llm_cap_cents, stt_cap_cents, rubric_cap_cents, cap_cents, alert_80_sent_at
         FROM monthly_spend_rollups WHERE month_utc = $1`,
        [monthUtc],
      ),
      loadChildProgressMap(pool, selectedChild.id),
      pool.query(
        `SELECT t.error_code, COUNT(*)::int AS cnt
         FROM transcript_turns t
         JOIN sessions s ON s.id = t.session_id
         WHERE s.child_id = $1 AND t.error_code IS NOT NULL
         GROUP BY t.error_code
         ORDER BY cnt DESC LIMIT 2`,
        [selectedChild.id],
      ),
      pool.query(
        `SELECT id, started_at, arc_phase, active_seconds, status
         FROM sessions
         WHERE child_id = $1
         ORDER BY started_at DESC LIMIT 5`,
        [selectedChild.id],
      ),
      pool.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM transcript_turns t
         JOIN sessions s ON s.id = t.session_id
         WHERE s.child_id = $1`,
        [selectedChild.id],
      ),
    ]);

    const skillsProgress = Array.from(progressMap.entries()).map(
      ([node_id, state]) => ({
        node_id,
        title: NODE_TITLE_MAP.get(node_id) ?? node_id,
        status: state.status,
        streak: state.streak,
        boss_ready: Boolean(
          state.status !== "mastered" &&
            (state.streak >= 3 ||
              (state.bossDueAt && state.bossDueAt.getTime() <= Date.now())),
        ),
        gap_flag: state.gapFlag,
      }),
    );
    const prerequisiteGaps = skillsProgress.filter((s) => s.gap_flag);

    const spend = spendRes.rows[0] ?? {
      llm_cents: 0,
      stt_cents: 0,
      rubric_cents: 0,
      reserved_cents: 0,
      total_cents: 0,
      llm_cap_cents: 1500,
      stt_cap_cents: 1000,
      rubric_cap_cents: 500,
      cap_cents: 4000,
      alert_80_sent_at: null,
    };

    return NextResponse.json({
      month_utc: monthUtc,
      child_id: selectedChild.id,
      child_profile: selectedChild,
      children,
      turns_count: turnsRes.rows[0]?.cnt ?? 0,
      spend,
      alert_80_banner: Boolean(spend.alert_80_sent_at),
      skills_progress: skillsProgress,
      prerequisite_gaps: prerequisiteGaps,
      top_errors: errorRes.rows,
      recent_sessions: sessionRes.rows,
      offline_prompt:
        "Ask him to explain one clue from today's puzzle and name a second way to check the answer.",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
