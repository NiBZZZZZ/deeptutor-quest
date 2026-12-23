import { NextRequest, NextResponse } from "next/server";
import { requireParent } from "@/admin/auth";
import { getPool } from "@/lib/db";
import { getDevStore, isDevMemoryMode } from "@/lib/dev-store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  try {
    await requireParent();
    const { sessionId } = await context.params;

    if (isDevMemoryMode()) {
      const store = getDevStore();
      return NextResponse.json({
        session_id: sessionId,
        turns: store.turns.filter((t) => t.session_id === sessionId),
        dev_memory_mode: true,
      });
    }

    const pool = getPool();

    const turns = await pool.query<{
      id: string;
      node_id: string;
      card_seed: string;
      role: string;
      input_mode: string;
      content: string;
      intent: string | null;
      error_code: string | null;
      response_cache: {
        prompt?: string;
        reply?: string;
        correct?: boolean;
        coach_source?: string;
      } | null;
      created_at: string;
    }>(
      `SELECT id, node_id, card_seed, role, input_mode, content, intent, error_code, response_cache, created_at
       FROM transcript_turns
       WHERE session_id = $1
       ORDER BY created_at ASC`,
      [sessionId],
    );

    const mapped = turns.rows.map((row) => ({
      id: row.id,
      node_id: row.node_id,
      card_seed: row.card_seed,
      role: row.role,
      input_mode: row.input_mode,
      content: row.content,
      intent: row.intent,
      error_code: row.error_code,
      created_at: row.created_at,
      prompt: row.response_cache?.prompt,
      tutor_reply: row.response_cache?.reply,
      correct: row.response_cache?.correct,
      coach_source: row.response_cache?.coach_source,
    }));

    return NextResponse.json({ session_id: sessionId, turns: mapped });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
