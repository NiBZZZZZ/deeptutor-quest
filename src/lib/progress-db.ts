import type { Pool } from "pg";
import { hashPin } from "@/admin/auth";
import {
  ageBandToGradeBand,
  gradeBandToDefaultSkin,
  gradeBandToLegacyAgeBand,
  type AgeBand,
  type ChildProfile,
  type GradeBand,
  type SkillStatus,
  type ThemeId,
  type TranscriptSharing,
  type UxSkin,
} from "@/lib/types";
import type { NodeProgressState } from "@/session/state-machine";

const VALID_THEMES = new Set<ThemeId>([
  "anime_guild",
  "space_mechs",
  "animal_rescue",
  "sports",
  "studio_slate",
  "studio_paper",
]);

const VALID_GRADE_BANDS = new Set<GradeBand>(["g1-2", "g3-5", "g6-8", "g9-12"]);
const VALID_UX_SKINS = new Set<UxSkin>(["early_reader", "explorer", "studio"]);
const VALID_TRANSCRIPT_SHARING = new Set<TranscriptSharing>([
  "full",
  "summary_only",
  "opt_in",
]);

export interface ChildProfileRow {
  id: string;
  display_name: string | null;
  avatar: string | null;
  theme: string | null;
  xp: number | null;
  placement_completed_at: string | Date | null;
  age_band?: string | null;
  grade_band?: string | null;
  grade_level?: number | null;
  ux_skin?: string | null;
  auto_read_aloud?: boolean | null;
  transcript_sharing?: string | null;
}

export interface OfflineMissionRow {
  id: string;
  child_id: string;
  node_id: string | null;
  prompt: string;
  status: "pending" | "claimed" | "approved";
  child_note: string | null;
  created_at: string | Date;
  approved_at: string | Date | null;
}

export interface SiblingChallengeRow {
  id: string;
  from_child_id: string;
  to_child_id: string;
  node_id: string;
  card_seed: string;
  status: "open" | "completed";
  created_at: string | Date;
  completed_at: string | Date | null;
  from_display_name?: string | null;
  from_avatar?: string | null;
}

export interface WeeklyGuildProgress {
  completed: number;
  goal: number;
  percent: number;
  mastered_count: number;
  approved_missions_count: number;
}

export function mapRowToChildProfile(row: ChildProfileRow): ChildProfile {
  const theme: ThemeId =
    row.theme && VALID_THEMES.has(row.theme as ThemeId)
      ? (row.theme as ThemeId)
      : "anime_guild";
  const legacyAgeBand: AgeBand = row.age_band === "9-11" ? "9-11" : "7-8";
  const grade_band: GradeBand =
    row.grade_band && VALID_GRADE_BANDS.has(row.grade_band as GradeBand)
      ? (row.grade_band as GradeBand)
      : ageBandToGradeBand(legacyAgeBand);
  const age_band: AgeBand = row.grade_band
    ? gradeBandToLegacyAgeBand(grade_band)
    : legacyAgeBand;
  const ux_skin: UxSkin =
    row.ux_skin && VALID_UX_SKINS.has(row.ux_skin as UxSkin)
      ? (row.ux_skin as UxSkin)
      : gradeBandToDefaultSkin(grade_band);
  const transcript_sharing: TranscriptSharing =
    row.transcript_sharing &&
    VALID_TRANSCRIPT_SHARING.has(row.transcript_sharing as TranscriptSharing)
      ? (row.transcript_sharing as TranscriptSharing)
      : "full";
  const auto_read_aloud =
    typeof row.auto_read_aloud === "boolean"
      ? row.auto_read_aloud
      : grade_band === "g1-2";
  return {
    id: row.id,
    display_name: row.display_name || "Explorer",
    avatar: row.avatar || "🦊",
    theme,
    xp: typeof row.xp === "number" ? row.xp : 0,
    placement_completed: Boolean(row.placement_completed_at),
    age_band,
    grade_band,
    grade_level: typeof row.grade_level === "number" ? row.grade_level : null,
    ux_skin,
    auto_read_aloud,
    transcript_sharing,
  };
}

