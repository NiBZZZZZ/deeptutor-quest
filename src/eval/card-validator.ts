import { createHash } from "node:crypto";
import { z } from "zod";
import { callGeminiCardVerifier } from "@/lib/gemini";
import type { GradeBand, TrackBCard } from "@/lib/types";

const META_LEAK_RE = /\b(as an ai|here is your|correct answer is|option [a-d] is)\b/i;
const SAFETY_BLOCK_RE =
  /\b(kill|murder|suicide|self-harm|porn|sex|cocaine|heroin|meth|gunshot|bomb)\b/i;
const WEASEL_HEDGE_RE =
  /\b(many|some|most|experts|studies|up to|practically|virtually|leading|people believe|reportedly|almost|claimed|say|often|usually)\b/i;

const GRADE_WORD_BOUNDS: Record<GradeBand, { minWords: number; maxWords: number; maxWordsPerSent: number }> = {
  "g1-2": { minWords: 16, maxWords: 70, maxWordsPerSent: 18 },
  "g3-5": { minWords: 22, maxWords: 105, maxWordsPerSent: 26 },
  "g6-8": { minWords: 25, maxWords: 130, maxWordsPerSent: 34 },
  "g9-12": { minWords: 25, maxWords: 160, maxWordsPerSent: 46 },
};

const CandidateCardSchema = z.object({
  title: z.string().min(4).max(90),
  sentences: z.array(z.string().min(8).max(240)).min(3).max(5),
  prompt: z.string().min(10).max(260),
  correct_sentence_index: z.number().int().min(0).max(4).optional(),
  supported_by_log_index: z.array(z.number().int().min(0).max(5).nullable()).optional(),
  why_clue: z.string().min(10).max(280).optional(),
  rubric_digest: z.string().min(15).max(280).optional(),
  source_log: z.array(z.string().min(6).max(200)).min(3).max(5).optional(),
  statements: z
    .array(
      z.object({
        text: z.string().min(8).max(220),
        expected: z.enum(["FACT", "INFERENCE", "OPINION"]),
      }),
    )
    .length(3)
    .optional(),
  weasel_options: z.array(z.string().min(2).max(80)).length(4).optional(),
  correct_weasel_index: z.number().int().min(0).max(3).optional(),
  steelman_choices: z.array(z.string().min(8).max(200)).length(3).optional(),
  correct_steelman_index: z.number().int().min(0).max(2).optional(),
  audience_a: z.string().min(4).max(80).optional(),
  audience_b: z.string().min(4).max(80).optional(),
  left_pole: z.string().min(4).max(80).optional(),
  right_pole: z.string().min(4).max(80).optional(),
  if_stretch: z.string().min(6).max(160).optional(),
  vocab_hints: z.array(z.string().min(1).max(40)).max(8).optional(),
});

export type ValidatedCardMeta = {
  card: TrackBCard;
  titleHash: string;
  contentHash: string;
};

