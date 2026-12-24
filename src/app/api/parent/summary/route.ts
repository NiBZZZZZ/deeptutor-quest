import { NextRequest, NextResponse } from "next/server";
import { requireParent } from "@/admin/auth";
import { getAllSkillNodes } from "@/curriculum/registry";
import { getCurrentMonthUtc, getPool } from "@/lib/db";
import { getDevStore, isDevMemoryMode } from "@/lib/dev-store";
import {
  getWeeklyGuildProgress,
  listChildProfiles,
  listOfflineMissions,
  listParentPuzzles,
  loadChildProgressMap,
  loadRecentTurnsForTrophies,
} from "@/lib/progress-db";
import { computeTrophiesFromTurns } from "@/session/trophies";
import { isReviewDue } from "@/session/state-machine";
import type { ChildProfile, ErrorCode } from "@/lib/types";

const NODES = getAllSkillNodes();
const NODE_TITLE_MAP = new Map(NODES.map((n) => [n.id, n.title]));

const ERROR_LABELS: Record<ErrorCode, string> = {
  arithmetic_slip: "Calculation slip",
  place_value: "Tens & ones place value",
  sign_error: "Mixed up add vs. subtract",
  fraction_unreduced: "Fraction not simplified",
  fraction_equiv: "Fraction mismatch",
  remainder_invalid: "Leftover larger than divisor",
  logic_contradiction: "Clue mismatch",
  logic_missing_constraint: "Missed a logic rule",
  missing_claim: "Missing main claim",
  weak_reason: "Reason needs a clearer link",
  missing_evidence: "Missing clue from the story",
  logic_converse_trap: "Mixed up if/then direction",
  logic_inverse_trap: "Assumed opposite must be true",
  unit_price_trap: "Picked sticker price instead of unit value",
  ignored_constraint: "Missed a build constraint",
  bottleneck_miss: "Missed the slowest pipeline step",
  sunk_cost_fallacy: "Chased past cost instead of next odds",
  critical_path_slip: "Missed a blocking task dependency",
  estimation_off_scale: "Estimate was far off scale",
  spatial_orientation: "Rotated or folded cube face incorrectly",
  confounded_variable: "Changed more than one test variable",
  short_term_greed: "Picked short-term move over long-term trust",
  syntax_malformed: "Math notation syntax slip",
  algebra_equivalence: "Algebraic expression not equivalent",
  unsimplified_form: "Expression needs simplifying",
  unfactored_form: "Expression needs factoring",
  coordinate_swapped: "Swapped x and y coordinates",
  inequality_direction: "Inequality sign flipped",
  inequality_boundary: "Inclusive vs. strict boundary slip",
  missing_solution: "Missed a valid solution",
  extraneous_solution: "Included an extra invalid solution",
  exponent_magnitude: "Power-of-10 exponent off",
  percent_decimal_shift: "Percent/decimal shifted by 100×",
};

function getErrorLabel(code: string): string {
  return (ERROR_LABELS as Record<string, string>)[code] ?? code.replace(/_/g, " ");
}

