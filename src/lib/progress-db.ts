import type { Pool } from "pg";
import { hashPin } from "@/admin/auth";
import type { AgeBand, ChildProfile, SkillStatus, ThemeId } from "@/lib/types";
import type { NodeProgressState } from "@/session/state-machine";

const VALID_THEMES = new Set<ThemeId>([
  "anime_guild",
  "space_mechs",
  "animal_rescue",
  "sports",
]);

export interface ChildProfileRow {
  id: string;
  display_name: string | null;
  avatar: string | null;
  theme: string | null;
  xp: number | null;
  placement_completed_at: string | Date | null;
  age_band?: string | null;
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
  const age_band: AgeBand = row.age_band === "9-11" ? "9-11" : "7-8";
  return {
    id: row.id,
    display_name: row.display_name || "Elias",
    avatar: row.avatar || "🦊",
    theme,
    xp: typeof row.xp === "number" ? row.xp : 0,
    placement_completed: Boolean(row.placement_completed_at),
    age_band,
  };
}

export async function listChildProfiles(pool: Pool): Promise<ChildProfile[]> {
  await getOrCreateChildUser(pool);
  const res = await pool.query<ChildProfileRow>(
    `SELECT id, display_name, avatar, theme, xp, placement_completed_at, age_band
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
    `SELECT id, display_name, avatar, theme, xp, placement_completed_at, age_band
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
