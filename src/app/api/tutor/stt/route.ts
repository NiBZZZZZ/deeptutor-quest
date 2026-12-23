import { NextRequest, NextResponse } from "next/server";
import { requirePairedChild } from "@/admin/auth";
import {
  checkSlidingWindowRateLimit,
  commitBucketBudget,
  MAX_AUDIO_BYTES,
  reserveBucketBudget,
} from "@/admin/caps";
import skillGraphData from "@/curriculum/skill-graph.json";
import { transcribeWithDeepgram } from "@/lib/deepgram";
import { isDevMemoryMode } from "@/lib/dev-store";
import type { SkillNode } from "@/lib/types";

const NODES = skillGraphData as SkillNode[];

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
    const sessionId = form.get("session_id") ? String(form.get("session_id")) : null;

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

    try {
      const { transcript, durationSeconds } = await transcribeWithDeepgram({
        audioBuffer,
        mimeType: audio.type || "audio/webm",
        keyterms,
      });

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
    } catch {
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
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
