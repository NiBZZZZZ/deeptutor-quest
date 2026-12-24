import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePairedChild } from "@/admin/auth";
import { commitBucketBudget, reserveBucketBudget } from "@/admin/caps";
import {
  estimateTtsCostCents,
  getDefaultDeepgramTtsModel,
  synthesizeWithDeepgram,
} from "@/lib/deepgram";
import { isDevMemoryMode } from "@/lib/dev-store";

const TtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(1500),
});

const MAX_CACHE_ENTRIES = 100;
const RATE_WINDOW_MS = 60_000;
const MAX_UNCACHED_PER_WINDOW = 20;

const ttsCache = new Map<string, { audio: Uint8Array; contentType: string }>();
const childRequestTimestamps = new Map<string, number[]>();

function getCacheKey(model: string, text: string): string {
  return createHash("sha256").update(`${model}:${text}`).digest("hex");
}

function getFromCache(key: string): { audio: Uint8Array; contentType: string } | null {
  const hit = ttsCache.get(key);
  if (!hit) return null;
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function setInCache(key: string, entry: { audio: Uint8Array; contentType: string }): void {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  } else if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== undefined) {
      ttsCache.delete(oldestKey);
    }
  }
  ttsCache.set(key, entry);
}

function allowUncachedRequest(childId: string): boolean {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const recent = (childRequestTimestamps.get(childId) ?? []).filter((t) => t > cutoff);
  if (recent.length >= MAX_UNCACHED_PER_WINDOW) {
    childRequestTimestamps.set(childId, recent);
    return false;
  }
  recent.push(now);
  childRequestTimestamps.set(childId, recent);
  return true;
}

export async function POST(req: NextRequest) {
  try {
    const { childId } = await requirePairedChild();

    const body = await req.json().catch(() => null);
    const parsed = TtsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid TTS text", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    if (!process.env.DEEPGRAM_API_KEY) {
      return NextResponse.json({ fallback: "browser_tts" });
    }

    const { text } = parsed.data;
    const model = getDefaultDeepgramTtsModel();
    const cacheKey = getCacheKey(model, text);
    const cached = getFromCache(cacheKey);
    if (cached) {
      return new NextResponse(Buffer.from(cached.audio), {
        status: 200,
        headers: {
          "Content-Type": cached.contentType,
          "Cache-Control": "private, max-age=3600",
          "X-TTS-Cache": "HIT",
        },
      });
    }

    if (!allowUncachedRequest(childId)) {
      return NextResponse.json({ fallback: "browser_tts", rate_limited: true });
    }

    const devMode = isDevMemoryMode();
    const estCents = estimateTtsCostCents(text.length);
    let reservedCents = 0;

    if (!devMode) {
      const reservation = await reserveBucketBudget("stt", estCents);
      if (!reservation.allowed) {
        return NextResponse.json({ cap_reached: true, fallback: "browser_tts" });
      }
      reservedCents = reservation.reservedCents;
    }

    let ttsResult: { audioBuffer: Uint8Array; contentType: string } | null = null;
    try {
      ttsResult = await synthesizeWithDeepgram({
        text,
        model,
      });
    } catch {
      ttsResult = null;
    }

    if (!ttsResult) {
      if (!devMode) {
        await commitBucketBudget({
          bucket: "stt",
          reservedCents,
          actualCents: 0,
          vendor: "deepgram",
          modelOrStt: model,
          inputUnits: 0,
          outputUnits: 0,
          sessionId: null,
        });
      }
      return NextResponse.json({ fallback: "browser_tts" });
    }

    const { audioBuffer, contentType } = ttsResult;
    setInCache(cacheKey, { audio: audioBuffer, contentType });

    if (!devMode) {
      await commitBucketBudget({
        bucket: "stt",
        reservedCents,
        actualCents: estCents,
        vendor: "deepgram",
        modelOrStt: model,
        inputUnits: text.length,
        outputUnits: audioBuffer.byteLength,
        sessionId: null,
      });
    }

    return new NextResponse(Buffer.from(audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
        "X-TTS-Cache": "MISS",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
