import type { Pool } from "pg";
import { hashPin } from "@/admin/auth";
import type { ChildProfile, SkillStatus, ThemeId } from "@/lib/types";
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
}

export function mapRowToChildProfile(row: ChildProfileRow): ChildProfile {
  const theme: ThemeId =
    row.theme && VALID_THEMES.has(row.theme as ThemeId)
      ? (row.theme as ThemeId)
      : "anime_guild";
  return {
    id: row.id,
    display_name: row.display_name || "Elias",
    avatar: row.avatar || "🦊",
    theme,
    xp: typeof row.xp === "number" ? row.xp : 0,
    placement_completed: Boolean(row.placement_completed_at),
  };
}

export async function listChildProfiles(pool: Pool): Promise<ChildProfile[]> {
  await getOrCreateChildUser(pool);
  const res = await pool.query<ChildProfileRow>(
    `SELECT id, display_name, avatar, theme, xp, placement_completed_at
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
    `SELECT id, display_name, avatar, theme, xp, placement_completed_at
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
    rn: string;
  }>(
    `SELECT node_id, status, streak, boss_due_at, gap_flag, rn
     FROM (
       SELECT node_id, status, streak, boss_due_at, gap_flag,
              ROW_NUMBER() OVER (PARTITION BY node_id ORDER BY created_at DESC) AS rn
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
      child_id, node_id, status, streak, boss_due_at, evaluator_tag, gap_flag, turn_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      params.childId,
      params.nodeId,
      params.state.status,
      params.state.streak,
      params.state.bossDueAt ? params.state.bossDueAt.toISOString() : null,
      params.evaluatorTag,
      params.state.gapFlag,
      params.turnId ?? null,
    ],
  );
}
