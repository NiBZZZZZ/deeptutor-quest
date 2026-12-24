import { createClient } from "@deepgram/sdk";

const STT_TIMEOUT_MS = 10_000;
const TTS_TIMEOUT_MS = 10_000;

export function getDefaultDeepgramTtsModel(): string {
  return process.env.DEEPGRAM_TTS_VOICE?.trim() || "aura-2-thalia-en";
}

export function estimateTtsCostCents(textLength: number): number {
  return Math.max(1, Math.ceil((Math.max(1, textLength) / 1000) * 3));
}

export async function synthesizeWithDeepgram(params: {
  text: string;
  model?: string;
}): Promise<{ audioBuffer: Uint8Array; contentType: string; model: string }> {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey) {
    throw new Error("DEEPGRAM_API_KEY is not configured");
  }

  const model = params.model?.trim() || getDefaultDeepgramTtsModel();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TTS_TIMEOUT_MS);

  try {
    const res = await fetch(
      `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(model)}&encoding=mp3`,
      {
        method: "POST",
        headers: {
          Authorization: `Token ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: params.text }),
        signal: controller.signal,
      },
    );

    if (!res.ok) {
      throw new Error(`Deepgram TTS error: HTTP ${res.status}`);
    }

    const contentType = res.headers.get("content-type") || "audio/mpeg";
    const audioBuffer = new Uint8Array(await res.arrayBuffer());
    return { audioBuffer, contentType, model };
  } finally {
    clearTimeout(timer);
  }
}

export async function transcribeWithDeepgram(params: {
  audioBuffer: Buffer;
  mimeType: string;
  keyterms: string[];
}): Promise<{ transcript: string; durationSeconds: number }> {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey) {
    throw new Error("DEEPGRAM_API_KEY is not configured");
  }

  const deepgram = createClient(apiKey);
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`Deepgram STT timed out after ${STT_TIMEOUT_MS}ms`));
      }, STT_TIMEOUT_MS);
    });

    const { result, error } = await Promise.race([
      deepgram.listen.prerecorded.transcribeFile(
        params.audioBuffer,
        {
          model: "nova-3",
          smart_format: true,
          mip_opt_out: true,
          mimetype: params.mimeType || "audio/webm",
          ...(params.keyterms.length > 0 ? { keyterm: params.keyterms } : {}),
        },
      ),
      timeoutPromise,
    ]);

    if (error) {
      throw new Error(`Deepgram STT error: ${error.message}`);
    }

    const transcript =
      result?.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "";
    const durationSeconds = Math.ceil(result?.metadata?.duration ?? 0);

    return { transcript, durationSeconds };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
