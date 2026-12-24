import { describe, expect, it } from "vitest";
import { estimateTtsCostCents, synthesizeWithDeepgram } from "@/lib/deepgram";

describe("deepgram TTS helpers", () => {
  it("estimates TTS cost conservatively at ~$0.03 per 1,000 chars", () => {
    expect(estimateTtsCostCents(50)).toBe(1);
    expect(estimateTtsCostCents(500)).toBe(2);
    expect(estimateTtsCostCents(1000)).toBe(3);
    expect(estimateTtsCostCents(1500)).toBe(5);
  });

  it("throws cleanly when DEEPGRAM_API_KEY is unset", async () => {
    const prev = process.env.DEEPGRAM_API_KEY;
    delete process.env.DEEPGRAM_API_KEY;
    try {
      await expect(
        synthesizeWithDeepgram({ text: "Hello world" }),
      ).rejects.toThrow("DEEPGRAM_API_KEY is not configured");
    } finally {
      if (prev !== undefined) process.env.DEEPGRAM_API_KEY = prev;
    }
  });
});
