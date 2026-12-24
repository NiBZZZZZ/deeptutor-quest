import { callGeminiCoach } from "@/lib/gemini";
import {
  ageBandToGradeBand,
  type AgeBand,
  type CoachTurnResult,
  type DiagnosticContext,
  type GradeBand,
} from "@/lib/types";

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

const ONES_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
] as const;

const TENS_WORDS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
] as const;

const FRAME_ONLY_CHOICE_WORDS = new Set([
  "both",
  "all",
  "some",
  "none",
  "yes",
  "no",
  "possible",
  "impossible",
  "guaranteed",
  "must be",
  "cannot be",
  "can't tell",
]);

function escapesRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function numberToWordPattern(n: number): string | null {
  if (!Number.isInteger(n) || n < 0 || n > 999) return null;
  if (n < 20) return ONES_WORDS[n];
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    if (ones === 0) return TENS_WORDS[tens];
    return `${TENS_WORDS[tens]}[\\s-]+${ONES_WORDS[ones]}`;
  }
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  const prefix = `${ONES_WORDS[hundreds]}\\s+hundred`;
  if (rem === 0) return prefix;
  const remPat = numberToWordPattern(rem);
  return remPat ? `${prefix}(?:\\s+and)?\\s+${remPat}` : prefix;
}

function matchesAnswerFrame(reply: string, valuePattern: string): boolean {
  const frameRe = new RegExp(
    `(?:\\b(?:the\\s+)?answer\\s+is|\\bpick|\\bchoose|\\bselect|\\bequals|=)\\s*[:\\-]?\\s*["']?${valuePattern}["']?(?:\\b|$)`,
    "i",
  );
  return frameRe.test(reply);
}

export function leaksCanonicalAnswer(
  reply: string,
  canonicalAnswer: string,
): boolean {
  const trimmed = canonicalAnswer.trim();
  if (!trimmed) return false;

  const lower = trimmed.toLowerCase();
  const singleDigitMatch = /^(-?)(\d)$/.exec(trimmed);
  const multiDigitMatch = /^(-?)(\d{2,3})$/.exec(trimmed);

  // Common English choice words and single-digit numbers 0..9 only block inside an explicit answer frame.
  if (FRAME_ONLY_CHOICE_WORDS.has(lower)) {
    return matchesAnswerFrame(reply, escapesRegExp(trimmed));
  }

  if (singleDigitMatch) {
    const isNeg = singleDigitMatch[1] === "-";
    const digit = Number(singleDigitMatch[2]);
    if (matchesAnswerFrame(reply, escapesRegExp(trimmed))) return true;
    const wordPat = numberToWordPattern(digit);
    if (wordPat) {
      const fullWordPat =
        isNeg && digit > 0 ? `(?:negative|minus)\\s+${wordPat}` : wordPat;
      if (matchesAnswerFrame(reply, fullWordPat)) return true;
    }
    return false;
  }

  const exactPattern = new RegExp(
    `(?<![A-Za-z0-9])${escapesRegExp(trimmed)}(?![A-Za-z0-9])`,
    "i",
  );
  if (exactPattern.test(reply)) return true;

  // Catch spelled-out English numbers for multi-digit integers 10..999 (and negative equivalents).
  if (multiDigitMatch) {
    const isNeg = multiDigitMatch[1] === "-";
    const absVal = Number(multiDigitMatch[2]);
    const wordPat = numberToWordPattern(absVal);
    if (wordPat) {
      if (isNeg && absVal > 0) {
        const negRe = new RegExp(`\\b(?:negative|minus)\\s+${wordPat}\\b`, "i");
        if (negRe.test(reply)) return true;
      } else {
        const wordRe = new RegExp(`\\b${wordPat}\\b`, "i");
        if (wordRe.test(reply)) return true;
      }
    }
  }

  // Catch equivalent fractions (e.g. "2/4", "3/6", "4/8" when canonical is "1/2").
  const fracMatch = /^(-?\d+)\s*\/\s*(\d+)$/.exec(trimmed);
  if (fracMatch) {
    const cn = Number(fracMatch[1]);
    const cd = Number(fracMatch[2]);
    if (cd > 0) {
      const replyFracRe = /(?<!\d)(-?\d+)\s*\/\s*(\d+)(?!\d)/g;
      let match: RegExpExecArray | null;
      while ((match = replyFracRe.exec(reply)) !== null) {
        const fn = Number(match[1]);
        const fd = Number(match[2]);
        if (fd > 0 && fn * cd === cn * fd) {
          return true;
        }
      }
    }
  }

  return false;
}

