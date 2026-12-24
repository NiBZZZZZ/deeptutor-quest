import { NextRequest, NextResponse } from "next/server";
import { requirePairedChild } from "@/admin/auth";
import {
  checkSlidingWindowRateLimit,
  commitBucketBudget,
  MAX_AUDIO_BYTES,
  reserveBucketBudget,
} from "@/admin/caps";
import { getAllSkillNodes } from "@/curriculum/registry";
import { getPool } from "@/lib/db";
import { transcribeWithDeepgram } from "@/lib/deepgram";
import { isDevMemoryMode } from "@/lib/dev-store";

const NODES = getAllSkillNodes();
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  try {
    const { childId } = await requirePairedChild();

    if (isDevMemoryMode()) {
      if (!process.env.DEEPGRAM_API_KEY) {
        return NextResponse.json({ fallback: "browser_stt", transcript: "" });
      }
      const form = await req.formData();
      const audio = form.get("audio");
      const nodeId = String(form.get("node_id") ?? "");
      if (!(audio instanceof File) || audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
        return NextResponse.json(
          { error: "Audio clip must be between 1 byte and 2 MB" },
          { status: 400 },
        );
      }
      const node = NODES.find((n) => n.id === nodeId);
      const audioBuffer = Buffer.from(await audio.arrayBuffer());
      try {
        const { transcript, durationSeconds } = await transcribeWithDeepgram({
          audioBuffer,
          mimeType: audio.type || "audio/webm",
          keyterms: node?.vocab_hints ?? [],
        });
        return NextResponse.json({ transcript, duration_seconds: durationSeconds });
      } catch {
        return NextResponse.json({ fallback: "browser_stt", transcript: "" });
      }
    }

    const rate = await checkSlidingWindowRateLimit({
      childId,
      endpoint: "stt",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many voice uploads. Wait a moment." },
        { status: 429 },
      );
    }

    const form = await req.formData();
    const audio = form.get("audio");
    const nodeId = String(form.get("node_id") ?? "");
    const rawSessionId = form.get("session_id") ? String(form.get("session_id")) : null;
    let sessionId: string | null = null;
    if (rawSessionId && UUID_RE.test(rawSessionId)) {
      const pool = getPool();
      const ownsSession = await pool.query<{ id: string }>(
        `SELECT id FROM sessions WHERE id = $1 AND child_id = $2 LIMIT 1`,
        [rawSessionId, childId],
      );
      if (ownsSession.rowCount && ownsSession.rowCount > 0) {
        sessionId = rawSessionId;
      }
    }

    if (!(audio instanceof File)) {
      return NextResponse.json({ error: "Missing audio clip" }, { status: 400 });
    }
    if (audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio clip must be between 1 byte and 2 MB" },
        { status: 400 },
      );
    }

    const reservation = await reserveBucketBudget("stt", 2);
    if (!reservation.allowed) {
      return NextResponse.json({
        cap_reached: true,
        fallback: "browser_stt",
      });
    }

    const node = NODES.find((n) => n.id === nodeId);
    const keyterms = node?.vocab_hints ?? [];
    const arrayBuffer = await audio.arrayBuffer();
    const audioBuffer = Buffer.from(arrayBuffer);

    let transcription: { transcript: string; durationSeconds: number } | null = null;
    try {
      transcription = await transcribeWithDeepgram({
        audioBuffer,
        mimeType: audio.type || "audio/webm",
        keyterms,
      });
    } catch {
      transcription = null;
    }

    if (!transcription) {
      await commitBucketBudget({
        bucket: "stt",
        reservedCents: reservation.reservedCents,
        actualCents: 0,
        vendor: "deepgram",
        modelOrStt: "nova-3",
        inputUnits: 0,
        outputUnits: 0,
        sessionId,
      });
      return NextResponse.json({ fallback: "browser_stt", transcript: "" });
    }

    const { transcript, durationSeconds } = transcription;
    const actualCents = Math.max(1, Math.ceil((durationSeconds / 60) * 1));
    await commitBucketBudget({
      bucket: "stt",
      reservedCents: reservation.reservedCents,
      actualCents,
      vendor: "deepgram",
      modelOrStt: "nova-3",
      inputUnits: durationSeconds,
      outputUnits: transcript.length,
      sessionId,
    });

    return NextResponse.json({ transcript, duration_seconds: durationSeconds });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
