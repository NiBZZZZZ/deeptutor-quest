import { callGeminiRubric } from "@/lib/gemini";
import type { TrackBRubricResult } from "@/lib/types";

export async function gradeTrackBRubric(params: {
  passage: string;
  prompt: string;
  childResponse: string;
}): Promise<{
  result: TrackBRubricResult;
  inputTokens: number;
  outputTokens: number;
  usedFallback: boolean;
}> {
  const systemPrompt = [
    "Grade a 7–8-year-old's short reasoning response using three booleans.",
    "Never penalize phonetic spelling, capitalization, punctuation, or dictated run-on sentences.",
    "Few-shot calibration:",
    "- 'he shud brng the battry becuz his lite is blynking' -> has_claim: true, reason_supports_claim: true, cites_specific_detail: true",
    "- 'the battry' -> has_claim: true, reason_supports_claim: false, cites_specific_detail: false",
    "Return JSON: { has_claim, reason_supports_claim, cites_specific_detail, coach_hint }.",
  ].join("\n");

  const userPrompt = JSON.stringify({
    passage: params.passage,
    prompt: params.prompt,
    child_response: params.childResponse,
  });

  try {
    const response = await callGeminiRubric({ systemPrompt, userPrompt });
    return {
      result: response.data,
      inputTokens: response.inputTokens,
      outputTokens: response.outputTokens,
      usedFallback: false,
    };
  } catch (err) {
    console.error("[gemini-rubric-error]", err);
    return {
      result: {
        has_claim: false,
        reason_supports_claim: false,
        cites_specific_detail: false,
        coach_hint:
          "We could not check your response right now. Please try sending it again.",
      },
      inputTokens: 0,
      outputTokens: 0,
      usedFallback: true,
    };
  }
}
