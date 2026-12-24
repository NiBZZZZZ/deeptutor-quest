import { NextRequest, NextResponse } from "next/server";
import { requireParent } from "@/admin/auth";
import { getPool } from "@/lib/db";
import { getDevStore, isDevMemoryMode } from "@/lib/dev-store";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

    if (!UUID_RE.test(sessionId)) {
      return NextResponse.json({ error: "Invalid session_id" }, { status: 400 });
    }

    const pool = getPool();
    const privacyRes = await pool.query<{ transcript_sharing: string | null }>(
      `SELECT u.transcript_sharing
       FROM sessions s
       JOIN users u ON u.id = s.child_id
       WHERE s.id = $1
       LIMIT 1`,
      [sessionId],
    );
    const sharing = privacyRes.rows[0]?.transcript_sharing ?? "full";
    const redactVerbatim = sharing === "summary_only" || sharing === "opt_in";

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
      content: redactVerbatim ? "[Hidden by learner privacy setting]" : row.content,
      intent: row.intent,
      error_code: row.error_code,
      created_at: row.created_at,
      prompt: row.response_cache?.prompt,
      tutor_reply: redactVerbatim ? undefined : row.response_cache?.reply,
      correct: row.response_cache?.correct,
      coach_source: row.response_cache?.coach_source,
    }));

    return NextResponse.json({
      session_id: sessionId,
      transcript_sharing: sharing,
      turns: mapped,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
