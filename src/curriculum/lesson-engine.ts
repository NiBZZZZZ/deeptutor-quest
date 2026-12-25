import { createHash } from "node:crypto";
import type { Pool } from "pg";
import { z } from "zod";
import { resolveTrackBCard } from "@/curriculum/card-resolver";
import { fingerprintTrackACard } from "@/curriculum/fingerprint";
import { createRng, randInt } from "@/curriculum/generators/prng";
import {
  getAllSkillNodes,
  getAllTrackBCards,
  getTrackAGenerator,
} from "@/curriculum/registry";
import { isDevMemoryMode } from "@/lib/dev-store";
import { callGeminiLessonBlueprint, getCoachModel } from "@/lib/gemini";
import { sanitizePublicWidget } from "@/lib/widget-helpers";
import type { GradeBand, SkillNode, WidgetPayload } from "@/lib/types";
import type { NodeProgressState } from "@/session/state-machine";

export const LessonBlueprintSchema = z.object({
  big_idea: z.string().min(10).max(320),
  mental_model: z.string().min(6).max(260),
  when_to_use: z.string().min(6).max(220),
  common_trap: z.string().min(6).max(220),
});
export type LessonBlueprint = z.infer<typeof LessonBlueprintSchema>;

export interface TwinMicroCheck {
  prompt: string;
  choices: string[];
  correct_index: number;
  explanation: string;
}

export interface TwinWorkedExample {
  track: "A" | "B";
  card_seed: string;
  title?: string;
  passage?: string;
  prompt: string;
  widget?: WidgetPayload;
  steps: string[];
  final_answer: string;
  micro_check: TwinMicroCheck;
}

function shortHash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 12);
}

