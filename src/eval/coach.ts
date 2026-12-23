import { callGeminiCoach } from "@/lib/gemini";
import type { CoachTurnResult, DiagnosticContext } from "@/lib/types";

const NEUTRAL_RETRY_FALLBACK: CoachTurnResult = {
  intent: "on_task",
  reply:
    "Let's pause and look closely at the active card clues. Try checking one step at a time and submit again.",
};

const ANSWER_LEAK_REDIRECT: CoachTurnResult = {
  intent: "on_task",
  reply:
    "Check the picture clues again and try breaking the problem into one smaller step before guessing.",
};

function escapesRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function leaksCanonicalAnswer(
  reply: string,
  canonicalAnswer: string,
): boolean {
  const trimmed = canonicalAnswer.trim();
  if (!trimmed) return false;
  const pattern = new RegExp(`\\b${escapesRegExp(trimmed)}\\b`, "i");
  return pattern.test(reply);
}

export async function runSocraticCoach(params: {
  prompt: string;
  childAnswer: string;
  canonicalAnswer: string;
  hintCount: 0 | 1 | 2;
  diagnostic: DiagnosticContext;
  errorCode: string | null;
}): Promise<{
  result: CoachTurnResult;
  inputTokens: number;
  outputTokens: number;
  usedFallback: boolean;
}> {
  const hintStage = params.hintCount === 0 ? "first_nudge" : "concrete_step";

  const systemPrompt = [
    "You are a concise, objective tutoring coach for a 7–8-year-old.",
    "Rules:",
    "- Never roleplay anime/game characters or act as a best friend.",
    "- Encourage effort and process, never praise wrong answers.",
    "- Never reveal the final answer during hints 1 or 2.",
    "- Match hint_stage:",
    "  - first_nudge: ask one gentle guiding question pointing at a clue.",
    "  - concrete_step: walk through the first concrete sub-step without revealing the final answer.",
    "- Classify intent as on_task, off_topic, or give_me_answer.",
    "- Keep reply under 2 short sentences.",
  ].join("\n");

  const userPrompt = JSON.stringify({
    hint_stage: hintStage,
    card_prompt: params.prompt,
    child_submission: params.childAnswer,
    verdict_error_code: params.errorCode,
    diagnostic: params.diagnostic,
  });

  try {
    const response = await callGeminiCoach({ systemPrompt, userPrompt });
    let result = response.data;
    if (
      params.hintCount < 2 &&
      leaksCanonicalAnswer(result.reply, params.canonicalAnswer)
    ) {
      result = ANSWER_LEAK_REDIRECT;
    }
    return {
      result,
      inputTokens: response.inputTokens,
      outputTokens: response.outputTokens,
      usedFallback: false,
    };
  } catch (err) {
    console.error("[gemini-coach-error]", err);
    return {
      result: NEUTRAL_RETRY_FALLBACK,
      inputTokens: 0,
      outputTokens: 0,
      usedFallback: true,
    };
  }
}