export async function listChildProfiles(pool: Pool): Promise<ChildProfile[]> {
  await getOrCreateChildUser(pool);
  const res = await pool.query<ChildProfileRow>(
    `SELECT id, display_name, avatar, theme, xp, placement_completed_at, age_band,
            grade_band, grade_level, ux_skin, auto_read_aloud, transcript_sharing
     FROM users
     WHERE role = 'child'
     ORDER BY created_at ASC`,
  );
  return res.rows.map(mapRowToChildProfile);
}

export async function getChildProfile(
  pool: Pool,
  childId: string,
): Promise<ChildProfile | null> {
  const res = await pool.query<ChildProfileRow>(
    `SELECT id, display_name, avatar, theme, xp, placement_completed_at, age_band,
            grade_band, grade_level, ux_skin, auto_read_aloud, transcript_sharing
     FROM users
     WHERE id = $1 AND role = 'child'
     LIMIT 1`,
    [childId],
  );
  const row = res.rows[0];
  return row ? mapRowToChildProfile(row) : null;
}

export async function addChildXp(
  pool: Pool,
  childId: string,
  deltaXp: number,
): Promise<number> {
  const res = await pool.query<{ xp: number }>(
    `UPDATE users
     SET xp = GREATEST(0, xp + $2)
     WHERE id = $1
     RETURNING xp`,
    [childId, deltaXp],
  );
  return res.rows[0]?.xp ?? 0;
}

export async function getOrCreateChildUser(pool: Pool): Promise<{ id: string }> {
  const existing = await pool.query<{ id: string }>(
    `SELECT id FROM users WHERE role = 'child' ORDER BY created_at ASC LIMIT 1`,
  );
  if (existing.rowCount && existing.rowCount > 0) {
    return { id: existing.rows[0].id };
  }
  const pinHash = hashPin("1234");
  const created = await pool.query<{ id: string }>(
    `INSERT INTO users (role, pin_hash) VALUES ('child', $1) RETURNING id`,
    [pinHash],
  );
  return { id: created.rows[0].id };
}

export async function loadChildProgressMap(
  pool: Pool,
  childId: string,
): Promise<Map<string, NodeProgressState>> {
  const res = await pool.query<{
    node_id: string;
    status: SkillStatus;
    streak: number;
    boss_due_at: string | null;
    gap_flag: boolean;
    next_review_at: string | null;
    stability_days: number | null;
    rn: string;
  }>(
    `SELECT node_id, status, streak, boss_due_at, gap_flag, next_review_at, stability_days, rn
     FROM (
       SELECT node_id, status, streak, boss_due_at, gap_flag, next_review_at, stability_days,
              ROW_NUMBER() OVER (PARTITION BY node_id ORDER BY created_at DESC, id DESC) AS rn
       FROM mastery_evidence
       WHERE child_id = $1
     ) ranked
     WHERE rn <= 2
     ORDER BY node_id, rn ASC`,
    [childId],
  );

  const map = new Map<string, NodeProgressState>();
  const recentByNode = new Map<string, typeof res.rows>();

  for (const row of res.rows) {
    const list = recentByNode.get(row.node_id) ?? [];
    list.push(row);
    recentByNode.set(row.node_id, list);
  }

  for (const [nodeId, rows] of recentByNode.entries()) {
    const latest = rows[0];
    let consecutiveFailures = 0;
    if (latest.gap_flag) {
      consecutiveFailures = 2;
    } else if (latest.status !== "mastered" && latest.streak === 0) {
      for (const r of rows) {
        if (r.status !== "mastered" && r.streak === 0) {
          consecutiveFailures += 1;
        } else {
          break;
        }
      }
    }

    map.set(nodeId, {
      status: latest.status,
      streak: latest.streak,
      consecutiveFailures,
      bossDueAt: latest.boss_due_at ? new Date(latest.boss_due_at) : null,
      gapFlag: latest.gap_flag,
      nextReviewAt: latest.next_review_at ? new Date(latest.next_review_at) : null,
      stabilityDays:
        typeof latest.stability_days === "number" ? latest.stability_days : 1,
    });
  }

  return map;
}

