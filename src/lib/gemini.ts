import { GoogleGenAI, Type } from "@google/genai";
import {
  CoachTurnResultSchema,
  TrackBRubricResultSchema,
  type CoachTurnResult,
  type TrackBRubricResult,
} from "./types";

const LLM_TIMEOUT_MS = 12_000;
const MAX_CHILD_OUTPUT_TOKENS = 250;
const MAX_RUBRIC_OUTPUT_TOKENS = 380;

export function getCoachModel(): string {
  return process.env.GEMINI_COACH_MODEL?.trim() || "gemini-3.5-flash-lite";
}

function getRubricModel(): string {
  return process.env.GEMINI_RUBRIC_MODEL?.trim() || "gemini-3.8-flash";
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  return new GoogleGenAI({ apiKey });
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("LLM request timed out")), ms);
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export async function callGeminiCoach(params: {
  systemPrompt: string;
  userPrompt: string;
}): Promise<{ data: CoachTurnResult; inputTokens: number; outputTokens: number }> {
  const ai = getClient();
  const response = await withTimeout(
    ai.models.generateContent({
      model: getCoachModel(),
      contents: params.userPrompt,
      config: {
        systemInstruction: params.systemPrompt,
        maxOutputTokens: MAX_CHILD_OUTPUT_TOKENS,
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: {
              type: Type.STRING,
              enum: ["on_task", "off_topic", "give_me_answer"],
            },
            reply: { type: Type.STRING },
          },
          required: ["intent", "reply"],
        },
      },
    }),
    LLM_TIMEOUT_MS,
  );

  const rawText = response.text ?? "";
  const parsed = CoachTurnResultSchema.parse(JSON.parse(rawText));

  return {
    data: parsed,
    inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
  };
}

export async function callGeminiRubric(params: {
  systemPrompt: string;
  userPrompt: string;
}): Promise<{ data: TrackBRubricResult; inputTokens: number; outputTokens: number }> {
  const ai = getClient();
  const response = await withTimeout(
    ai.models.generateContent({
      model: getRubricModel(),
      contents: params.userPrompt,
      config: {
        systemInstruction: params.systemPrompt,
        maxOutputTokens: MAX_RUBRIC_OUTPUT_TOKENS,
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            has_claim: { type: Type.BOOLEAN },
            reason_supports_claim: { type: Type.BOOLEAN },
            cites_specific_detail: { type: Type.BOOLEAN },
            addresses_opposing_concern: { type: Type.BOOLEAN, nullable: true },
            matches_audience: { type: Type.BOOLEAN, nullable: true },
            names_source_flaw: { type: Type.BOOLEAN, nullable: true },
            coach_hint: { type: Type.STRING, nullable: true },
          },
          required: [
            "has_claim",
            "reason_supports_claim",
            "cites_specific_detail",
            "coach_hint",
          ],
        },
      },
    }),
    LLM_TIMEOUT_MS,
  );

  const rawText = response.text ?? "";
  const parsed = TrackBRubricResultSchema.parse(JSON.parse(rawText));

  return {
    data: parsed,
    inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
  };
}

export async function callGeminiCardBatch(params: {
  systemPrompt: string;
  userPrompt: string;
  responseSchema?: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<{
  rawText: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
}> {
  const ai = getClient();
  const model = getCoachModel();
  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: params.userPrompt,
      config: {
        systemInstruction: params.systemPrompt,
        maxOutputTokens: 2200,
        temperature: 0.7,
        responseMimeType: "application/json",
        ...(params.responseSchema ? { responseSchema: params.responseSchema } : {}),
      },
    }),
    params.timeoutMs ?? 8_000,
  );

  return {
    rawText: response.text ?? "",
    inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
    model,
  };
}

export async function callGeminiCardVerifier(params: {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
}): Promise<{
  rawText: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
}> {
  const ai = getClient();
  const model = getCoachModel();
  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: params.userPrompt,
      config: {
        systemInstruction: params.systemPrompt,
        maxOutputTokens: 140,
        temperature: 0.0,
        responseMimeType: "application/json",
      },
    }),
    params.timeoutMs ?? 5_000,
  );

  return {
    rawText: response.text ?? "",
    inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
    model,
  };
}

export async function callGeminiLessonBlueprint(params: {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
}): Promise<{
  rawText: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
}> {
  const ai = getClient();
  const model = getCoachModel();
  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: params.userPrompt,
      config: {
        systemInstruction: params.systemPrompt,
        maxOutputTokens: 350,
        temperature: 0.3,
        responseMimeType: "application/json",
      },
    }),
    params.timeoutMs ?? 6_000,
  );

  return {
    rawText: response.text ?? "",
    inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
    model,
  };
}

export async function callGeminiLessonQa(params: {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
}): Promise<{ data: CoachTurnResult; inputTokens: number; outputTokens: number }> {
  const ai = getClient();
  const response = await withTimeout(
    ai.models.generateContent({
      model: getCoachModel(),
      contents: params.userPrompt,
      config: {
        systemInstruction: params.systemPrompt,
        maxOutputTokens: 200,
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: {
              type: Type.STRING,
              enum: ["on_task", "off_topic", "give_me_answer"],
            },
            reply: { type: Type.STRING },
          },
          required: ["intent", "reply"],
        },
      },
    }),
    params.timeoutMs ?? 8_000,
  );

  const rawText = response.text ?? "";
  const parsed = CoachTurnResultSchema.parse(JSON.parse(rawText));

  return {
    data: parsed,
    inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
  };
}