function getLocalDateString(tz: string, date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function buildOfflinePrompt(params: {
  childName: string;
  recentSkill: string | null;
  topErrorLabel: string | null;
  gapTitle: string | null;
}): string {
  const { childName, recentSkill, topErrorLabel, gapTitle } = params;
  const skill = recentSkill ?? gapTitle;
  const skillLower = skill?.toLowerCase() ?? "";

  if (skillLower.includes("unit") || skillLower.includes("price") || skillLower.includes("shop")) {
    return `15-sec "Play the Fool" dinner script: "Hey ${childName}, I'm confused — the big \$6 box looks way more expensive than the small \$3 box, so the small one MUST be the better deal, right?" Let them correct you with unit price!`;
  }
  if (skillLower.includes("trust") || skillLower.includes("game") || skillLower.includes("arena")) {
    return `15-sec "Play the Fool" dinner script: "Hey ${childName}, if two people share chores, I bet sneaking out of your chore every time wins forever, right?" Ask what happens on round two.`;
  }
  if (skillLower.includes("variable") || skillLower.includes("lab") || skillLower.includes("experiment")) {
    return `15-sec "Play the Fool" dinner script: "Hey ${childName}, to test if new yeast makes pizza fluffier, I'll change the oven temp, the flour, AND the yeast all at once. Smart?" Let them stop you!`;
  }
  if (skillLower.includes("logic") || skillLower.includes("gate") || skillLower.includes("binary")) {
    return `15-sec "Play the Fool" dinner script: "Hey ${childName}, our smart lock uses an AND gate for mom's key AND dad's key — so if just I turn mine, it'll pop right open, right?" Ask them to debug it.`;
  }
  if (skillLower.includes("scam") || skillLower.includes("hallucination") || skillLower.includes("weasel") || skillLower.includes("source")) {
    return `3-Question Commercial Hunt: During the next ad or box label, ask ${childName}: (1) What are they selling? (2) What sneaky or vague phrase did they use? (3) What proof is missing?`;
  }
  if (skill && topErrorLabel) {
    return `15-sec "Play the Fool" dinner script: "Hey ${childName}, I keep making a ${topErrorLabel.toLowerCase()} on '${skill}' — pretend I'm a rookie robot and tell me the ONE rule to check first!"`;
  }
  if (skill) {
    return `15-sec "Play the Fool" dinner script: "Hey ${childName}, explain '${skill}' to me like I'm a confused robot in one sentence — and try to trick me with a fake mistake I have to catch!"`;
  }
  return `3-Question Commercial Hunt: Pick any cereal box or ad at dinner and ask ${childName}: (1) What's the big claim? (2) Is it a fact or a sales pitch? (3) What one number would prove it?`;
}

export async function GET(req: NextRequest) {
  try {
    await requireParent();
    const monthUtc = getCurrentMonthUtc();
    const requestedChildId = req.nextUrl.searchParams.get("child_id");
    const tz = process.env.FAMILY_TIMEZONE ?? "America/New_York";
    const todayLocal = getLocalDateString(tz);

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
      const weekCutoffMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
      let todayTurns = 0;
      let weekTurns = 0;
      let weekCorrect = 0;

      for (const turn of store.turns) {
        if (turn.error_code) {
          errorCounts.set(turn.error_code, (errorCounts.get(turn.error_code) ?? 0) + 1);
        }
        const turnDate = new Date(turn.created_at);
        if (!Number.isNaN(turnDate.getTime())) {
          if (getLocalDateString(tz, turnDate) === todayLocal) {
            todayTurns += 1;
          }
          if (
            turnDate.getTime() >= weekCutoffMs &&
            turn.coach_source !== "fallback"
          ) {
            weekTurns += 1;
            if (turn.correct === true) {
              weekCorrect += 1;
            }
          }
        }
      }

      const topErrors = Array.from(errorCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([error_code, cnt]) => ({
          error_code,
          label: getErrorLabel(error_code),
          cnt,
        }));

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
      const atRiskNodes = Array.from(store.progress.entries())
        .filter(([, state]) => isReviewDue(state))
        .map(([node_id, state]) => ({
          node_id,
          title: NODE_TITLE_MAP.get(node_id) ?? node_id,
          next_review_at: state.nextReviewAt ? state.nextReviewAt.toISOString() : null,
          stability_days: state.stabilityDays ?? 1,
        }));
      const masteredCount = skillsProgress.filter((s) => s.status === "mastered").length;
      const totalCents = store.llmCents + store.rubricCents;

      const sessionTurns = store.turns.filter((t) => t.session_id === store.sessionId);
      const devSkillsPracticed = Array.from(
        new Set(
          sessionTurns.map((t) => NODE_TITLE_MAP.get(t.node_id) ?? t.node_id),
        ),
      );
      const recentSkill =
        devSkillsPracticed[0] ?? skillsProgress[0]?.title ?? null;

      const devTrophies = computeTrophiesFromTurns(
        store.turns.map((t) => ({
          error_code: t.error_code ?? null,
          correct: t.correct ?? null,
        })),
      );
      const devTamed = devTrophies.tamed;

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
          gen_micros: 0,
          gen_cap_cents: 300,
          alert_80_sent_at: null,
        },
        alert_80_banner: false,
        skills_progress: skillsProgress,
        prerequisite_gaps: prerequisiteGaps,
        at_risk_nodes: atRiskNodes,
        confidence_calibration: {
          total_bets: 0,
          locked_in_accuracy_pct: null,
          honest_guessing_count: 0,
        },
        pending_missions: [],
        parent_puzzles: [],
        trophies_tamed: {
          count: devTamed.length,
          items: devTamed.slice(0, 6),
        },
        guild_progress: {
          completed: weekCorrect,
          goal: 15,
        },
        top_errors: topErrors,
        turns_count: store.turns.length,
        today_minutes: Math.round(store.activeSeconds / 60),
        today_turns: todayTurns,
        week_turns: weekTurns,
        week_accuracy_pct:
          weekTurns > 0 ? Math.round((weekCorrect / weekTurns) * 100) : null,
        unassisted_accuracy_pct:
          weekTurns > 0 ? Math.round((weekCorrect / weekTurns) * 100) : null,
        first_try_choice_accuracy_pct: null,
        assisted_turns_count: 0,
        pacing_summary: {
          thoughtful_pct: null,
          week_rushed_count: 0,
          median_response_ms: null,
        },
        mastered_count: masteredCount,
        total_nodes: NODES.length,
        recent_sessions: [
          {
            id: store.sessionId,
            started_at: store.startedAt,
            arc_phase: "warmup",
            active_seconds: store.activeSeconds,
            status: "active",
            turns_count: sessionTurns.length,
            skills_practiced: devSkillsPracticed,
          },
        ],
        offline_prompt: buildOfflinePrompt({
          childName: devChild.display_name,
          recentSkill,
          topErrorLabel: topErrors[0]?.label ?? null,
          gapTitle: prerequisiteGaps[0]?.title ?? null,
        }),
        dev_memory_mode: true,
      });
    }

    const pool = getPool();
    const children = await listChildProfiles(pool);
    if (children.length === 0) {
      return NextResponse.json({
        month_utc: monthUtc,
        child_id: null,
        child_profile: null,
        children: [],
        spend: {
          llm_cents: 0,
          stt_cents: 0,
          rubric_cents: 0,
          reserved_cents: 0,
          total_cents: 0,
          llm_cap_cents: 1500,
          stt_cap_cents: 1000,
          rubric_cap_cents: 500,
          cap_cents: 4000,
          gen_micros: 0,
          gen_cap_cents: 300,
          alert_80_sent_at: null,
        },
        alert_80_banner: false,
        skills_progress: [],
        prerequisite_gaps: [],
        at_risk_nodes: [],
        confidence_calibration: {
          total_bets: 0,
          locked_in_accuracy_pct: null,
          honest_guessing_count: 0,
        },
        pending_missions: [],
        parent_puzzles: [],
        trophies_tamed: { count: 0, items: [] },
        guild_progress: { completed: 0, goal: 15 },
        top_errors: [],
        turns_count: 0,
        today_minutes: 0,
        today_turns: 0,
        week_turns: 0,
        week_accuracy_pct: null,
        unassisted_accuracy_pct: null,
        first_try_choice_accuracy_pct: null,
        assisted_turns_count: 0,
        pacing_summary: {
          thoughtful_pct: null,
          week_rushed_count: 0,
          median_response_ms: null,
        },
        mastered_count: 0,
        total_nodes: NODES.length,
        recent_sessions: [],
        offline_prompt: buildOfflinePrompt({
          childName: "your learner",
          recentSkill: null,
          topErrorLabel: null,
          gapTitle: null,
        }),
      });
    }
    const selectedChild =
      children.find((c) => c.id === requestedChildId) ?? children[0];

    const [
      spendRes,
      progressMap,
      errorRes,
      sessionRes,
      pulseRes,
      dailyCapRes,
      calibrationRes,
      missions,
      guildProgress,
      parentPuzzles,
      trophyTurns,
    ] = await Promise.all([
      pool.query(
        `SELECT llm_cents, stt_cents, rubric_cents, reserved_cents, total_cents,
                llm_cap_cents, stt_cap_cents, rubric_cap_cents, cap_cents,
                gen_micros::text AS gen_micros, gen_cap_cents, alert_80_sent_at
         FROM monthly_spend_rollups WHERE month_utc = $1`,
        [monthUtc],
      ),
      loadChildProgressMap(pool, selectedChild.id),
      pool.query<{ error_code: string; cnt: number }>(
        `SELECT t.error_code, COUNT(*)::int AS cnt
         FROM transcript_turns t
         JOIN sessions s ON s.id = t.session_id
         WHERE s.child_id = $1 AND t.error_code IS NOT NULL
         GROUP BY t.error_code
         ORDER BY cnt DESC LIMIT 3`,
        [selectedChild.id],
      ),
      pool.query<{
        id: string;
        started_at: string;
        arc_phase: string;
        active_seconds: number;
        status: string;
        turns_count: number;
        node_ids: string[];
      }>(
        `SELECT s.id,
                s.started_at,
                s.arc_phase,
                s.active_seconds,
                s.status,
                COUNT(t.id)::int AS turns_count,
                COALESCE(ARRAY_AGG(DISTINCT t.node_id) FILTER (WHERE t.node_id IS NOT NULL), ARRAY[]::text[]) AS node_ids
         FROM sessions s
         LEFT JOIN transcript_turns t ON t.session_id = s.id
         WHERE s.child_id = $1
         GROUP BY s.id
         ORDER BY s.started_at DESC
         LIMIT 5`,
        [selectedChild.id],
      ),
      pool.query<{
        total_turns: number;
        today_turns: number;
        week_turns: number;
        week_correct: number;
        unassisted_turns: number;
        unassisted_correct: number;
        assisted_turns_count: number;
        choice_turns: number;
        choice_correct: number;
        timed_turns: number;
        thoughtful_turns: number;
        week_rushed_count: number;
        median_response_ms: number | null;
      }>(
        `SELECT
           COUNT(*)::int AS total_turns,
           COUNT(*) FILTER (WHERE (t.created_at AT TIME ZONE $2)::date = $3::date)::int AS today_turns,
           COUNT(*) FILTER (
             WHERE t.created_at >= now() - interval '7 days'
               AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
               AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
           )::int AS week_turns,
           COUNT(*) FILTER (
             WHERE t.created_at >= now() - interval '7 days'
               AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
               AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
               AND t.response_cache->>'correct' = 'true'
           )::int AS week_correct,
           COUNT(*) FILTER (
             WHERE t.created_at >= now() - interval '7 days'
               AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
               AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
               AND (
                 COALESCE((t.response_cache->>'attempt_hint_count')::int, (t.response_cache->>'hint_count')::int, 0) = 0
                 OR t.response_cache->>'choice_reveal' = 'true'
               )
           )::int AS unassisted_turns,
           COUNT(*) FILTER (
             WHERE t.created_at >= now() - interval '7 days'
               AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
               AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
               AND (
                 COALESCE((t.response_cache->>'attempt_hint_count')::int, (t.response_cache->>'hint_count')::int, 0) = 0
                 OR t.response_cache->>'choice_reveal' = 'true'
               )
               AND t.response_cache->>'correct' = 'true'
           )::int AS unassisted_correct,
           COUNT(*) FILTER (
             WHERE t.created_at >= now() - interval '7 days'
               AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
               AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
               AND COALESCE((t.response_cache->>'attempt_hint_count')::int, (t.response_cache->>'hint_count')::int, 0) > 0
           )::int AS assisted_turns_count,
           COUNT(*) FILTER (
             WHERE t.created_at >= now() - interval '7 days'
               AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
               AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
               AND t.response_cache->>'choice_card' = 'true'
           )::int AS choice_turns,
           COUNT(*) FILTER (
             WHERE t.created_at >= now() - interval '7 days'
               AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
               AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
               AND t.response_cache->>'choice_card' = 'true'
               AND t.response_cache->>'correct' = 'true'
           )::int AS choice_correct,
           COUNT(*) FILTER (
             WHERE t.created_at >= now() - interval '7 days'
               AND (t.response_cache->>'response_time_ms') IS NOT NULL
           )::int AS timed_turns,
           COUNT(*) FILTER (
             WHERE t.created_at >= now() - interval '7 days'
               AND (t.response_cache->>'response_time_ms') IS NOT NULL
               AND COALESCE(t.response_cache->>'rushed', 'false') <> 'true'
           )::int AS thoughtful_turns,
           COUNT(*) FILTER (
             WHERE t.created_at >= now() - interval '7 days'
               AND t.response_cache->>'rushed' = 'true'
           )::int AS week_rushed_count,
           PERCENTILE_CONT(0.5) WITHIN GROUP (
             ORDER BY (t.response_cache->>'response_time_ms')::numeric
           ) FILTER (
             WHERE t.created_at >= now() - interval '7 days'
               AND (t.response_cache->>'response_time_ms') IS NOT NULL
           )::int AS median_response_ms
         FROM transcript_turns t
         JOIN sessions s ON s.id = t.session_id
         WHERE s.child_id = $1`,
        [selectedChild.id, tz, todayLocal],
      ),
      pool.query<{ used_seconds: number }>(
        `SELECT used_seconds
         FROM daily_caps
         WHERE child_id = $1 AND date_local = $2`,
        [selectedChild.id, todayLocal],
      ),
      pool.query<{
        total_bets: number;
        locked_in_total: number;
        locked_in_correct: number;
        honest_guessing_count: number;
      }>(
        `SELECT
           COUNT(*) FILTER (
             WHERE t.confidence IS NOT NULL
               AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
               AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
           )::int AS total_bets,
           COUNT(*) FILTER (
             WHERE t.confidence = 3
               AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
               AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
           )::int AS locked_in_total,
           COUNT(*) FILTER (
             WHERE t.confidence = 3
               AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
               AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
               AND t.response_cache->>'correct' = 'true'
           )::int AS locked_in_correct,
           COUNT(*) FILTER (
             WHERE t.confidence = 1
               AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') <> 'false'
               AND COALESCE(t.response_cache->>'coach_source', '') <> 'fallback'
               AND t.response_cache->>'correct' = 'false'
           )::int AS honest_guessing_count
         FROM transcript_turns t
         JOIN sessions s ON s.id = t.session_id
         WHERE s.child_id = $1`,
        [selectedChild.id],
      ),
      listOfflineMissions(pool, selectedChild.id),
      getWeeklyGuildProgress(pool),
      listParentPuzzles(pool),
      loadRecentTurnsForTrophies(pool, selectedChild.id),
    ]);

    const allTrophies = computeTrophiesFromTurns(trophyTurns);
    const tamedTrophies = allTrophies.tamed;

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
    const atRiskNodes = Array.from(progressMap.entries())
      .filter(([, state]) => isReviewDue(state))
      .map(([node_id, state]) => ({
        node_id,
        title: NODE_TITLE_MAP.get(node_id) ?? node_id,
        next_review_at: state.nextReviewAt ? state.nextReviewAt.toISOString() : null,
        stability_days: state.stabilityDays ?? 1,
      }));
    const masteredCount = skillsProgress.filter((s) => s.status === "mastered").length;

    const calRow = calibrationRes.rows[0] ?? {
      total_bets: 0,
      locked_in_total: 0,
      locked_in_correct: 0,
      honest_guessing_count: 0,
    };
    const confidenceCalibration = {
      total_bets: calRow.total_bets,
      locked_in_accuracy_pct:
        calRow.locked_in_total > 0
          ? Math.round((calRow.locked_in_correct / calRow.locked_in_total) * 100)
          : null,
      honest_guessing_count: calRow.honest_guessing_count,
    };
    const pendingMissions = missions.filter(
      (m) => m.status === "claimed" || m.status === "pending",
    );

    const topErrors = errorRes.rows.map((row) => ({
      error_code: row.error_code,
      label: getErrorLabel(row.error_code),
      cnt: row.cnt,
    }));

    const recentSessions = sessionRes.rows.map((row) => ({
      id: row.id,
      started_at: row.started_at,
      arc_phase: row.arc_phase,
      active_seconds: row.active_seconds,
      status: row.status,
      turns_count: row.turns_count,
      skills_practiced: (row.node_ids ?? []).map(
        (nid) => NODE_TITLE_MAP.get(nid) ?? nid,
      ),
    }));

    const pulseRow = pulseRes.rows[0] ?? {
      total_turns: 0,
      today_turns: 0,
      week_turns: 0,
      week_correct: 0,
      unassisted_turns: 0,
      unassisted_correct: 0,
      assisted_turns_count: 0,
      choice_turns: 0,
      choice_correct: 0,
      timed_turns: 0,
      thoughtful_turns: 0,
      week_rushed_count: 0,
      median_response_ms: null,
    };
    const todayMinutes = Math.round((dailyCapRes.rows[0]?.used_seconds ?? 0) / 60);
    const weekAccuracyPct =
      pulseRow.week_turns > 0
        ? Math.round((pulseRow.week_correct / pulseRow.week_turns) * 100)
        : null;
    const unassistedAccuracyPct =
      pulseRow.unassisted_turns > 0
        ? Math.round((pulseRow.unassisted_correct / pulseRow.unassisted_turns) * 100)
        : null;
    const firstTryChoiceAccuracyPct =
      pulseRow.choice_turns > 0
        ? Math.round((pulseRow.choice_correct / pulseRow.choice_turns) * 100)
        : null;
    const thoughtfulPct =
      pulseRow.timed_turns > 0
        ? Math.round((pulseRow.thoughtful_turns / pulseRow.timed_turns) * 100)
        : null;

    const spendRaw = spendRes.rows[0];
    const spend = spendRaw
      ? {
          ...spendRaw,
          gen_micros: Number(spendRaw.gen_micros ?? 0),
          gen_cap_cents: Number(spendRaw.gen_cap_cents ?? 300),
        }
      : {
          llm_cents: 0,
          stt_cents: 0,
          rubric_cents: 0,
          reserved_cents: 0,
          total_cents: 0,
          llm_cap_cents: 1500,
          stt_cap_cents: 1000,
          rubric_cap_cents: 500,
          cap_cents: 4000,
          gen_micros: 0,
          gen_cap_cents: 300,
          alert_80_sent_at: null,
        };

    const recentSkill =
      recentSessions.find((s) => s.skills_practiced.length > 0)?.skills_practiced[0] ??
      skillsProgress[0]?.title ??
      null;

    return NextResponse.json({
      month_utc: monthUtc,
      child_id: selectedChild.id,
      child_profile: selectedChild,
      children,
      turns_count: pulseRow.total_turns,
      today_minutes: todayMinutes,
      today_turns: pulseRow.today_turns,
      week_turns: pulseRow.week_turns,
      week_accuracy_pct: weekAccuracyPct,
      unassisted_accuracy_pct: unassistedAccuracyPct,
      first_try_choice_accuracy_pct: firstTryChoiceAccuracyPct,
      assisted_turns_count: pulseRow.assisted_turns_count,
      pacing_summary: {
        thoughtful_pct: thoughtfulPct,
        week_rushed_count: pulseRow.week_rushed_count,
        median_response_ms: pulseRow.median_response_ms,
      },
      mastered_count: masteredCount,
      total_nodes: NODES.length,
      spend,
      alert_80_banner: Boolean(spend.alert_80_sent_at),
      skills_progress: skillsProgress,
      prerequisite_gaps: prerequisiteGaps,
      at_risk_nodes: atRiskNodes,
      confidence_calibration: confidenceCalibration,
      pending_missions: pendingMissions,
      parent_puzzles: parentPuzzles,
      trophies_tamed: {
        count: tamedTrophies.length,
        items: tamedTrophies.slice(0, 6),
      },
      guild_progress: guildProgress,
      top_errors: topErrors,
      recent_sessions: recentSessions,
      offline_prompt: buildOfflinePrompt({
        childName: selectedChild.display_name,
        recentSkill,
        topErrorLabel: topErrors[0]?.label ?? null,
        gapTitle: prerequisiteGaps[0]?.title ?? null,
      }),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("[parent/summary] error:", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