export async function saveNodeProgress(params: {
  pool: Pool;
  childId: string;
  nodeId: string;
  state: NodeProgressState;
  evaluatorTag: "deterministic" | "rubric";
  turnId?: string | null;
}): Promise<void> {
  await params.pool.query(
    `INSERT INTO mastery_evidence (
      child_id, node_id, status, streak, boss_due_at, evaluator_tag, gap_flag, turn_id,
      next_review_at, stability_days
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      params.childId,
      params.nodeId,
      params.state.status,
      params.state.streak,
      params.state.bossDueAt ? params.state.bossDueAt.toISOString() : null,
      params.evaluatorTag,
      params.state.gapFlag,
      params.turnId ?? null,
      params.state.nextReviewAt ? params.state.nextReviewAt.toISOString() : null,
      params.state.stabilityDays ?? 1,
    ],
  );
}

export async function listOfflineMissions(
  pool: Pool,
  childId: string,
): Promise<OfflineMissionRow[]> {
  const res = await pool.query<OfflineMissionRow>(
    `SELECT id, child_id, node_id, prompt, status, child_note, created_at, approved_at
     FROM offline_missions
     WHERE child_id = $1
     ORDER BY created_at DESC
     LIMIT 5`,
    [childId],
  );
  return res.rows;
}

export async function createOfflineMission(
  pool: Pool,
  childId: string,
  prompt: string,
  nodeId?: string | null,
): Promise<OfflineMissionRow> {
  const res = await pool.query<OfflineMissionRow>(
    `INSERT INTO offline_missions (child_id, node_id, prompt)
     VALUES ($1, $2, $3)
     RETURNING id, child_id, node_id, prompt, status, child_note, created_at, approved_at`,
    [childId, nodeId ?? null, prompt],
  );
  return res.rows[0];
}

export async function updateOfflineMissionStatus(
  pool: Pool,
  missionId: string,
  status: "claimed" | "approved",
  childNote?: string | null,
): Promise<OfflineMissionRow | null> {
  const res =
    status === "approved"
      ? await pool.query<OfflineMissionRow>(
          `UPDATE offline_missions
           SET status = 'approved', approved_at = now()
           WHERE id = $1 AND status IN ('pending', 'claimed')
           RETURNING id, child_id, node_id, prompt, status, child_note, created_at, approved_at`,
          [missionId],
        )
      : await pool.query<OfflineMissionRow>(
          `UPDATE offline_missions
           SET status = 'claimed',
               child_note = COALESCE($2, child_note)
           WHERE id = $1 AND status = 'pending'
           RETURNING id, child_id, node_id, prompt, status, child_note, created_at, approved_at`,
          [missionId, childNote ?? null],
        );
  return res.rows[0] ?? null;
}

export async function listSiblingChallenges(
  pool: Pool,
  childId: string,
): Promise<SiblingChallengeRow[]> {
  const res = await pool.query<SiblingChallengeRow>(
    `SELECT c.id, c.from_child_id, c.to_child_id, c.node_id, c.card_seed,
            c.status, c.created_at, c.completed_at,
            u.display_name AS from_display_name, u.avatar AS from_avatar
     FROM sibling_challenges c
     JOIN users u ON u.id = c.from_child_id
     WHERE c.to_child_id = $1 AND c.status = 'open'
     ORDER BY c.created_at DESC`,
    [childId],
  );
  return res.rows;
}

export async function createSiblingChallenge(
  pool: Pool,
  params: {
    fromChildId: string;
    toChildId: string;
    nodeId: string;
    cardSeed: string;
  },
): Promise<SiblingChallengeRow> {
  const res = await pool.query<SiblingChallengeRow>(
    `INSERT INTO sibling_challenges (from_child_id, to_child_id, node_id, card_seed)
     VALUES ($1, $2, $3, $4)
     RETURNING id, from_child_id, to_child_id, node_id, card_seed, status, created_at, completed_at`,
    [params.fromChildId, params.toChildId, params.nodeId, params.cardSeed],
  );
  return res.rows[0];
}

export async function completeSiblingChallenge(
  pool: Pool,
  challengeId: string,
  childId: string,
): Promise<SiblingChallengeRow | null> {
  const res = await pool.query<SiblingChallengeRow>(
    `UPDATE sibling_challenges
     SET status = 'completed', completed_at = now()
     WHERE id = $1 AND to_child_id = $2 AND status = 'open'
     RETURNING id, from_child_id, to_child_id, node_id, card_seed, status, created_at, completed_at`,
    [challengeId, childId],
  );
  return res.rows[0] ?? null;
}

export async function getWeeklyGuildProgress(
  pool: Pool,
): Promise<WeeklyGuildProgress> {
  const goal = 15;
  const [masteredRes, missionsRes] = await Promise.all([
    pool.query<{ count: string }>(
      `SELECT COUNT(DISTINCT (child_id, node_id))::text AS count
       FROM mastery_evidence
       WHERE status = 'mastered'
         AND created_at >= date_trunc('week', now())`,
    ),
    pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM offline_missions
       WHERE status = 'approved'
         AND COALESCE(approved_at, created_at) >= date_trunc('week', now())`,
    ),
  ]);

  const mastered_count = Number(masteredRes.rows[0]?.count ?? 0);
  const approved_missions_count = Number(missionsRes.rows[0]?.count ?? 0);
  const completed = mastered_count + approved_missions_count;
  const percent = Math.min(100, Math.round((completed / goal) * 100));

  return {
    completed,
    goal,
    percent,
    mastered_count,
    approved_missions_count,
  };
}