function normText(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

export function sha256Hex(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export function titleHashFor(title: string): string {
  return sha256Hex(normText(title)).slice(0, 24);
}

function tokenSet(s: string): Set<string> {
  return new Set(
    normText(s)
      .split(" ")
      .filter((t) => t.length >= 3),
  );
}

function jaccardTrigrams(a: string, b: string): number {
  const mk = (s: string): Set<string> => {
    const clean = normText(s);
    const out = new Set<string>();
    for (let i = 0; i <= clean.length - 3; i += 1) {
      out.add(clean.slice(i, i + 3));
    }
    return out;
  };
  const sa = mk(a);
  const sb = mk(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let inter = 0;
  for (const x of sa) {
    if (sb.has(x)) inter += 1;
  }
  return inter / (sa.size + sb.size - inter);
}

export function validateGeneratedTrackBCard(
  rawCandidate: unknown,
  opts: {
    nodeId: string;
    cardSeed: string;
    rung: 1 | 2 | 3;
    cardMode?: TrackBCard["card_mode"];
    gradeBand: GradeBand;
    existingHashes?: Set<string>;
    existingTitles?: string[];
  },
): { ok: true; value: ValidatedCardMeta } | { ok: false; reason: string } {
  const parsed = CandidateCardSchema.safeParse(rawCandidate);
  if (!parsed.success) {
    return { ok: false, reason: `schema_invalid: ${parsed.error.issues[0]?.message ?? "bad"}` };
  }
  const c = parsed.data;
  const sentences = c.sentences.map((s) => s.trim());
  const passage = sentences.join(" ");
  const combinedText = `${c.title} ${passage} ${c.prompt}`;

  if (META_LEAK_RE.test(combinedText)) {
    return { ok: false, reason: "meta_leak_detected" };
  }
  if (SAFETY_BLOCK_RE.test(combinedText)) {
    return { ok: false, reason: "safety_blocklist" };
  }

  // Distinct sentences ending in punctuation
  const uniqueSentences = new Set(sentences.map(normText));
  if (uniqueSentences.size !== sentences.length) {
    return { ok: false, reason: "duplicate_sentences" };
  }
  for (const s of sentences) {
    if (!/[.!?]$/.test(s)) {
      return { ok: false, reason: "sentence_missing_punctuation" };
    }
  }

  // Grade-band word bounds
  const bounds = GRADE_WORD_BOUNDS[opts.gradeBand];
  const wordCount = passage.split(/\s+/).filter(Boolean).length;
  if (wordCount < bounds.minWords || wordCount > bounds.maxWords) {
    return { ok: false, reason: `word_count_out_of_bounds:${wordCount}` };
  }
  for (const s of sentences) {
    const sw = s.split(/\s+/).filter(Boolean).length;
    if (sw > bounds.maxWordsPerSent) {
      return { ok: false, reason: `sentence_too_long:${sw}` };
    }
  }

  // Dedup
  const tHash = titleHashFor(c.title);
  const cHash = sha256Hex(`${normText(c.title)}|${normText(passage)}`);
  if (opts.existingHashes?.has(cHash) || opts.existingHashes?.has(tHash)) {
    return { ok: false, reason: "duplicate_hash" };
  }
  for (const prevTitle of opts.existingTitles ?? []) {
    if (jaccardTrigrams(c.title, prevTitle) > 0.65) {
      return { ok: false, reason: "duplicate_title_similar" };
    }
  }

  const mode = opts.cardMode;
  if (mode === "source_check") {
    if (!c.source_log || c.source_log.length < 3) {
      return { ok: false, reason: "missing_source_log" };
    }
    if (
      c.correct_sentence_index === undefined ||
      c.correct_sentence_index < 0 ||
      c.correct_sentence_index >= sentences.length
    ) {
      return { ok: false, reason: "invalid_correct_sentence_index" };
    }
    if (!c.supported_by_log_index || c.supported_by_log_index.length !== sentences.length) {
      return { ok: false, reason: "source_check_missing_or_wrong_length_log_index" };
    }
    for (const v of c.supported_by_log_index) {
      if (v !== null && (v < 0 || v >= c.source_log.length)) {
        return { ok: false, reason: "source_check_log_index_out_of_bounds" };
      }
    }
    const nulls = c.supported_by_log_index
      .map((v, i) => (v === null ? i : -1))
      .filter((i) => i >= 0);
    if (nulls.length !== 1 || nulls[0] !== c.correct_sentence_index) {
      return { ok: false, reason: "source_check_null_mapping_mismatch" };
    }
    const targetSent = normText(sentences[c.correct_sentence_index]);
    if (c.source_log.some((entry) => jaccardTrigrams(targetSent, entry) > 0.85)) {
      return { ok: false, reason: "hallucinated_sentence_matches_source_log" };
    }
  } else if (mode === "tap_sentence" || (!mode && opts.rung === 1)) {
    if (
      c.correct_sentence_index === undefined ||
      c.correct_sentence_index < 0 ||
      c.correct_sentence_index >= sentences.length
    ) {
      return { ok: false, reason: "invalid_correct_sentence_index" };
    }
    if (!c.why_clue) {
      return { ok: false, reason: "missing_why_clue" };
    }
    const pTokens = tokenSet(c.prompt);
    const sTokens = tokenSet(sentences[c.correct_sentence_index]);
    if (pTokens.size > 0 && sTokens.size > 0) {
      let overlap = 0;
      for (const t of pTokens) {
        if (sTokens.has(t)) overlap += 1;
      }
      if (overlap / pTokens.size >= 0.7) {
        return { ok: false, reason: "prompt_copies_answer_sentence" };
      }
    }
  } else if (mode === "weasel_xray") {
    if (!c.weasel_options || c.correct_weasel_index === undefined) {
      return { ok: false, reason: "missing_weasel_options" };
    }
    const optsLower = c.weasel_options.map((o) => o.trim().toLowerCase());
    if (new Set(optsLower).size !== 4) {
      return { ok: false, reason: "duplicate_weasel_options" };
    }
    const passageLower = passage.toLowerCase();
    for (let i = 0; i < optsLower.length; i += 1) {
      if (!passageLower.includes(optsLower[i])) {
        return { ok: false, reason: `weasel_option_not_in_passage:${optsLower[i]}` };
      }
      for (let j = 0; j < optsLower.length; j += 1) {
        if (i !== j && optsLower[j].includes(optsLower[i])) {
          return { ok: false, reason: "weasel_option_substring_overlap" };
        }
      }
    }
    if (!WEASEL_HEDGE_RE.test(optsLower[c.correct_weasel_index])) {
      return { ok: false, reason: "target_missing_weasel_hedge" };
    }
  } else if (mode === "stamp_sort") {
    if (!c.statements || c.statements.length !== 3) {
      return { ok: false, reason: "stamp_sort_requires_3_statements" };
    }
    const labels = new Set(c.statements.map((s) => s.expected));
    if (labels.size !== 3) {
      return { ok: false, reason: "stamp_sort_requires_all_3_labels" };
    }
  } else if (mode === "debate_spar") {
    if (!c.steelman_choices || c.correct_steelman_index === undefined) {
      return { ok: false, reason: "missing_steelman_choices" };
    }
    if (new Set(c.steelman_choices.map(normText)).size !== 3) {
      return { ok: false, reason: "duplicate_steelman_choices" };
    }
  } else if (mode === "audience_shift") {
    if (!c.audience_a || !c.audience_b) {
      return { ok: false, reason: "missing_audiences" };
    }
  } else if (mode === "concept_line") {
    if (!c.left_pole || !c.right_pole || !c.if_stretch) {
      return { ok: false, reason: "missing_concept_line_fields" };
    }
  }
  if (
    opts.rung >= 2 &&
    mode !== "source_check" &&
    mode !== "tap_sentence" &&
    mode !== "weasel_xray" &&
    mode !== "stamp_sort"
  ) {
    if (!c.rubric_digest || c.rubric_digest.length < 15) {
      return { ok: false, reason: "missing_rubric_digest" };
    }
  }

  const card: TrackBCard = {
    node_id: opts.nodeId,
    card_seed: opts.cardSeed,
    rung: opts.rung,
    title: c.title.trim(),
    passage,
    sentences,
    prompt: c.prompt.trim(),
    ...(c.correct_sentence_index !== undefined
      ? { correct_sentence_index: c.correct_sentence_index }
      : {}),
    ...(c.why_clue ? { why_clue: c.why_clue.trim() } : {}),
    ...(mode ? { card_mode: mode } : {}),
    ...(c.rubric_digest ? { rubric_digest: c.rubric_digest.trim() } : {}),
    ...(c.source_log ? { source_log: c.source_log.map((s) => s.trim()) } : {}),
    ...(c.statements
      ? {
          statements: c.statements.map((st) => ({
            text: st.text.trim(),
            expected: st.expected,
          })),
        }
      : {}),
    ...(c.weasel_options
      ? { weasel_options: c.weasel_options.map((o) => o.trim()) }
      : {}),
    ...(c.correct_weasel_index !== undefined
      ? { correct_weasel_index: c.correct_weasel_index }
      : {}),
    ...(c.steelman_choices
      ? { steelman_choices: c.steelman_choices.map((o) => o.trim()) }
      : {}),
    ...(c.correct_steelman_index !== undefined
      ? { correct_steelman_index: c.correct_steelman_index }
      : {}),
    ...(c.audience_a ? { audience_a: c.audience_a.trim() } : {}),
    ...(c.audience_b ? { audience_b: c.audience_b.trim() } : {}),
    ...(c.left_pole ? { left_pole: c.left_pole.trim() } : {}),
    ...(c.right_pole ? { right_pole: c.right_pole.trim() } : {}),
    ...(c.if_stretch ? { if_stretch: c.if_stretch.trim() } : {}),
    vocab_hints: (c.vocab_hints ?? []).map((v) => v.trim()).filter(Boolean),
  };

  return {
    ok: true,
    value: {
      card,
      titleHash: tHash,
      contentHash: cHash,
    },
  };
}

/**
 * Strictly separates public card fields (safe for client responses)
 * from server-only grading fields using an explicit allowlist.
 */
export function splitPublicAndGradingPayload(card: TrackBCard): {
  public_payload: Record<string, unknown>;
  grading_payload: Record<string, unknown>;
} {
  const public_payload: Record<string, unknown> = {
    node_id: card.node_id,
    card_seed: card.card_seed,
    rung: card.rung,
    title: card.title,
    passage: card.passage,
    sentences: card.sentences,
    prompt: card.prompt,
    vocab_hints: card.vocab_hints,
    ...(card.card_mode ? { card_mode: card.card_mode } : {}),
    ...(card.source_log ? { source_log: card.source_log } : {}),
    ...(card.statements
      ? { statements: card.statements.map(({ text }) => ({ text })) }
      : {}),
    ...(card.weasel_options ? { weasel_options: card.weasel_options } : {}),
    ...(card.steelman_choices ? { steelman_choices: card.steelman_choices } : {}),
    ...(card.audience_a ? { audience_a: card.audience_a } : {}),
    ...(card.audience_b ? { audience_b: card.audience_b } : {}),
    ...(card.left_pole ? { left_pole: card.left_pole } : {}),
    ...(card.right_pole ? { right_pole: card.right_pole } : {}),
    ...(card.if_stretch ? { if_stretch: card.if_stretch } : {}),
  };

  const grading_payload: Record<string, unknown> = {
    ...(card.correct_sentence_index !== undefined
      ? { correct_sentence_index: card.correct_sentence_index }
      : {}),
    ...(card.correct_weasel_index !== undefined
      ? { correct_weasel_index: card.correct_weasel_index }
      : {}),
    ...(card.correct_steelman_index !== undefined
      ? { correct_steelman_index: card.correct_steelman_index }
      : {}),
    ...(card.why_clue ? { why_clue: card.why_clue } : {}),
    ...(card.rubric_digest ? { rubric_digest: card.rubric_digest } : {}),
    ...(card.statements
      ? { expected_stamps: card.statements.map((s) => s.expected) }
      : {}),
  };

  return { public_payload, grading_payload };
}

/**
 * Reconstructs a full authoritative TrackBCard from split Postgres columns.
 */
export function mergePublicAndGradingPayload(
  publicPayload: Record<string, unknown>,
  gradingPayload: Record<string, unknown>,
): TrackBCard {
  const pubStatements = Array.isArray(publicPayload.statements)
    ? (publicPayload.statements as Array<{ text: string }>)
    : undefined;
  const expectedStamps = Array.isArray(gradingPayload.expected_stamps)
    ? (gradingPayload.expected_stamps as Array<"FACT" | "INFERENCE" | "OPINION">)
    : undefined;

  const mergedStatements =
    pubStatements && expectedStamps && pubStatements.length === expectedStamps.length
      ? pubStatements.map((s, i) => ({
          text: s.text,
          expected: expectedStamps[i],
        }))
      : undefined;

  return {
    ...(publicPayload as unknown as TrackBCard),
    ...(gradingPayload.correct_sentence_index !== undefined
      ? { correct_sentence_index: Number(gradingPayload.correct_sentence_index) }
      : {}),
    ...(gradingPayload.correct_weasel_index !== undefined
      ? { correct_weasel_index: Number(gradingPayload.correct_weasel_index) }
      : {}),
    ...(gradingPayload.correct_steelman_index !== undefined
      ? { correct_steelman_index: Number(gradingPayload.correct_steelman_index) }
      : {}),
    ...(typeof gradingPayload.why_clue === "string"
      ? { why_clue: gradingPayload.why_clue }
      : {}),
    ...(typeof gradingPayload.rubric_digest === "string"
      ? { rubric_digest: gradingPayload.rubric_digest }
      : {}),
    ...(mergedStatements ? { statements: mergedStatements } : {}),
  };
}

/**
 * Stage 2: Blind self-consistency verifier for deterministic Track B cards.
 * Passes ONLY public_payload (no answer keys) and rejects ambiguous cards.
 */
export async function verifyCardBlindly(params: {
  cardMode: TrackBCard["card_mode"];
  publicPayload: Record<string, unknown>;
  gradingPayload: Record<string, unknown>;
}): Promise<{ ok: boolean; inputTokens: number; outputTokens: number }> {
  const { cardMode, publicPayload, gradingPayload } = params;
  if (
    cardMode !== "source_check" &&
    cardMode !== "tap_sentence" &&
    cardMode !== "weasel_xray" &&
    cardMode !== "stamp_sort"
  ) {
    return { ok: true, inputTokens: 0, outputTokens: 0 };
  }

  let systemPrompt = "";
  if (cardMode === "source_check") {
    systemPrompt =
      'You are a strict fact-checker. Given source_log and sentences (0-indexed), output JSON {"unsupported_indices":[...]}. List ONLY sentences that contradict or invent facts not supported by source_log.';
  } else if (cardMode === "tap_sentence") {
    systemPrompt =
      'You are a strict reading verifier. Given sentences (0-indexed) and prompt, output JSON {"best_index": number, "second_plausible_index": number | null}. Use null if only one sentence clearly answers the prompt.';
  } else if (cardMode === "weasel_xray") {
    systemPrompt =
      'You are a strict rhetoric verifier. Given passage and weasel_options (0-indexed), output JSON {"best_index": number, "second_plausible_index": number | null}. Identify the single vague/weasel phrase.';
  } else {
    systemPrompt =
      'You are a strict classifier. Label each of the 3 statements as FACT, INFERENCE, or OPINION. Output JSON {"labels":["...","...","..."]}.';
  }

  const res = await callGeminiCardVerifier({
    systemPrompt,
    userPrompt: JSON.stringify(publicPayload),
    timeoutMs: 5_000,
  });

  try {
    const parsed = JSON.parse(res.rawText) as Record<string, unknown>;
    if (cardMode === "source_check") {
      const idx = Array.isArray(parsed.unsupported_indices)
        ? (parsed.unsupported_indices as number[])
        : [];
      return {
        ok:
          idx.length === 1 &&
          idx[0] === Number(gradingPayload.correct_sentence_index),
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
      };
    }
    if (cardMode === "tap_sentence") {
      return {
        ok:
          parsed.best_index === Number(gradingPayload.correct_sentence_index) &&
          (parsed.second_plausible_index === null ||
            parsed.second_plausible_index === undefined),
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
      };
    }
    if (cardMode === "weasel_xray") {
      return {
        ok:
          parsed.best_index === Number(gradingPayload.correct_weasel_index) &&
          (parsed.second_plausible_index === null ||
            parsed.second_plausible_index === undefined),
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
      };
    }
    // stamp_sort
    const labels = Array.isArray(parsed.labels) ? (parsed.labels as string[]) : [];
    const expected = Array.isArray(gradingPayload.expected_stamps)
      ? (gradingPayload.expected_stamps as string[])
      : [];
    return {
      ok:
        labels.length === 3 &&
        expected.length === 3 &&
        labels.every((l, i) => l.toUpperCase() === expected[i].toUpperCase()),
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
    };
  } catch {
    return { ok: false, inputTokens: res.inputTokens, outputTokens: res.outputTokens };
  }
}
