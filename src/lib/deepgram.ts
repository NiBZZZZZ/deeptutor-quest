import { createClient } from "@deepgram/sdk";

const STT_TIMEOUT_MS = 10_000;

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
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), STT_TIMEOUT_MS);

  try {
    const { result, error } = await deepgram.listen.prerecorded.transcribeFile(
      params.audioBuffer,
      {
        model: "nova-3",
        smart_format: true,
        mip_opt_out: true,
        mimetype: params.mimeType || "audio/webm",
        ...(params.keyterms.length > 0 ? { keyterm: params.keyterms } : {}),
      },
    );

    if (error) {
      throw new Error(`Deepgram STT error: ${error.message}`);
    }

    const transcript =
      result?.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "";
    const durationSeconds = Math.ceil(result?.metadata?.duration ?? 0);

    return { transcript, durationSeconds };
  } finally {
    clearTimeout(timer);
  }
}