export interface KidPuzzleRow {
  id: string;
  creator_child_id: string;
  target_role: "sibling" | "parent";
  target_child_id: string | null;
  puzzle_type: "balance_scale" | "robot_maze" | "sneaky_claim";
  title: string;
  payload: unknown;
  canonical_answer: string;
  status: "open" | "solved";
  solver_response: string | null;
  parent_reaction: string | null;
  created_at: string | Date;
  solved_at: string | Date | null;
  creator_display_name?: string | null;
  creator_avatar?: string | null;
}

export interface CampaignProgressRow {
  child_id: string;
  campaign_id: string;
  current_chapter: number;
  chapters_completed: number;
  completed_at: string | Date | null;
  updated_at: string | Date;
}

export interface TrophyTurnRow {
  error_code: string | null;
  correct: boolean | null;
}

export async function getKidPuzzleById(
  pool: Pool,
  id: string,
): Promise<KidPuzzleRow | null> {
  const res = await pool.query<KidPuzzleRow>(
    `SELECT p.id, p.creator_child_id, p.target_role, p.target_child_id,
            p.puzzle_type, p.title, p.payload, p.canonical_answer,
            p.status, p.solver_response, p.parent_reaction, p.created_at, p.solved_at,
            u.display_name AS creator_display_name, u.avatar AS creator_avatar
     FROM kid_puzzles p
     JOIN users u ON u.id = p.creator_child_id
     WHERE p.id = $1
     LIMIT 1`,
    [id],
  );
  return res.rows[0] ?? null;
}