function getCoachToneLine(gradeBand: GradeBand): string {
  if (gradeBand === "g9-12") {
    return "You are a concise Socratic seminar tutor for a high school student (grades 9–12). Ask sharp, respectful questions without fluff.";
  }
  if (gradeBand === "g6-8") {
    return "You are a crisp peer mentor for a middle school student (grades 6–8). Be direct, analytical, and encouraging without sounding babyish.";
  }
  if (gradeBand === "g3-5") {
    return "You are a friendly, objective tutoring coach for a 9–11-year-old. Use clear analytical vocabulary and never sound babyish.";
  }
  return "You are a warm, concise tutoring coach for a 7–8-year-old. Use short, clear sentences.";
}

export async function runSocraticCoach(params: {
  prompt: string;
  childAnswer: string;
  canonicalAnswer: string;
  hintCount: 0 | 1 | 2;
  diagnostic: DiagnosticContext;
  errorCode: string | null;
  ageBand?: AgeBand;
  gradeBand?: GradeBand;
}): Promise<{
  result: CoachTurnResult;
  inputTokens: number;
  outputTokens: number;
  usedFallback: boolean;
}> {
  const hintStage = params.hintCount === 0 ? "first_nudge" : "concrete_step";
  const ageBand: AgeBand = params.ageBand ?? "7-8";
  const gradeBand: GradeBand = params.gradeBand ?? ageBandToGradeBand(ageBand);
  const toneLine = getCoachToneLine(gradeBand);

  const systemPrompt = [
    toneLine,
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
    grade_band: gradeBand,
    age_band: ageBand,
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

export async function runDebateChallenger(params: {
  topicPrompt: string;
  childClaim: string;
  round: 1 | 2;
  ageBand?: AgeBand;
  gradeBand?: GradeBand;
  priorObjection?: string;
}): Promise<{
  intent: CoachTurnResult["intent"];
  reply: string;
  inputTokens: number;
  outputTokens: number;
  usedFallback: boolean;
}> {
  const ageBand: AgeBand = params.ageBand ?? "7-8";
  const audienceLine =
    ageBand === "9-11"
      ? "Speak to a 9–11-year-old using crisp, direct analytical phrasing (never babyish)."
      : "Speak to a 7–8-year-old using clear, everyday words.";

  const systemPrompt = [
    "You are a calm, objective Devil's Advocate debate challenger.",
    audienceLine,
    "Rules:",
    "- Write exactly ONE short sentence raising one fair practical objection (cost, edge case, fairness, or unintended effect).",
    "- Zero character roleplay. Do not pretend to be a friend or fictional character.",
    "- Never praise wrong facts or agree prematurely.",
    "- Child safety: never ask personal questions, never shame or insult the child, and never mention violence, scary scenarios, or adult topics.",
    "- Set intent to 'on_task' unless the child is off topic or asking you to write the answer.",
    params.round === 2
      ? "- Build on the prior objection with a sharper follow-up edge case."
      : "- Raise the strongest simple practical counterpoint to the claim.",
  ].join("\n");

  const userPrompt = JSON.stringify({
    topic_prompt: params.topicPrompt,
    child_claim: params.childClaim,
    round: params.round,
    age_band: ageBand,
    prior_objection: params.priorObjection ?? null,
  });

  try {
    const response = await callGeminiCoach({ systemPrompt, userPrompt });
    return {
      intent: response.data.intent,
      reply: response.data.reply,
      inputTokens: response.inputTokens,
      outputTokens: response.outputTokens,
      usedFallback: false,
    };
  } catch (err) {
    console.error("[gemini-debate-error]", err);
    const fallbackReply =
      params.round === 1
        ? "What would happen if this plan cost more or did not work fairly for everyone?"
        : "What is one edge case or unintended effect someone might still push back on?";
    return {
      intent: "on_task",
      reply: fallbackReply,
      inputTokens: 0,
      outputTokens: 0,
      usedFallback: true,
    };
  }
}
