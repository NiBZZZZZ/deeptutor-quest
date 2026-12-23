import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePairedChild, requireParent } from "@/admin/auth";
import skillGraphData from "@/curriculum/skill-graph.json";
import { getPool } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import {
  addChildXp,
  completeSiblingChallenge,
  createOfflineMission,
  createSiblingChallenge,
  getWeeklyGuildProgress,
  listOfflineMissions,
  listSiblingChallenges,
  updateOfflineMissionStatus,
  type OfflineMissionRow,
} from "@/lib/progress-db";
import type { SkillNode } from "@/lib/types";

const UUID_SCHEMA = z.string().uuid();
const VALID_NODE_IDS = new Set((skillGraphData as SkillNode[]).map((n) => n.id));

const MissionActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("claim_mission"),
    mission_id: UUID_SCHEMA,
    note: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("send_challenge"),
    to_child_id: UUID_SCHEMA,
    node_id: z.string().trim().min(1).max(120),
    card_seed: z.string().trim().min(1).max(200),
  }),
  z.object({
    action: z.literal("complete_challenge"),
    challenge_id: UUID_SCHEMA,
  }),
  z.object({
    action: z.literal("create_mission"),
    child_id: UUID_SCHEMA,
    prompt: z.string().trim().min(1).max(300),
    node_id: z.string().trim().min(1).max(120).nullable().optional(),
  }),
  z.object({
    action: z.literal("approve_mission"),
    mission_id: UUID_SCHEMA,
  }),
]);

const EMPTY_GUILD_PROGRESS = {
  completed: 0,
  goal: 15,
  percent: 0,
  mastered_count: 0,
  approved_missions_count: 0,
};

function handleError(err: unknown) {
  const msg = err instanceof Error ? err.message : "Server error";
  if (msg === "UNAUTHORIZED") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (msg === "FORBIDDEN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({ error: msg }, { status: 500 });
}

export async function GET(req: NextRequest) {
  try {
    const requestedChildId = req.nextUrl.searchParams.get("child_id");
    let childId: string;

    if (requestedChildId) {
      await requireParent();
      if (!isDevMemoryMode() && !UUID_SCHEMA.safeParse(requestedChildId).success) {
        return NextResponse.json({ error: "Invalid child_id" }, { status: 400 });
      }
      childId = requestedChildId;
    } else {
      const child = await requirePairedChild();
      childId = child.childId;
    }

    if (isDevMemoryMode()) {
      return NextResponse.json({
        missions: [],
        challenges: [],
        guild_progress: EMPTY_GUILD_PROGRESS,
      });
    }

    const pool = getPool();
    const [missions, challenges, guild_progress] = await Promise.all([
      listOfflineMissions(pool, childId),
      listSiblingChallenges(pool, childId),
      getWeeklyGuildProgress(pool),
    ]);

    return NextResponse.json({ missions, challenges, guild_progress });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = MissionActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid mission payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const payload = parsed.data;

    if (
      payload.action === "create_mission" ||
      payload.action === "approve_mission"
    ) {
      await requireParent();

      if (isDevMemoryMode()) {
        return NextResponse.json({
          ok: true,
          dev_mode: true,
          action: payload.action,
        });
      }

      const pool = getPool();
      if (payload.action === "create_mission") {
        if (payload.node_id && !VALID_NODE_IDS.has(payload.node_id)) {
          return NextResponse.json({ error: "Unknown node_id" }, { status: 400 });
        }
        const childRes = await pool.query<{ id: string }>(
          `SELECT id FROM users WHERE id = $1 AND role = 'child' LIMIT 1`,
          [payload.child_id],
        );
        if (!childRes.rowCount || childRes.rowCount === 0) {
          return NextResponse.json({ error: "Child not found" }, { status: 404 });
        }
        const mission = await createOfflineMission(
          pool,
          payload.child_id,
          payload.prompt,
          payload.node_id ?? null,
        );
        return NextResponse.json({ mission });
      }

      const approveRes = await pool.query<OfflineMissionRow>(
        `UPDATE offline_missions
         SET status = 'approved', approved_at = now()
         WHERE id = $1 AND status IN ('pending', 'claimed')
         RETURNING id, child_id, node_id, prompt, status, child_note, created_at, approved_at`,
        [payload.mission_id],
      );
      const updated = approveRes.rows[0] ?? null;

      let mission = updated;
      let xpAwarded = 0;
      if (updated) {
        await addChildXp(pool, updated.child_id, 25);
        xpAwarded = 25;
      } else {
        const existingRes = await pool.query<OfflineMissionRow>(
          `SELECT id, child_id, node_id, prompt, status, child_note, created_at, approved_at
           FROM offline_missions
           WHERE id = $1
           LIMIT 1`,
          [payload.mission_id],
        );
        mission = existingRes.rows[0] ?? null;
        if (!mission) {
          return NextResponse.json({ error: "Mission not found" }, { status: 404 });
        }
      }

      const guild_progress = await getWeeklyGuildProgress(pool);
      return NextResponse.json({ mission, guild_progress, xp_awarded: xpAwarded });
    }

    // Child actions
    const { childId } = await requirePairedChild();

    if (payload.action === "send_challenge" && payload.to_child_id === childId) {
      return NextResponse.json(
        { error: "Cannot send a challenge to yourself" },
        { status: 400 },
      );
    }

    if (isDevMemoryMode()) {
      return NextResponse.json({
        ok: true,
        dev_mode: true,
        action: payload.action,
      });
    }

    const pool = getPool();

    if (payload.action === "claim_mission") {
      const ownership = await pool.query<{ child_id: string }>(
        `SELECT child_id FROM offline_missions WHERE id = $1 LIMIT 1`,
        [payload.mission_id],
      );
      if (!ownership.rowCount || ownership.rowCount === 0) {
        return NextResponse.json({ error: "Mission not found" }, { status: 404 });
      }
      if (ownership.rows[0].child_id !== childId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const mission = await updateOfflineMissionStatus(
        pool,
        payload.mission_id,
        "claimed",
        payload.note ?? null,
      );
      return NextResponse.json({ mission });
    }

    if (payload.action === "send_challenge") {
      if (!VALID_NODE_IDS.has(payload.node_id)) {
        return NextResponse.json({ error: "Unknown node_id" }, { status: 400 });
      }
      const targetRes = await pool.query<{ id: string }>(
        `SELECT id FROM users WHERE id = $1 AND role = 'child' LIMIT 1`,
        [payload.to_child_id],
      );
      if (!targetRes.rowCount || targetRes.rowCount === 0) {
        return NextResponse.json({ error: "Target child not found" }, { status: 404 });
      }
      const challenge = await createSiblingChallenge(pool, {
        fromChildId: childId,
        toChildId: payload.to_child_id,
        nodeId: payload.node_id,
        cardSeed: payload.card_seed,
      });
      return NextResponse.json({ challenge });
    }

    const challenge = await completeSiblingChallenge(
      pool,
      payload.challenge_id,
      childId,
    );
    if (!challenge) {
      return NextResponse.json({ error: "Challenge not found" }, { status: 404 });
    }
    return NextResponse.json({ challenge });
  } catch (err) {
    return handleError(err);
  }
}