export async function listKidPuzzlesForChild(
  pool: Pool,
  childId: string,
): Promise<KidPuzzleRow[]> {
  const res = await pool.query<KidPuzzleRow>(
    `SELECT p.id, p.creator_child_id, p.target_role, p.target_child_id,
            p.puzzle_type, p.title, p.payload, p.canonical_answer,
            p.status, p.solver_response, p.parent_reaction, p.created_at, p.solved_at,
            u.display_name AS creator_display_name, u.avatar AS creator_avatar
     FROM kid_puzzles p
     JOIN users u ON u.id = p.creator_child_id
     WHERE (p.target_role = 'sibling' AND p.target_child_id = $1)
        OR p.creator_child_id = $1
     ORDER BY p.created_at DESC
     LIMIT 30`,
    [childId],
  );
  return res.rows;
}

export async function listParentPuzzles(pool: Pool): Promise<KidPuzzleRow[]> {
  const res = await pool.query<KidPuzzleRow>(
    `SELECT p.id, p.creator_child_id, p.target_role, p.target_child_id,
            p.puzzle_type, p.title, p.payload, p.canonical_answer,
            p.status, p.solver_response, p.parent_reaction, p.created_at, p.solved_at,
            u.display_name AS creator_display_name, u.avatar AS creator_avatar
     FROM kid_puzzles p
     JOIN users u ON u.id = p.creator_child_id
     WHERE p.target_role = 'parent' AND p.status = 'open'
     ORDER BY p.created_at DESC
     LIMIT 30`,
  );
  return res.rows;
}

export async function createKidPuzzle(
  pool: Pool,
  data: {
    creatorChildId: string;
    targetRole: "sibling" | "parent";
    targetChildId?: string | null;
    puzzleType: "balance_scale" | "robot_maze" | "sneaky_claim";
    title: string;
    payload: unknown;
    canonicalAnswer: string;
  },
): Promise<KidPuzzleRow> {
  const res = await pool.query<KidPuzzleRow>(
    `INSERT INTO kid_puzzles (
       creator_child_id, target_role, target_child_id, puzzle_type,
       title, payload, canonical_answer
     ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
     RETURNING id, creator_child_id, target_role, target_child_id,
               puzzle_type, title, payload, canonical_answer,
               status, solver_response, parent_reaction, created_at, solved_at`,
    [
      data.creatorChildId,
      data.targetRole,
      data.targetRole === "sibling" ? (data.targetChildId ?? null) : null,
      data.puzzleType,
      data.title,
      JSON.stringify(data.payload),
      data.canonicalAnswer,
    ],
  );
  return res.rows[0];
}

export async function countKidPuzzlesCreatedToday(
  pool: Pool,
  childId: string,
): Promise<number> {
  const res = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count
     FROM kid_puzzles
     WHERE creator_child_id = $1
       AND created_at >= date_trunc('day', now())`,
    [childId],
  );
  return Number(res.rows[0]?.count ?? 0);
}

export async function solveKidPuzzle(
  pool: Pool,
  id: string,
  solverResponse: string,
  parentReaction?: string | null,
): Promise<KidPuzzleRow | null> {
  const res = await pool.query<KidPuzzleRow>(
    `UPDATE kid_puzzles
     SET status = 'solved',
         solver_response = $2,
         parent_reaction = COALESCE($3, parent_reaction),
         solved_at = now()
     WHERE id = $1
     RETURNING id, creator_child_id, target_role, target_child_id,
               puzzle_type, title, payload, canonical_answer,
               status, solver_response, parent_reaction, created_at, solved_at`,
    [id, solverResponse, parentReaction ?? null],
  );
  return res.rows[0] ?? null;
}

export async function getCampaignProgress(
  pool: Pool,
  childId: string,
  campaignId: string,
): Promise<CampaignProgressRow | null> {
  const res = await pool.query<CampaignProgressRow>(
    `SELECT child_id, campaign_id, current_chapter, chapters_completed, completed_at, updated_at
     FROM campaign_progress
     WHERE child_id = $1 AND campaign_id = $2
     LIMIT 1`,
    [childId, campaignId],
  );
  return res.rows[0] ?? null;
}

export async function upsertCampaignProgress(
  pool: Pool,
  childId: string,
  campaignId: string,
  currentChapter: number,
  chaptersCompleted: number,
  completed: boolean,
): Promise<CampaignProgressRow> {
  const res = await pool.query<CampaignProgressRow>(
    `INSERT INTO campaign_progress (
       child_id, campaign_id, current_chapter, chapters_completed, completed_at, updated_at
     ) VALUES ($1, $2, $3, $4, CASE WHEN $5::boolean THEN now() ELSE NULL END, now())
     ON CONFLICT (child_id, campaign_id) DO UPDATE SET
       current_chapter = EXCLUDED.current_chapter,
       chapters_completed = EXCLUDED.chapters_completed,
       completed_at = COALESCE(campaign_progress.completed_at, EXCLUDED.completed_at),
       updated_at = now()
     RETURNING child_id, campaign_id, current_chapter, chapters_completed, completed_at, updated_at`,
    [childId, campaignId, currentChapter, chaptersCompleted, completed],
  );
  return res.rows[0];
}

export async function countGauntletRunsToday(
  pool: Pool,
  childId: string,
): Promise<number> {
  const res = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count
     FROM gauntlet_runs
     WHERE child_id = $1
       AND completed_at >= date_trunc('day', now())`,
    [childId],
  );
  return Number(res.rows[0]?.count ?? 0);
}