function curriculumHash(node: SkillNode): string {
  return shortHash(`${node.id}|${node.title}|${node.mission}|${node.vocab_hints.join(",")}`);
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randInt(rng, 0, i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Returns the first unmastered prerequisite/foundation skill node (1-hop) so
 * students who click "Teach Me" can build the foundation first automatically.
 */
export function resolveUnmasteredPrerequisite(
  node: SkillNode,
  progressMap: Map<string, NodeProgressState>,
): SkillNode | null {
  const candidates = [...(node.foundation_ids ?? []), ...node.prerequisite_ids];
  if (candidates.length === 0) return null;

  const allNodes = getAllSkillNodes();
  const nodeMap = new Map(allNodes.map((n) => [n.id, n]));
  const seen = new Set<string>();

  for (const id of candidates) {
    if (seen.has(id) || id === node.id) continue;
    seen.add(id);
    const target = nodeMap.get(id);
    if (!target) continue;
    const status = progressMap.get(id)?.status;
    if (status !== "mastered") {
      return target;
    }
  }
  return null;
}

function buildNumericDistractors(answer: string, rng: () => number): string[] {
  const num = Number(answer);
  if (Number.isFinite(num) && Number.isInteger(num)) {
    const candidates = new Set<number>();
    const deltas = [1, -1, 2, -2, 3, -3, Math.max(1, Math.abs(num))];
    for (const d of shuffleWithRng(deltas, rng)) {
      const val = num + d;
      if (val !== num) candidates.add(val);
      if (candidates.size >= 2) break;
    }
    return Array.from(candidates).slice(0, 2).map(String);
  }
  return ["Not enough info", "0"];
}

/**
 * Builds a 100% mathematically verified, non-spoiling twin worked example
 * using the deterministic Track A generator (or an alternate static Track B card).
 */
export function buildDeterministicTwinExample(params: {
  node: SkillNode;
  activeCardSeed?: string;
  tier?: 1 | 2 | 3;
}): TwinWorkedExample | null {
  const { node, activeCardSeed = "", tier = 1 } = params;

  if (node.track === "A") {
    const gen = getTrackAGenerator(node.id);
    if (!gen) return null;

    let activeFp: string | null = null;
    let activeAnswer: string | null = null;
    if (activeCardSeed && activeCardSeed.startsWith(`${node.id}:`)) {
      try {
        const activeOut = gen(activeCardSeed, tier);
        activeFp = fingerprintTrackACard(activeOut);
        activeAnswer = activeOut.answer.value;
      } catch {
        // Ignore if active card seed cannot be re-derived.
      }
    }

    const baseHash = shortHash(`${node.id}:${activeCardSeed}:twin`);
    let twin = gen(`teach:${node.id}:t${tier}:${baseHash}:0`, tier);
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const cand = gen(`teach:${node.id}:t${tier}:${baseHash}:${attempt}`, tier);
      const fp = fingerprintTrackACard(cand);
      if (
        (!activeFp || fp !== activeFp) &&
        (!activeAnswer || cand.answer.value !== activeAnswer)
      ) {
        twin = cand;
        break;
      }
    }

    const rng = createRng(twin.card_seed);
    const widget = sanitizePublicWidget(twin.widget);
    const rawChoices =
      "choices" in widget && Array.isArray(widget.choices) && widget.choices.length >= 2
        ? widget.choices.map(String)
        : null;

    let choices: string[];
    if (rawChoices && rawChoices.includes(twin.answer.value)) {
      choices = shuffleWithRng(rawChoices.slice(0, 4), rng);
      if (!choices.includes(twin.answer.value)) {
        choices[0] = twin.answer.value;
      }
    } else {
      const distractors = buildNumericDistractors(twin.answer.value, rng);
      choices = shuffleWithRng([twin.answer.value, ...distractors], rng);
    }

    const correctIndex = Math.max(0, choices.indexOf(twin.answer.value));
    const steps =
      twin.walkthrough_steps && twin.walkthrough_steps.length > 0
        ? twin.walkthrough_steps
        : [
            twin.static_hints.default,
            `Putting it together gives the final result: ${twin.answer.value}.`,
          ];

    return {
      track: "A",
      card_seed: twin.card_seed,
      prompt: twin.prompt,
      widget,
      steps,
      final_answer: twin.answer.value,
      micro_check: {
        prompt: "Using the steps above on this example, what final answer do we get?",
        choices,
        correct_index: correctIndex,
        explanation: steps[steps.length - 1] ?? `The answer is ${twin.answer.value}.`,
      },
    };
  }

  // Track B: pick an alternate static card as the worked example
  const cards = getAllTrackBCards().filter((c) => c.node_id === node.id);
  if (cards.length === 0) return null;
  const twin =
    cards.find((c) => c.card_seed !== activeCardSeed) ?? cards[0];
  const rng = createRng(`teach:${twin.card_seed}`);

  if (twin.correct_sentence_index !== undefined && twin.sentences.length >= 2) {
    const correctText = twin.sentences[twin.correct_sentence_index];
    const distractors = twin.sentences.filter((_, i) => i !== twin.correct_sentence_index);
    const picked = shuffleWithRng(distractors, rng).slice(0, 2);
    const choices = shuffleWithRng([correctText, ...picked], rng);
    return {
      track: "B",
      card_seed: twin.card_seed,
      title: twin.title,
      passage: twin.passage,
      prompt: twin.prompt,
      steps: [
        "First, read the question carefully to see what exact clue or flaw it asks for.",
        `Scan each sentence and test whether it directly proves or matches the question.`,
        `Best match: "${correctText}" — ${twin.why_clue ?? "it gives direct evidence from the text."}`,
      ],
      final_answer: correctText,
      micro_check: {
        prompt: "Which sentence best answers this example's question?",
        choices,
        correct_index: Math.max(0, choices.indexOf(correctText)),
        explanation: twin.why_clue ?? "This sentence directly supports the answer.",
      },
    };
  }

  const rubricNote =
    twin.rubric_digest ??
    twin.why_clue ??
    "A strong answer states a clear claim, explains why, and points to a specific detail.";
  const choices = shuffleWithRng(
    [
      "State a clear claim + reason + specific clue from the text",
      "Write one vague word without explaining why",
      "Copy a random sentence without answering the prompt",
    ],
    rng,
  );
  return {
    track: "B",
    card_seed: twin.card_seed,
    title: twin.title,
    passage: twin.passage,
    prompt: twin.prompt,
    steps: [
      "Step 1 (Claim): Answer the prompt clearly in your own words.",
      "Step 2 (Because): Explain the logical reason connecting your claim to the passage.",
      `Step 3 (Clue): What strong graders look for here — ${rubricNote}`,
    ],
    final_answer: "Claim + Reason + Specific Text Clue",
    micro_check: {
      prompt: "What makes a winning answer for this kind of question?",
      choices,
      correct_index: Math.max(
        0,
        choices.indexOf("State a clear claim + reason + specific clue from the text"),
      ),
      explanation: rubricNote,
    },
  };
}

/**
 * Builds a worked example directly on the exact active card so students can
 * choose "Teach me this question as an example" and then skip to a fresh one.
 */
export async function buildExactCardWorkedExample(params: {
  node: SkillNode;
  activeCardSeed: string;
  tier?: 1 | 2 | 3;
  pool: Pool | null;
}): Promise<TwinWorkedExample | null> {
  const { node, activeCardSeed, tier = 1, pool } = params;
  if (!activeCardSeed) return null;

  if (node.track === "A") {
    const gen = getTrackAGenerator(node.id);
    if (!gen) return null;

    let card;
    try {
      card = gen(activeCardSeed, tier);
    } catch {
      return null;
    }

    const rng = createRng(card.card_seed);
    const widget = sanitizePublicWidget(card.widget);
    const rawChoices =
      "choices" in widget && Array.isArray(widget.choices) && widget.choices.length >= 2
        ? widget.choices.map(String)
        : null;

    let choices: string[];
    if (rawChoices && rawChoices.includes(card.answer.value)) {
      choices = shuffleWithRng(rawChoices.slice(0, 4), rng);
      if (!choices.includes(card.answer.value)) {
        choices[0] = card.answer.value;
      }
    } else {
      const distractors = buildNumericDistractors(card.answer.value, rng);
      choices = shuffleWithRng([card.answer.value, ...distractors], rng);
    }

    const correctIndex = Math.max(0, choices.indexOf(card.answer.value));
    const steps =
      card.walkthrough_steps && card.walkthrough_steps.length > 0
        ? card.walkthrough_steps
        : [
            card.static_hints.default,
            `Putting it together gives the final result: ${card.answer.value}.`,
          ];

    return {
      track: "A",
      card_seed: card.card_seed,
      prompt: card.prompt,
      widget,
      steps,
      final_answer: card.answer.value,
      micro_check: {
        prompt: "Using the steps above on this question, what final answer do we get?",
        choices,
        correct_index: correctIndex,
        explanation: steps[steps.length - 1] ?? `The answer is ${card.answer.value}.`,
      },
    };
  }

  // Track B: resolve exact active card (registry or generated_cards)
  const resolved = await resolveTrackBCard(pool, node.id, activeCardSeed);
  if (resolved.status !== "ok") return null;
  const card = resolved.card;

  const rng = createRng(`teach:${card.card_seed}`);
  if (card.correct_sentence_index !== undefined && card.sentences.length >= 2) {
    const correctText = card.sentences[card.correct_sentence_index];
    const distractors = card.sentences.filter((_, i) => i !== card.correct_sentence_index);
    const picked = shuffleWithRng(distractors, rng).slice(0, 2);
    const choices = shuffleWithRng([correctText, ...picked], rng);
    return {
      track: "B",
      card_seed: card.card_seed,
      title: card.title,
      passage: card.passage,
      prompt: card.prompt,
      steps: [
        "First, read the question carefully to see what exact clue or flaw it asks for.",
        "Scan each sentence and test whether it directly proves or matches the question.",
        `Best match: "${correctText}" — ${card.why_clue ?? "it gives direct evidence from the text."}`,
      ],
      final_answer: correctText,
      micro_check: {
        prompt: "Which sentence best answers this question?",
        choices,
        correct_index: Math.max(0, choices.indexOf(correctText)),
        explanation: card.why_clue ?? "This sentence directly supports the answer.",
      },
    };
  }

  const rubricNote =
    card.rubric_digest ??
    card.why_clue ??
    "A strong answer states a clear claim, explains why, and points to a specific detail.";
  const choices = shuffleWithRng(
    [
      "State a clear claim + reason + specific clue from the text",
      "Write one vague word without explaining why",
      "Copy a random sentence without answering the prompt",
    ],
    rng,
  );
  return {
    track: "B",
    card_seed: card.card_seed,
    title: card.title,
    passage: card.passage,
    prompt: card.prompt,
    steps: [
      "Step 1 (Claim): Answer the prompt clearly in your own words.",
      "Step 2 (Because): Explain the logical reason connecting your claim to the passage.",
      `Step 3 (Clue): What strong graders look for here — ${rubricNote}`,
    ],
    final_answer: "Claim + Reason + Specific Text Clue",
    micro_check: {
      prompt: "What makes a winning answer for this kind of question?",
      choices,
      correct_index: Math.max(
        0,
        choices.indexOf("State a clear claim + reason + specific clue from the text"),
      ),
      explanation: rubricNote,
    },
  };
}

function buildFallbackBlueprint(node: SkillNode): LessonBlueprint {
  return {
    big_idea: node.mission,
    mental_model: `Break "${node.title}" into one small step at a time using its key ideas: ${node.vocab_hints.slice(0, 3).join(", ") || "careful checking"}.`,
    when_to_use: `Use this method whenever you see a "${node.title}" problem.`,
    common_trap: "Don't rush past the wording of the question—check what exact value or clue it asks for before locking in.",
  };
}

export async function getOrGenerateLessonBlueprint(params: {
  pool: Pool | null;
  node: SkillNode;
  gradeBand: GradeBand;
}): Promise<{ blueprint: LessonBlueprint; cached: boolean }> {
  const { pool, node, gradeBand } = params;
  const cHash = curriculumHash(node);

  if (pool && !isDevMemoryMode()) {
    try {
      const existing = await pool.query<{
        blueprint: unknown;
        curriculum_hash: string;
      }>(
        `SELECT blueprint, curriculum_hash
         FROM skill_lessons
         WHERE node_id = $1 AND grade_band = $2
         LIMIT 1`,
        [node.id, gradeBand],
      );
      const row = existing.rows[0];
      if (row && row.curriculum_hash === cHash) {
        const parsed = LessonBlueprintSchema.safeParse(row.blueprint);
        if (parsed.success) {
          return { blueprint: parsed.data, cached: true };
        }
      }
    } catch {
      // Fall through to generation or deterministic fallback
    }
  }

  if (!pool || isDevMemoryMode() || !process.env.GEMINI_API_KEY?.trim()) {
    return { blueprint: buildFallbackBlueprint(node), cached: false };
  }

  try {
    const tone =
      gradeBand === "g9-12"
        ? "high school student (concise, respectful, zero fluff)"
        : gradeBand === "g6-8"
          ? "middle school student (crisp, clear, mature)"
          : gradeBand === "g3-5"
            ? "9-11 year old (clear visual analogy, encouraging)"
            : "7-8 year old (short simple sentences, concrete everyday analogy)";

    const systemPrompt = [
      `You are an expert K-12 teacher writing a 15-second conceptual hook for a ${tone}.`,
      "Return ONLY JSON with keys: big_idea, mental_model, when_to_use, common_trap.",
      "Do NOT invent sample math problems or numbers—only explain the concept cleanly.",
      "Keep every field to 1-2 short sentences.",
    ].join("\n");

    const userPrompt = JSON.stringify({
      node_id: node.id,
      title: node.title,
      mission: node.mission,
      vocab_hints: node.vocab_hints,
      grade_band: gradeBand,
    });

    const res = await callGeminiLessonBlueprint({ systemPrompt, userPrompt });
    const cleaned = res.rawText.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
    const parsed = LessonBlueprintSchema.safeParse(JSON.parse(cleaned));
    if (parsed.success) {
      await pool
        .query(
          `INSERT INTO skill_lessons (node_id, grade_band, curriculum_hash, blueprint, model_used)
           VALUES ($1, $2, $3, $4::jsonb, $5)
           ON CONFLICT (node_id, grade_band) DO UPDATE
             SET curriculum_hash = EXCLUDED.curriculum_hash,
                 blueprint = EXCLUDED.blueprint,
                 model_used = EXCLUDED.model_used,
                 created_at = now()`,
          [
            node.id,
            gradeBand,
            cHash,
            JSON.stringify(parsed.data),
            res.model || getCoachModel(),
          ],
        )
        .catch(() => {});
      return { blueprint: parsed.data, cached: false };
    }
  } catch (err) {
    console.warn("[lesson-engine] blueprint fallback used:", err);
  }

  return { blueprint: buildFallbackBlueprint(node), cached: false };
}