export async function recordGauntletRun(
  pool: Pool,
  childId: string,
  domains: string[],
  score: number,
  xpAwarded: number,
): Promise<{ id: string; completed_at: string | Date }> {
  const res = await pool.query<{ id: string; completed_at: string | Date }>(
    `INSERT INTO gauntlet_runs (child_id, domains, score, xp_awarded)
     VALUES ($1, $2::text[], $3, $4)
     RETURNING id, completed_at`,
    [childId, domains, score, xpAwarded],
  );
  return res.rows[0];
}

export interface ChildProgressReport {
  days: number;
  active_study_minutes: number;
  mastery_summary: {
    mastered: number;
    practicing: number;
    attempted: number;
    gap_flagged: number;
  };
  solo_accuracy: { correct: number; total: number; rate: number };
  assisted_accuracy: { correct: number; total: number; rate: number };
  resolved_error_codes: Array<{ error_code: string; count: number }>;
  top_track_b_responses: Array<{
    node_id: string;
    content: string;
    created_at: string;
  }>;
}

export async function getChildProgressReport(
  pool: Pool,
  childId: string,
  days = 14,
): Promise<ChildProgressReport> {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));

  const [progressRes, minutesRes, turnsRes, errorsRes, trackBRes] =
    await Promise.all([
      pool.query<{ status: SkillStatus; gap_flag: boolean; count: string }>(
        `SELECT status, gap_flag, COUNT(*)::text AS count
         FROM (
           SELECT DISTINCT ON (node_id) node_id, status, gap_flag
           FROM mastery_evidence
           WHERE child_id = $1
           ORDER BY node_id, created_at DESC, id DESC
         ) latest
         GROUP BY status, gap_flag`,
        [childId],
      ),
      pool.query<{ total_seconds: string }>(
        `SELECT COALESCE(SUM(active_seconds), 0)::text AS total_seconds
         FROM sessions
         WHERE child_id = $1
           AND started_at >= now() - make_interval(days => $2)`,
        [childId, safeDays],
      ),
      pool.query<{
        assisted: boolean;
        correct: boolean;
        count: string;
      }>(
        `SELECT
           (COALESCE((t.response_cache->>'hint_count')::int, 0) > 0) AS assisted,
           (t.response_cache->>'correct' = 'true') AS correct,
           COUNT(*)::text AS count
         FROM transcript_turns t
         JOIN sessions s ON s.id = t.session_id
         WHERE s.child_id = $1
           AND t.created_at >= now() - make_interval(days => $2)
           AND t.response_cache->>'correct' IN ('true', 'false')
           AND COALESCE(t.response_cache->>'counts_for_accuracy', 'true') = 'true'
         GROUP BY assisted, correct`,
        [childId, safeDays],
      ),
      pool.query<{ error_code: string; count: string }>(
        `SELECT t.error_code, COUNT(*)::text AS count
         FROM transcript_turns t
         JOIN sessions s ON s.id = t.session_id
         WHERE s.child_id = $1
           AND t.created_at >= now() - make_interval(days => $2)
           AND t.error_code IS NOT NULL
         GROUP BY t.error_code
         ORDER BY COUNT(*) DESC
         LIMIT 8`,
        [childId, safeDays],
      ),
      pool.query<{ node_id: string; content: string; created_at: Date | string }>(
        `SELECT t.node_id, t.content, t.created_at
         FROM transcript_turns t
         JOIN sessions s ON s.id = t.session_id
         WHERE s.child_id = $1
           AND t.created_at >= now() - make_interval(days => $2)
           AND t.response_cache->>'evaluator_tag' = 'rubric'
           AND t.response_cache->>'correct' = 'true'
           AND char_length(t.content) > 20
         ORDER BY t.created_at DESC
         LIMIT 5`,
        [childId, safeDays],
      ),
    ]);

  const mastery_summary = {
    mastered: 0,
    practicing: 0,
    attempted: 0,
    gap_flagged: 0,
  };
  for (const row of progressRes.rows) {
    const count = Number(row.count ?? 0);
    if (row.status === "mastered") mastery_summary.mastered += count;
    else if (row.status === "practicing") mastery_summary.practicing += count;
    else mastery_summary.attempted += count;
    if (row.gap_flag) mastery_summary.gap_flagged += count;
  }

  let soloCorrect = 0;
  let soloTotal = 0;
  let assistedCorrect = 0;
  let assistedTotal = 0;
  for (const row of turnsRes.rows) {
    const count = Number(row.count ?? 0);
    if (row.assisted) {
      assistedTotal += count;
      if (row.correct) assistedCorrect += count;
    } else {
      soloTotal += count;
      if (row.correct) soloCorrect += count;
    }
  }

  const totalSeconds = Number(minutesRes.rows[0]?.total_seconds ?? 0);
  return {
    days: safeDays,
    active_study_minutes: Math.round(totalSeconds / 60),
    mastery_summary,
    solo_accuracy: {
      correct: soloCorrect,
      total: soloTotal,
      rate: soloTotal > 0 ? Math.round((soloCorrect / soloTotal) * 100) : 0,
    },
    assisted_accuracy: {
      correct: assistedCorrect,
      total: assistedTotal,
      rate:
        assistedTotal > 0
          ? Math.round((assistedCorrect / assistedTotal) * 100)
          : 0,
    },
    resolved_error_codes: errorsRes.rows.map((r) => ({
      error_code: r.error_code,
      count: Number(r.count ?? 0),
    })),
    top_track_b_responses: trackBRes.rows.map((r) => ({
      node_id: r.node_id,
      content: r.content,
      created_at:
        r.created_at instanceof Date
          ? r.created_at.toISOString()
          : String(r.created_at),
    })),
  };
}

export async function loadRecentTurnsForTrophies(
  pool: Pool,
  childId: string,
): Promise<TrophyTurnRow[]> {
  const res = await pool.query<TrophyTurnRow>(
    `SELECT error_code, correct
     FROM (
       SELECT t.error_code,
              CASE
                WHEN t.response_cache->>'correct' = 'true' THEN true
                WHEN t.response_cache->>'correct' = 'false' THEN false
                ELSE NULL
              END AS correct,
              t.created_at
       FROM transcript_turns t
       JOIN sessions s ON s.id = t.session_id
       WHERE s.child_id = $1
       ORDER BY t.created_at DESC
       LIMIT 200
     ) recent
     ORDER BY created_at ASC`,
    [childId],
  );
  return res.rows;
}
