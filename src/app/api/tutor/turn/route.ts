import { NextRequest, NextResponse } from "next/server";
import { requirePairedChild } from "@/admin/auth";
import {
  checkSlidingWindowRateLimit,
  commitBucketBudget,
  reserveBucketBudget,
} from "@/admin/caps";
import { resolveTrackBCard } from "@/curriculum/card-resolver";
import {
  fingerprintTrackACard,
  fingerprintTrackBCard,
} from "@/curriculum/fingerprint";
import {
  getAllSkillNodes,
  getAllTrackBCards,
  getTrackAGenerator,
  getTrackBCardFromRegistry,
} from "@/curriculum/registry";
import { generateRookieBotCard } from "@/curriculum/generators/rookie-bot";
import { classifyCardAntiGuessPolicy } from "@/eval/anti-guess";
import { runDebateChallenger, runSocraticCoach } from "@/eval/coach";
import { evaluateDeterministic } from "@/eval/deterministic";
import { gradeTrackBRubric } from "@/eval/rubric";
import { getPool } from "@/lib/db";
import {
  getDefaultNodeProgress,
  getDevStore,
  isDevMemoryMode,
  serializeQuestMap,
} from "@/lib/dev-store";
import {
  addChildXp,
  getChildProfile,
  loadChildProgressMap,
  saveNodeProgress,
} from "@/lib/progress-db";
import { buildQuestMapView } from "@/session/quest-map";
import { XP_ASSISTED, XP_BOSS_DEFEAT, XP_FIRST_TRY } from "@/session/ranks";
import {
  applyCardOutcome,
  computeArcPhase,
  computeNextReviewAt,
  isBossStageDue,
  isReviewDue,
  type NodeProgressState,
} from "@/session/state-machine";
import {
  ErrorCodeSchema,
  TutorTurnRequestSchema,
  type AgeBand,
  type DiagnosticContext,
  type ErrorCode,
  type GeneratorOutput,
  type GradeBand,
  type SkillNode,
  type TrackBCard,
  type TrackBRubricResult,
} from "@/lib/types";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseRookieErrorFromSeed(cardSeed: string): ErrorCode | null {
  const match = cardSeed.match(/:rk-([a-z_]+):/);
  if (!match || match[1] === "default") return null;
  const parsed = ErrorCodeSchema.safeParse(match[1]);
  return parsed.success ? parsed.data : null;
}

function getRubricErrorCode(result: TrackBRubricResult): ErrorCode | null {
  if (!result.has_claim) return "missing_claim";
  if (!result.reason_supports_claim) return "weak_reason";
  if (!result.cites_specific_detail) return "missing_evidence";
  if (result.addresses_opposing_concern === false) return "weak_reason";
  if (result.matches_audience === false) return "weak_reason";
  if (result.names_source_flaw === false) return "missing_evidence";
  return null;
}

const XP_ROOKIE_TEACH = 20;
const XP_RECHARGE = 15;
const XP_MASTERED_REVIEW = 2;

function computeConfidenceBonus(
  confidence: 1 | 2 | 3 | undefined,
  isCorrect: boolean,
  allowHonestRadar: boolean,
): { bonusXp: number; calibrationNote: string | null } {
  if (confidence === 3 && isCorrect) {
    return { bonusXp: 3, calibrationNote: "Locked in!" };
  }
  if (confidence === 1 && !isCorrect && allowHonestRadar) {
    return { bonusXp: 2, calibrationNote: "Honest Radar!" };
  }
  return { bonusXp: 0, calibrationNote: null };
}

function computeBaseXp(params: {
  isCorrect: boolean;
  isTeachRookie: boolean;
  isBossAttempt: boolean;
  bossShieldIndex?: 1 | 2 | 3;
  isRecharge: boolean;
  wasAlreadyMastered: boolean;
  hintCount: 0 | 1 | 2;
}): number {
  if (!params.isCorrect) return 0;
  if (params.isRecharge) return XP_RECHARGE;
  if (params.wasAlreadyMastered) return XP_MASTERED_REVIEW;
  if (params.isTeachRookie) return XP_ROOKIE_TEACH;
  if (params.isBossAttempt) {
    return params.bossShieldIndex === 3 || params.bossShieldIndex === undefined
      ? XP_BOSS_DEFEAT
      : 0;
  }
  return params.hintCount === 0 ? XP_FIRST_TRY : XP_ASSISTED;
}

function didPassRubric(result: TrackBRubricResult): boolean {
  return (
    result.has_claim &&
    result.reason_supports_claim &&
    result.cites_specific_detail &&
    result.addresses_opposing_concern !== false &&
    result.matches_audience !== false &&
    result.names_source_flaw !== false
  );
}

function parseStampLabels(raw: string): string[] {
  const trimmed = raw.trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v).trim().toUpperCase());
      }
    } catch {
      // fall through to comma split
    }
  }
  return trimmed
    .split(/[\n,|]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

function matchChoiceIndex(raw: string, options: string[]): number {
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const idx = Number(trimmed);
    if (idx >= 0 && idx < options.length) return idx;
  }
  const lower = trimmed.toLowerCase();
  return options.findIndex((o) => o.trim().toLowerCase() === lower);
}

function evaluateTrackBDeterministic(
  card: TrackBCard,
  answer: string,
  isBossAttempt: boolean,
  debateRound?: 1 | 2,
): {
  handled: boolean;
  correct: boolean;
  bossFailed: boolean;
  turnContent: string;
  errorCode: ErrorCode | null;
  reply: string;
  skipOutcome?: boolean;
  steelmanPassed?: boolean;
  isSteelmanStep?: boolean;
} {
  if (card.card_mode === "stamp_sort" && card.statements?.length) {
    const submitted = parseStampLabels(answer);
    const expected = card.statements.map((s) => s.expected.toUpperCase());
    let matches = 0;
    const wrongNums: number[] = [];
    for (let i = 0; i < expected.length; i += 1) {
      if (submitted[i] === expected[i]) {
        matches += 1;
      } else {
        wrongNums.push(i + 1);
      }
    }
    const correct = submitted.length === expected.length && matches === expected.length;
    const bossFailed = Boolean(isBossAttempt && !correct);
    return {
      handled: true,
      correct,
      bossFailed,
      turnContent: submitted.join(", "),
      errorCode: correct ? null : "missing_evidence",
      reply: correct
        ? card.why_clue
          ? `All ${expected.length} stamps match! ${card.why_clue}`
          : `All ${expected.length} statements sorted accurately!`
        : bossFailed
          ? "Guardian blocked that hit! Review one practice card and try the Boss Stage again."
          : `You matched ${matches} of ${expected.length}. Re-check statement ${wrongNums.join(", ")}: ask whether it can be proved right from the text (FACT), deduced (INFERENCE), or felt/judged (OPINION).`,
    };
  }

  if (card.card_mode === "weasel_xray" && card.weasel_options?.length) {
    const idx = matchChoiceIndex(answer, card.weasel_options);
    const correct = idx === card.correct_weasel_index;
    const bossFailed = Boolean(isBossAttempt && !correct);
    return {
      handled: true,
      correct,
      bossFailed,
      turnContent: idx >= 0 ? card.weasel_options[idx] : answer,
      errorCode: correct ? null : "weak_reason",
      reply: correct
        ? card.why_clue
          ? `Good catch! ${card.why_clue}`
          : "You spotted the sneaky weasel phrase!"
        : bossFailed
          ? "Guardian blocked that hit! Review one practice card and try the Boss Stage again."
          : "Look for vague words that sound convincing without giving a real number or source.",
    };
  }

  if (card.card_mode === "source_check") {
    const idx = matchChoiceIndex(answer, card.sentences);
    const correct = idx === card.correct_sentence_index;
    const bossFailed = Boolean(isBossAttempt && !correct);
    return {
      handled: true,
      correct,
      bossFailed,
      turnContent: idx >= 0 ? card.sentences[idx] : answer,
      errorCode: correct ? null : "missing_evidence",
      reply: correct
        ? card.why_clue
          ? `Verified against the source log! ${card.why_clue}`
          : "You caught the unsupported claim against the source log!"
        : bossFailed
          ? "Guardian blocked that hit! Review one practice card and try the Boss Stage again."
          : "Compare each sentence directly to the source log and tap the one the log does not support.",
    };
  }

  if (
    card.card_mode === "debate_spar" &&
    debateRound === undefined &&
    card.steelman_choices?.length &&
    card.correct_steelman_index !== undefined
  ) {
    const idx = matchChoiceIndex(answer, card.steelman_choices);
    const correct = idx === card.correct_steelman_index;
    const bossFailed = Boolean(isBossAttempt && !correct);
    return {
      handled: true,
      correct,
      bossFailed,
      turnContent: idx >= 0 ? card.steelman_choices[idx] : answer,
      errorCode: correct ? null : "weak_reason",
      skipOutcome: correct,
      steelmanPassed: correct,
      isSteelmanStep: true,
      reply: correct
        ? card.why_clue
          ? `Fair steelman! ${card.why_clue}`
          : "Strong steelman! Now state your own claim and reason for Round 1."
        : bossFailed
          ? "Guardian blocked that hit! Review one practice card and try the Boss Stage again."
          : "Pick the strongest, fairest version of the other side's argument — not a weak cartoon version.",
    };
  }

  if (card.rung === 1 || card.card_mode === "tap_sentence") {
    const idx = matchChoiceIndex(answer, card.sentences);
    const correct = idx === card.correct_sentence_index;
    const bossFailed = Boolean(isBossAttempt && !correct);
    return {
      handled: true,
      correct,
      bossFailed,
      turnContent: idx >= 0 ? card.sentences[idx] : answer,
      errorCode: correct ? null : "missing_evidence",
      reply: correct
        ? card.why_clue
          ? `You found the clue! ${card.why_clue}`
          : "You found the exact clue sentence!"
        : bossFailed
          ? "Guardian blocked that hit! Review one practice card and try the Boss Stage again."
          : "Re-read the passage carefully and tap the exact clue sentence that answers the question.",
    };
  }

  return {
    handled: false,
    correct: false,
    bossFailed: false,
    turnContent: answer,
    errorCode: null,
    reply: "",
  };
}

function resolveProgressUpdate(params: {
  node: SkillNode;
  currentProgress: NodeProgressState;
  isCorrect: boolean;
  bossFailed: boolean;
  isBossAttempt: boolean;
  bossShieldIndex?: 1 | 2 | 3;
  isRecharge: boolean;
  isTeachRookie: boolean;
  hintCount: 0 | 1 | 2;
  skipOutcome: boolean;
  isChoiceReveal?: boolean;
  streakTarget?: number;
}): {
  updatedProgress: NodeProgressState;
  stepDownNodeId: string | null;
  shouldSave: boolean;
  bossShieldCleared: boolean;
} {
  const {
    node,
    currentProgress,
    isCorrect,
    bossFailed,
    isBossAttempt,
    bossShieldIndex,
    isRecharge,
    isTeachRookie,
    hintCount,
    skipOutcome,
    isChoiceReveal,
    streakTarget,
  } = params;

  if (skipOutcome) {
    return {
      updatedProgress: currentProgress,
      stepDownNodeId: null,
      shouldSave: false,
      bossShieldCleared: false,
    };
  }

  // Shields 1 & 2 of Tri-Trial Boss: clear shield without premature mastery or reset.
  if (isBossAttempt && isCorrect && (bossShieldIndex === 1 || bossShieldIndex === 2)) {
    return {
      updatedProgress: currentProgress,
      stepDownNodeId: null,
      shouldSave: false,
      bossShieldCleared: true,
    };
  }

  // Spaced Retrieval Recharge: update stabilityDays / nextReviewAt without demoting mastery.
  // Do NOT drop stability on Hint 0/1 miss, and do NOT promote stability when hintCount > 0.
  if (isRecharge) {
    if (isCorrect) {
      if (hintCount > 0) {
        return {
          updatedProgress: currentProgress,
          stepDownNodeId: null,
          shouldSave: false,
          bossShieldCleared: false,
        };
      }
      const review = computeNextReviewAt(currentProgress.stabilityDays, true);
      return {
        updatedProgress: {
          ...currentProgress,
          status: "mastered",
          consecutiveFailures: 0,
          gapFlag: false,
          stabilityDays: review.stabilityDays,
          nextReviewAt: review.nextReviewAt,
        },
        stepDownNodeId: null,
        shouldSave: true,
        bossShieldCleared: false,
      };
    }
    if (!isChoiceReveal && hintCount < 2) {
      return {
        updatedProgress: currentProgress,
        stepDownNodeId: null,
        shouldSave: false,
        bossShieldCleared: false,
      };
    }
    const review = computeNextReviewAt(currentProgress.stabilityDays, false);
    return {
      updatedProgress: {
        ...currentProgress,
        status: "mastered",
        stabilityDays: review.stabilityDays,
        nextReviewAt: review.nextReviewAt,
      },
      stepDownNodeId: null,
      shouldSave: true,
      bossShieldCleared: false,
    };
  }

  // Preserve mastery, stabilityDays, and nextReviewAt on non-boss, non-recharge replays (both pass & fail).
  if (currentProgress.status === "mastered" && !isBossAttempt) {
    if (isCorrect) {
      return {
        updatedProgress: {
          ...currentProgress,
          streak: currentProgress.streak + 1,
          consecutiveFailures: 0,
        },
        stepDownNodeId: null,
        shouldSave: true,
        bossShieldCleared: false,
      };
    }
    return {
      updatedProgress: currentProgress,
      stepDownNodeId: null,
      shouldSave: false,
      bossShieldCleared: false,
    };
  }

  // Teach-Rookie awards XP when correct, but never advances Boss streak or penalizes unmastered nodes.
  if (isTeachRookie) {
    return {
      updatedProgress: currentProgress,
      stepDownNodeId: null,
      shouldSave: false,
      bossShieldCleared: false,
    };
  }

  const shouldRecordOutcome =
    isCorrect || bossFailed || Boolean(isChoiceReveal) || hintCount >= 2;
  if (!shouldRecordOutcome) {
    return {
      updatedProgress: currentProgress,
      stepDownNodeId: null,
      shouldSave: false,
      bossShieldCleared: false,
    };
  }

  const isFinalBoss =
    isBossAttempt && (bossShieldIndex === 3 || bossShieldIndex === undefined);

  const outcomeKind = isCorrect
    ? hintCount === 0
      ? "clean_pass"
      : "assisted_pass"
    : "failed_card";

  const outcome = applyCardOutcome({
    node,
    current: currentProgress,
    passedUnassisted: isCorrect && (hintCount === 0 || isTeachRookie),
    outcome: outcomeKind,
    streakTarget,
    isBossAttempt: isFinalBoss,
  });

  let nextState = outcome.nextState;
  if (isFinalBoss && isCorrect && nextState.status === "mastered") {
    const initialReview = computeNextReviewAt(undefined, true);
    nextState = {
      ...nextState,
      stabilityDays: initialReview.stabilityDays,
      nextReviewAt: initialReview.nextReviewAt,
    };
  }

  return {
    updatedProgress: nextState,
    stepDownNodeId: outcome.stepDownNodeId,
    shouldSave: true,
    bossShieldCleared: false,
  };
}

export async function POST(req: NextRequest) {
  try {
    const { childId } = await requirePairedChild();
    const rawBody = await req.json();
    const parsed = TutorTurnRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const NODES = getAllSkillNodes();
    const input = parsed.data;
    const tierMatch = input.card_seed.match(/:t([123]):/);
    const tier = (tierMatch ? Number(tierMatch[1]) : 1) as 1 | 2 | 3;
    const node = NODES.find((n) => n.id === input.node_id);
    if (!node) {
      return NextResponse.json({ error: "Unknown skill node" }, { status: 404 });
    }

    const isTeachRookie = input.card_mode === "teach_rookie";
    const isGauntlet = input.card_mode === "gauntlet";
    const isBossAttempt = isGauntlet ? false : Boolean(input.is_boss_attempt);
    const isTrackAEval = node.track === "A" || isTeachRookie;

    let bossTargetNode: SkillNode | undefined;
    if (input.boss_target_node_id) {
      bossTargetNode = NODES.find((n) => n.id === input.boss_target_node_id);
      if (
        !bossTargetNode ||
        (bossTargetNode.id !== node.id &&
          !bossTargetNode.prerequisite_ids.includes(node.id))
      ) {
        return NextResponse.json(
          { error: "Invalid boss_target_node_id" },
          { status: 400 },
        );
      }
    }
    const progressNode = bossTargetNode ?? node;

    if (!isTrackAEval) {
      const exactTrackB = getAllTrackBCards().find(
        (c) => c.card_seed === input.card_seed,
      );
      if (exactTrackB && exactTrackB.node_id !== node.id) {
        return NextResponse.json(
          { error: "card_seed does not match node_id" },
          { status: 400 },
        );
      }
    }

    // -------------------------------------------------------------------------
    // DEV MEMORY MODE
    // -------------------------------------------------------------------------
    if (isDevMemoryMode()) {
      const store = getDevStore();
      const cached = store.idempotencyCache.get(input.idempotency_key);
      if (cached) {
        return NextResponse.json(cached);
      }

      const currentProgress =
        store.progress.get(progressNode.id) ?? getDefaultNodeProgress();
      const wasAlreadyMastered = currentProgress.status === "mastered";
      const isRecharge =
        input.card_mode === "recharge" &&
        currentProgress.status === "mastered" &&
        isReviewDue(currentProgress);
      const rawDevArcPhase = computeArcPhase(store.activeSeconds, 25);
      const devArcPhase: DiagnosticContext["pacing_state"]["arc_phase"] =
        rawDevArcPhase === "wrapped" ? "closer" : rawDevArcPhase;
      const devStrikeCount: 0 | 1 =
        currentProgress.consecutiveFailures >= 1 ? 1 : 0;
      const ageBand: AgeBand = "9-11";
      const gradeBand: GradeBand = "g3-5";

      let payload: Record<string, unknown>;
      let errorCode: ErrorCode | null = null;
      let turnPrompt = "";
      let turnContent = input.answer;
      let skipOutcome = false;
      let isSteelmanStep = false;
      let devStreakTarget = 3;

      if (isTrackAEval) {
        let generated: GeneratorOutput;
        if (isTeachRookie) {
          const recentError = parseRookieErrorFromSeed(input.card_seed);
          generated = generateRookieBotCard(node.id, input.card_seed, recentError);
        } else {
          const gen = getTrackAGenerator(node.id);
          if (!gen) {
            return NextResponse.json({ error: "Generator not found" }, { status: 404 });
          }
          generated = gen(input.card_seed, tier);
        }
        turnPrompt = generated.prompt;

        if (input.request_hint) {
          // Enforce "Try First" Static Hint 1 at $0 before any Gemini call.
          if (input.hint_count === 0) {
            return NextResponse.json({
              correct: false,
              evaluator_tag: "deterministic",
              intent: "on_task",
              reply: generated.static_hints.default,
              hint_count: 1,
              llm_called: false,
              coach_source: "static",
            });
          }
          if (process.env.GEMINI_API_KEY) {
            const diagnostic: DiagnosticContext = {
              skill_status: currentProgress.status,
              recent_error_codes: [],
              pacing_state: {
                arc_phase: devArcPhase,
                hint_count: input.hint_count,
                strike_count: devStrikeCount,
              },
            };
            const coached = await runSocraticCoach({
              prompt: generated.prompt,
              childAnswer: input.answer.trim() || "(asked for a hint)",
              canonicalAnswer: generated.answer.value,
              hintCount: input.hint_count,
              diagnostic,
              errorCode: null,
              ageBand,
              gradeBand,
            });
            if (!coached.usedFallback) {
              store.llmCents += 1;
            }
            return NextResponse.json({
              correct: false,
              evaluator_tag: "deterministic",
              intent: coached.result.intent,
              reply: coached.result.reply,
              hint_count: Math.min(2, input.hint_count + 1),
              llm_called: !coached.usedFallback,
              coach_source: coached.usedFallback ? "fallback" : "gemini",
            });
          }
          return NextResponse.json({
            correct: false,
            evaluator_tag: "deterministic",
            intent: "on_task",
            reply: generated.static_hints.default,
            hint_count: Math.min(2, input.hint_count + 1),
            llm_called: false,
            coach_source: "static",
          });
        }

        const verdict = evaluateDeterministic({
          submitted: input.answer,
          canonical: generated.answer,
          staticHints: generated.static_hints,
        });
        errorCode = verdict.error_code;
        const devPolicyA = classifyCardAntiGuessPolicy({
          track: "A",
          widget: generated.widget,
          isGauntlet,
          isTeachRookie,
          isBossAttempt,
        });
        devStreakTarget = devPolicyA.streakTarget;
        if (verdict.correct) {
          payload = {
            correct: true,
            choice_card: devPolicyA.choiceLock,
            evaluator_tag: "deterministic",
            intent: "on_task",
            reply: isTeachRookie
              ? "Great catch! You helped Rookie Bot spot the exact mistake."
              : "Solved! No hints needed.",
            llm_called: false,
            coach_source: "deterministic",
          };
        } else if (isBossAttempt) {
          payload = {
            correct: false,
            boss_failed: true,
            choice_card: devPolicyA.choiceLock,
            evaluator_tag: "deterministic",
            error_code: verdict.error_code,
            intent: "on_task",
            reply:
              "Guardian blocked that hit! Review one practice card and try the Boss Stage again.",
            hint_count: input.hint_count,
            llm_called: false,
            coach_source: "boss_block",
          };
        } else if (devPolicyA.choiceLock && !isTeachRookie) {
          payload = {
            correct: false,
            choice_card: true,
            choice_reveal: true,
            walkthrough: true,
            swap_required: true,
            rushed: Boolean(
              typeof input.response_time_ms === "number" &&
                input.response_time_ms < devPolicyA.rapidThresholdMs,
            ),
            canonical_answer: generated.answer.value,
            picked_answer: input.answer,
            why_clue: verdict.static_hint ?? generated.static_hints.default,
            walkthrough_steps: generated.walkthrough_steps ?? [],
            evaluator_tag: "deterministic",
            error_code: verdict.error_code,
            intent: "on_task",
            reply: verdict.static_hint ?? generated.static_hints.default,
            hint_count: 1,
            llm_called: false,
            coach_source: "walkthrough",
          };
        } else if (input.hint_count >= 2) {
          payload = {
            correct: false,
            walkthrough: true,
            canonical_answer: generated.answer.value,
            walkthrough_steps: generated.walkthrough_steps ?? [],
            evaluator_tag: "deterministic",
            error_code: verdict.error_code,
            intent: "on_task",
            reply: `Here's how to check this one: the answer is ${generated.answer.value}. Let's try a fresh one!`,
            hint_count: 2,
            llm_called: false,
            coach_source: "walkthrough",
          };
        } else if (input.hint_count >= 1 && process.env.GEMINI_API_KEY) {
          const diagnostic: DiagnosticContext = {
            skill_status: currentProgress.status,
            recent_error_codes: verdict.error_code ? [verdict.error_code] : [],
            pacing_state: {
              arc_phase: devArcPhase,
              hint_count: input.hint_count,
              strike_count: devStrikeCount,
            },
          };
          const coached = await runSocraticCoach({
            prompt: generated.prompt,
            childAnswer: input.answer,
            canonicalAnswer: generated.answer.value,
            hintCount: input.hint_count,
            diagnostic,
            errorCode: verdict.error_code,
            ageBand,
            gradeBand,
          });
          if (!coached.usedFallback) {
            store.llmCents += 1;
          }
          payload = {
            correct: false,
            evaluator_tag: "deterministic",
            error_code: verdict.error_code,
            intent: coached.result.intent,
            reply: coached.result.reply,
            hint_count: Math.min(2, input.hint_count + 1),
            llm_called: !coached.usedFallback,
            coach_source: coached.usedFallback ? "fallback" : "gemini",
          };
        } else {
          payload = {
            correct: false,
            evaluator_tag: "deterministic",
            error_code: verdict.error_code,
            intent: "on_task",
            reply: verdict.static_hint ?? generated.static_hints.default,
            hint_count: Math.min(2, input.hint_count + 1),
            llm_called: false,
            coach_source: "static",
          };
        }
      } else {
        const card = getTrackBCardFromRegistry(node.id, input.card_seed);
        if (!card) {
          return NextResponse.json({ error: "Track B card not found" }, { status: 404 });
        }
        if (card.node_id !== node.id) {
          return NextResponse.json(
            { error: "card_seed does not match node_id" },
            { status: 400 },
          );
        }
        turnPrompt = card.prompt;

        if (
          input.debate_round === 1 &&
          (node.id === "rhetoric-debate-sparring" || card.card_mode === "debate_spar")
        ) {
          skipOutcome = true;
          if (process.env.GEMINI_API_KEY) {
            const challenger = await runDebateChallenger({
              topicPrompt: card.prompt,
              childClaim: input.answer,
              round: 1,
              ageBand,
              gradeBand,
            });
            if (!challenger.usedFallback) {
              store.llmCents += 1;
            }
            const isOnTask = challenger.intent === "on_task";
            payload = {
              correct: false,
              ...(isOnTask
                ? { debate_round: 1, debate_objection: challenger.reply }
                : {}),
              evaluator_tag: "rubric",
              intent: challenger.intent,
              reply: challenger.reply,
              llm_called: !challenger.usedFallback,
              coach_source: challenger.usedFallback ? "fallback" : "gemini",
            };
          } else {
            const staticObjection =
              "What would happen if this plan cost more or did not work fairly for everyone?";
            payload = {
              correct: false,
              debate_round: 1,
              debate_objection: staticObjection,
              evaluator_tag: "rubric",
              intent: "on_task",
              reply: staticObjection,
              llm_called: false,
              coach_source: "static",
            };
          }
        } else {
          const det = evaluateTrackBDeterministic(
            card,
            input.answer,
            isBossAttempt,
            input.debate_round,
          );
          if (det.handled) {
            turnContent = det.turnContent;
            errorCode = det.errorCode;
            if (det.skipOutcome) skipOutcome = true;
            if (det.isSteelmanStep) isSteelmanStep = true;
            const isChoiceReveal = !det.correct && !det.bossFailed;
            const canonicalLabel =
              card.card_mode === "stamp_sort" && card.statements
                ? card.statements.map((s, i) => `${i + 1}: ${s.expected}`).join(" · ")
                : card.card_mode === "weasel_xray" &&
                    card.weasel_options &&
                    card.correct_weasel_index !== undefined
                  ? card.weasel_options[card.correct_weasel_index]
                  : card.card_mode === "debate_spar" &&
                      card.steelman_choices &&
                      card.correct_steelman_index !== undefined
                    ? card.steelman_choices[card.correct_steelman_index]
                    : card.correct_sentence_index !== undefined
                      ? card.sentences[card.correct_sentence_index]
                      : undefined;
            payload = {
              correct: det.correct,
              ...(det.bossFailed ? { boss_failed: true } : {}),
              ...(det.steelmanPassed !== undefined
                ? { steelman_passed: det.steelmanPassed }
                : {}),
              ...(isChoiceReveal
                ? {
                    choice_reveal: true,
                    walkthrough: true,
                    swap_required: true,
                    choice_card: true,
                    hint_count: 1,
                    canonical_answer: canonicalLabel,
                    picked_answer: det.turnContent,
                    why_clue: card.why_clue ?? det.reply,
                  }
                : { choice_card: true }),
              evaluator_tag: "deterministic",
              error_code: errorCode,
              intent: "on_task",
              reply: det.reply,
              llm_called: false,
              coach_source: det.bossFailed ? "boss_block" : "deterministic",
            };
          } else if (process.env.GEMINI_API_KEY) {
            const graded = await gradeTrackBRubric({
              passage: card.passage,
              prompt: card.prompt,
              childResponse: input.answer,
              nodeId: node.id,
              ageBand,
              gradeBand,
              priorObjection: input.prior_objection,
              rubricDigest: card.rubric_digest,
            });
            if (graded.usedFallback) {
              errorCode = null;
              skipOutcome = true;
              payload = {
                correct: false,
                evaluator_tag: "rubric",
                error_code: null,
                intent: "on_task",
                reply:
                  "Our writing helper had trouble connecting just now. Please tap Submit again in a moment!",
                llm_called: false,
                coach_source: "fallback",
              };
            } else {
              store.rubricCents += 1;
              const passed = didPassRubric(graded.result);
              const bossBlocked = Boolean(isBossAttempt && !passed);
              errorCode = getRubricErrorCode(graded.result);
              payload = {
                correct: passed,
                ...(bossBlocked ? { boss_failed: true } : {}),
                ...(input.debate_round === 2 ? { debate_round: 2 } : {}),
                evaluator_tag: "rubric",
                rubric: graded.result,
                error_code: errorCode,
                intent: "on_task",
                reply: passed
                  ? "Clear claim, reason, and text clue."
                  : bossBlocked
                    ? "Guardian blocked that hit! Review one practice card and try the Boss Stage again."
                    : graded.result.coach_hint ??
                      "Add a clear claim, a reason, and one clue from the passage.",
                llm_called: true,
                coach_source: bossBlocked ? "boss_block" : "gemini",
              };
            }
          } else {
            const devPassed = input.answer.trim().length > 15;
            const bossBlocked = Boolean(isBossAttempt && !devPassed);
            payload = {
              correct: devPassed,
              ...(bossBlocked ? { boss_failed: true } : {}),
              ...(input.debate_round === 2 ? { debate_round: 2 } : {}),
              evaluator_tag: "rubric",
              intent: "on_task",
              reply: bossBlocked
                ? "Guardian blocked that hit! Review one practice card and try the Boss Stage again."
                : "Dev preview mode (no GEMINI_API_KEY set): saved your response! Add GEMINI_API_KEY to enable rubric grading.",
              llm_called: false,
              coach_source: bossBlocked ? "boss_block" : "static",
            };
          }
        }
      }

      const prevMap = serializeQuestMap(store);
      const prevUnlocked = new Set(
        prevMap.filter((n) => n.status !== "locked").map((n) => n.id),
      );
      const isCorrect = payload.correct === true;
      const bossFailed = payload.boss_failed === true;

      if (!store.progress.has(progressNode.id)) {
        store.progress.set(progressNode.id, currentProgress);
      }

      const progressRes = resolveProgressUpdate({
        node: progressNode,
        currentProgress,
        isCorrect,
        bossFailed,
        isBossAttempt,
        bossShieldIndex: input.boss_shield_index,
        isRecharge,
        isTeachRookie,
        hintCount: input.hint_count,
        skipOutcome,
        isChoiceReveal: payload.choice_reveal === true,
        streakTarget: devStreakTarget,
      });
      const updatedProgress = progressRes.updatedProgress;
      if (progressRes.shouldSave) {
        if (updatedProgress.streak >= devStreakTarget && updatedProgress.status !== "mastered") {
          updatedProgress.bossDueAt = new Date(0);
        }
        store.progress.set(progressNode.id, updatedProgress);
      }

      const nextMap = serializeQuestMap(store);
      const newlyUnlocked = nextMap
        .filter((n) => n.status !== "locked" && !prevUnlocked.has(n.id))
        .map((n) => ({ id: n.id, title: n.title }));

      const baseXp = skipOutcome
        ? 0
        : computeBaseXp({
            isCorrect,
            isTeachRookie,
            isBossAttempt,
            bossShieldIndex: input.boss_shield_index,
            isRecharge,
            wasAlreadyMastered,
            hintCount: input.hint_count,
          });
      const allowHonestRadar =
        !isTeachRookie && !wasAlreadyMastered && !isSteelmanStep;
      const { bonusXp: confidenceBonusXp, calibrationNote } = skipOutcome
        ? { bonusXp: 0, calibrationNote: null }
        : computeConfidenceBonus(input.confidence, isCorrect, allowHonestRadar);
      const xpEarned = baseXp + confidenceBonusXp;

      const enrichedPayload = {
        ...payload,
        hint_count:
          typeof payload.hint_count === "number"
            ? payload.hint_count
            : input.hint_count,
        counts_for_accuracy: !skipOutcome,
        ...(progressRes.bossShieldCleared
          ? {
              boss_shield_cleared: true,
              boss_shield_index: input.boss_shield_index,
            }
          : {}),
        xp_earned: xpEarned,
        ...(confidenceBonusXp > 0 ? { confidence_bonus_xp: confidenceBonusXp } : {}),
        ...(calibrationNote ? { calibration_note: calibrationNote } : {}),
        node_progress: {
          status: updatedProgress.status,
          streak: updatedProgress.streak,
          boss_ready: Boolean(
            updatedProgress.status !== "mastered" &&
              (updatedProgress.streak >= devStreakTarget ||
                isBossStageDue(updatedProgress.bossDueAt)),
          ),
          gap_flag: updatedProgress.gapFlag,
        },
        step_down_node_id: progressRes.stepDownNodeId,
        newly_unlocked_nodes: newlyUnlocked,
        quest_map: nextMap,
      };

      store.turns.push({
        id: `turn-${store.turns.length + 1}`,
        session_id: input.session_id,
        node_id: input.node_id,
        card_seed: input.card_seed,
        role: "child",
        input_mode: input.input_mode,
        content: turnContent,
        prompt: turnPrompt,
        tutor_reply: typeof payload.reply === "string" ? payload.reply : undefined,
        correct: isCorrect,
        coach_source:
          typeof payload.coach_source === "string"
            ? payload.coach_source
            : undefined,
        intent: "on_task",
        error_code: errorCode,
        created_at: new Date().toISOString(),
      });
      store.idempotencyCache.set(input.idempotency_key, enrichedPayload);
      return NextResponse.json(enrichedPayload);
    }

    // -------------------------------------------------------------------------
    // POSTGRES MODE
    // -------------------------------------------------------------------------
    if (!UUID_RE.test(input.session_id)) {
      return NextResponse.json({ error: "Invalid session_id" }, { status: 400 });
    }

    const pool = getPool();

    // Verify session belongs to the authenticated child BEFORE eval/LLM/inserts.
    const sessionRes = await pool.query<{ active_seconds: number }>(
      `SELECT active_seconds
       FROM sessions
       WHERE id = $1 AND child_id = $2
       LIMIT 1`,
      [input.session_id, childId],
    );
    if (!sessionRes.rowCount || sessionRes.rowCount === 0) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // Idempotency replay check (scoped to authenticated child's sessions)
    const existing = await pool.query<{ response_cache: unknown }>(
      `SELECT t.response_cache
       FROM transcript_turns t
       JOIN sessions s ON s.id = t.session_id
       WHERE t.idempotency_key = $1 AND s.child_id = $2
       LIMIT 1`,
      [input.idempotency_key, childId],
    );
    if (existing.rowCount && existing.rowCount > 0 && existing.rows[0].response_cache) {
      return NextResponse.json(existing.rows[0].response_cache);
    }

    const rate = await checkSlidingWindowRateLimit({
      childId,
      endpoint: "turn",
      pool,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Slow down! Try again in a few seconds." },
        { status: 429 },
      );
    }

    const [progressMap, childProfile, attemptStateRes] = await Promise.all([
      loadChildProgressMap(pool, childId),
      getChildProfile(pool, childId),
      pool.query<{
        status: string;
        attempt_count: number;
        hint_count: number;
        honest_radar_awarded: boolean;
      }>(
        `SELECT status, attempt_count, hint_count, honest_radar_awarded
         FROM card_attempt_state
         WHERE child_id = $1 AND card_seed = $2
         LIMIT 1`,
        [childId, input.card_seed],
      ),
    ]);
    const attemptRow = attemptStateRes.rows[0];
    if (attemptRow && (attemptRow.status === "locked" || attemptRow.status === "solved")) {
      return NextResponse.json(
        { error: "Card already locked or solved", swap_required: true },
        { status: 409 },
      );
    }
    const effectiveHintCount = Math.min(
      2,
      Math.max(input.hint_count, attemptRow?.hint_count ?? 0),
    ) as 0 | 1 | 2;
    const ageBand: AgeBand = childProfile?.age_band ?? "7-8";
    const gradeBand: GradeBand | undefined = childProfile?.grade_band;
    const activeSeconds = sessionRes.rows[0].active_seconds ?? 240;
    const rawArcPhase = computeArcPhase(activeSeconds, 25);
    const arcPhase: DiagnosticContext["pacing_state"]["arc_phase"] =
      rawArcPhase === "wrapped" ? "closer" : rawArcPhase;

    const prevMap = buildQuestMapView(NODES, progressMap, new Date(), gradeBand);
    const prevUnlocked = new Set(
      prevMap.filter((n) => n.status !== "locked").map((n) => n.id),
    );
    const currentProgress =
      progressMap.get(progressNode.id) ?? getDefaultNodeProgress();
    const wasAlreadyMastered = currentProgress.status === "mastered";
    const isRecharge =
      input.card_mode === "recharge" &&
      currentProgress.status === "mastered" &&
      isReviewDue(currentProgress);
    const strikeCount: 0 | 1 =
      currentProgress.consecutiveFailures >= 1 ? 1 : 0;

    let responsePayload: Record<string, unknown>;
    let intent: "on_task" | "off_topic" | "give_me_answer" = "on_task";
    let errorCode: ErrorCode | null = null;
    let turnPrompt = "";
    let turnContent = input.answer;
    let skipOutcome = false;
    let isSteelmanStep = false;
    let scenarioFingerprint: string | null = null;
    let pgStreakTarget = 3;
    let pgRushed = false;

    if (isTrackAEval) {
      let generated: GeneratorOutput;
      if (isTeachRookie) {
        const recentError = parseRookieErrorFromSeed(input.card_seed);
        generated = generateRookieBotCard(node.id, input.card_seed, recentError);
      } else {
        const gen = getTrackAGenerator(node.id);
        if (!gen) {
          return NextResponse.json({ error: "Generator not found" }, { status: 404 });
        }
        generated = gen(input.card_seed, tier);
      }
      turnPrompt = generated.prompt;

      if (input.request_hint) {
        // Enforce "Try First" Static Hint 1 at $0 before reserving LLM budget.
        if (effectiveHintCount === 0) {
          await pool
            .query(
              `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, hint_count, updated_at)
               VALUES ($1, $2, $3, 'active', 1, now())
               ON CONFLICT (child_id, card_seed) DO UPDATE
                 SET hint_count = GREATEST(card_attempt_state.hint_count, 1),
                     updated_at = now()`,
              [childId, input.card_seed, node.id],
            )
            .catch(() => {});
          return NextResponse.json({
            correct: false,
            evaluator_tag: "deterministic",
            intent: "on_task",
            reply: generated.static_hints.default,
            hint_count: 1,
            llm_called: false,
            coach_source: "static",
          });
        }

        const nextHintCount = Math.min(2, effectiveHintCount + 1);
        await pool
          .query(
            `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, hint_count, updated_at)
             VALUES ($1, $2, $3, 'active', $4, now())
             ON CONFLICT (child_id, card_seed) DO UPDATE
               SET hint_count = GREATEST(card_attempt_state.hint_count, $4),
                   updated_at = now()`,
            [childId, input.card_seed, node.id, nextHintCount],
          )
          .catch(() => {});

        const reservation = await reserveBucketBudget("llm", 1);
        if (!reservation.allowed) {
          return NextResponse.json({
            correct: false,
            evaluator_tag: "deterministic",
            intent: "on_task",
            reply: generated.static_hints.default,
            hint_count: nextHintCount,
            cap_reached: true,
            llm_called: false,
            coach_source: "static",
          });
        }
        const diagnostic: DiagnosticContext = {
          skill_status: currentProgress.status,
          recent_error_codes: [],
          pacing_state: {
            arc_phase: arcPhase,
            hint_count: effectiveHintCount,
            strike_count: strikeCount,
          },
        };
        const coached = await runSocraticCoach({
          prompt: generated.prompt,
          childAnswer: input.answer.trim() || "(asked for a hint)",
          canonicalAnswer: generated.answer.value,
          hintCount: effectiveHintCount,
          diagnostic,
          errorCode: null,
          ageBand,
          gradeBand,
        });
        await commitBucketBudget({
          bucket: "llm",
          reservedCents: reservation.reservedCents,
          actualCents: coached.usedFallback ? 0 : 1,
          vendor: "google",
          modelOrStt: "gemini-3.5-flash-lite",
          inputUnits: coached.inputTokens,
          outputUnits: coached.outputTokens,
          sessionId: input.session_id,
        });
        return NextResponse.json({
          correct: false,
          evaluator_tag: "deterministic",
          intent: coached.result.intent,
          reply: coached.result.reply,
          hint_count: nextHintCount,
          llm_called: !coached.usedFallback,
          coach_source: coached.usedFallback ? "fallback" : "gemini",
        });
      }

      const verdict = evaluateDeterministic({
        submitted: input.answer,
        canonical: generated.answer,
        staticHints: generated.static_hints,
      });
      errorCode = verdict.error_code;
      const trackAPolicy = classifyCardAntiGuessPolicy({
        track: "A",
        widget: generated.widget,
        isGauntlet: input.card_mode === "gauntlet",
        isTeachRookie,
        isBossAttempt,
      });
      pgStreakTarget = trackAPolicy.streakTarget;
      scenarioFingerprint = fingerprintTrackACard(generated);
      pgRushed = Boolean(
        !verdict.correct &&
          trackAPolicy.choiceLock &&
          typeof input.response_time_ms === "number" &&
          input.response_time_ms < trackAPolicy.rapidThresholdMs,
      );

      if (verdict.correct) {
        await Promise.all([
          pool.query(
            `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, attempt_count, hint_count, updated_at)
             VALUES ($1, $2, $3, 'solved', 1, $4, now())
             ON CONFLICT (child_id, card_seed) DO UPDATE
               SET status = 'solved',
                   attempt_count = card_attempt_state.attempt_count + 1,
                   hint_count = GREATEST(card_attempt_state.hint_count, $4),
                   updated_at = now()`,
            [childId, input.card_seed, node.id, effectiveHintCount],
          ),
          pool.query(`DELETE FROM active_cards WHERE child_id = $1 AND node_id = $2`, [
            childId,
            node.id,
          ]),
        ]).catch(() => {});
        responsePayload = {
          correct: true,
          choice_card: trackAPolicy.choiceLock,
          evaluator_tag: "deterministic",
          intent: "on_task",
          reply: isTeachRookie
            ? "Great catch! You helped Rookie Bot spot the exact mistake."
            : "Solved! No hints needed.",
          llm_called: false,
          coach_source: "deterministic",
        };
      } else if (isBossAttempt) {
        await Promise.all([
          pool.query(
            `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, attempt_count, hint_count, updated_at)
             VALUES ($1, $2, $3, 'locked', 1, $4, now())
             ON CONFLICT (child_id, card_seed) DO UPDATE
               SET status = 'locked',
                   attempt_count = card_attempt_state.attempt_count + 1,
                   hint_count = GREATEST(card_attempt_state.hint_count, $4),
                   updated_at = now()`,
            [childId, input.card_seed, node.id, effectiveHintCount],
          ),
          pool.query(`DELETE FROM active_cards WHERE child_id = $1 AND node_id = $2`, [
            childId,
            node.id,
          ]),
        ]).catch(() => {});
        responsePayload = {
          correct: false,
          boss_failed: true,
          choice_card: trackAPolicy.choiceLock,
          evaluator_tag: "deterministic",
          error_code: verdict.error_code,
          intent: "on_task",
          reply:
            "Guardian blocked that hit! Review one practice card and try the Boss Stage again.",
          hint_count: effectiveHintCount,
          llm_called: false,
          coach_source: "boss_block",
        };
      } else if (trackAPolicy.choiceLock && !isTeachRookie) {
        await Promise.all([
          pool.query(
            `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, attempt_count, hint_count, updated_at)
             VALUES ($1, $2, $3, 'locked', 1, 1, now())
             ON CONFLICT (child_id, card_seed) DO UPDATE
               SET status = 'locked',
                   attempt_count = card_attempt_state.attempt_count + 1,
                   hint_count = GREATEST(card_attempt_state.hint_count, 1),
                   updated_at = now()`,
            [childId, input.card_seed, node.id],
          ),
          pool.query(
            `DELETE FROM active_cards WHERE child_id = $1 AND node_id = $2`,
            [childId, node.id],
          ),
        ]).catch(() => {});
        responsePayload = {
          correct: false,
          choice_card: true,
          choice_reveal: true,
          walkthrough: true,
          swap_required: true,
          rushed: pgRushed,
          canonical_answer: generated.answer.value,
          picked_answer: input.answer,
          why_clue: verdict.static_hint ?? generated.static_hints.default,
          walkthrough_steps: generated.walkthrough_steps ?? [],
          evaluator_tag: "deterministic",
          error_code: verdict.error_code,
          intent: "on_task",
          reply: verdict.static_hint ?? generated.static_hints.default,
          hint_count: 1,
          llm_called: false,
          coach_source: "walkthrough",
        };
      } else if (effectiveHintCount >= 2) {
        await Promise.all([
          pool.query(
            `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, attempt_count, hint_count, updated_at)
             VALUES ($1, $2, $3, 'locked', 1, 2, now())
             ON CONFLICT (child_id, card_seed) DO UPDATE
               SET status = 'locked',
                   attempt_count = card_attempt_state.attempt_count + 1,
                   hint_count = GREATEST(card_attempt_state.hint_count, 2),
                   updated_at = now()`,
            [childId, input.card_seed, node.id],
          ),
          pool.query(`DELETE FROM active_cards WHERE child_id = $1 AND node_id = $2`, [
            childId,
            node.id,
          ]),
        ]).catch(() => {});
        responsePayload = {
          correct: false,
          walkthrough: true,
          canonical_answer: generated.answer.value,
          walkthrough_steps: generated.walkthrough_steps ?? [],
          evaluator_tag: "deterministic",
          error_code: verdict.error_code,
          intent: "on_task",
          reply: `Here's how to check this one: the answer is ${generated.answer.value}. Let's try a fresh one!`,
          hint_count: 2,
          llm_called: false,
          coach_source: "walkthrough",
        };
      } else if (input.hint_count === 0) {
        responsePayload = {
          correct: false,
          evaluator_tag: "deterministic",
          error_code: verdict.error_code,
          intent: "on_task",
          reply: verdict.static_hint ?? generated.static_hints.default,
          hint_count: 1,
          llm_called: false,
          coach_source: "static",
        };
      } else {
        const reservation = await reserveBucketBudget("llm", 1);
        if (!reservation.allowed) {
          responsePayload = {
            correct: false,
            evaluator_tag: "deterministic",
            error_code: verdict.error_code,
            intent: "on_task",
            reply: verdict.static_hint ?? generated.static_hints.default,
            cap_reached: true,
            llm_called: false,
            coach_source: "static",
          };
        } else {
          const diagnostic: DiagnosticContext = {
            skill_status: currentProgress.status,
            recent_error_codes: verdict.error_code ? [verdict.error_code] : [],
            pacing_state: {
              arc_phase: arcPhase,
              hint_count: input.hint_count,
              strike_count: strikeCount,
            },
          };
          const coached = await runSocraticCoach({
            prompt: generated.prompt,
            childAnswer: input.answer,
            canonicalAnswer: generated.answer.value,
            hintCount: input.hint_count,
            diagnostic,
            errorCode: verdict.error_code,
            ageBand,
            gradeBand,
          });
          intent = coached.result.intent;
          await commitBucketBudget({
            bucket: "llm",
            reservedCents: reservation.reservedCents,
            actualCents: coached.usedFallback ? 0 : 1,
            vendor: "google",
            modelOrStt: "gemini-3.5-flash-lite",
            inputUnits: coached.inputTokens,
            outputUnits: coached.outputTokens,
            sessionId: input.session_id,
          });
          responsePayload = {
            correct: false,
            evaluator_tag: "deterministic",
            error_code: verdict.error_code,
            intent: coached.result.intent,
            reply: coached.result.reply,
            hint_count: Math.min(2, input.hint_count + 1),
            llm_called: !coached.usedFallback,
            coach_source: coached.usedFallback ? "fallback" : "gemini",
          };
        }
      }
    } else {
      const resolvedTrackB = await resolveTrackBCard(pool, node.id, input.card_seed);
      if (resolvedTrackB.status !== "ok") {
        return NextResponse.json(
          {
            error:
              resolvedTrackB.status === "expired"
                ? "This fresh card expired. Loading a new one!"
                : "Track B card not found",
            swap_required: resolvedTrackB.status === "expired",
          },
          { status: resolvedTrackB.status === "expired" ? 410 : 404 },
        );
      }
      const card = resolvedTrackB.card;
      if (card.node_id !== node.id) {
        return NextResponse.json(
          { error: "card_seed does not match node_id" },
          { status: 400 },
        );
      }
      turnPrompt = card.prompt;
      scenarioFingerprint = fingerprintTrackBCard(card);
      const trackBPolicy = classifyCardAntiGuessPolicy({
        track: "B",
        cardMode: card.card_mode,
        rung: card.rung,
        isGauntlet: input.card_mode === "gauntlet",
        isBossAttempt,
      });
      pgStreakTarget = trackBPolicy.streakTarget;

      if (
        input.debate_round === 1 &&
        (node.id === "rhetoric-debate-sparring" || card.card_mode === "debate_spar")
      ) {
        skipOutcome = true;
        const reservation = await reserveBucketBudget("llm", 1);
        if (!reservation.allowed) {
          const staticObjection =
            "What would happen if this plan cost more or did not work fairly for everyone?";
          responsePayload = {
            correct: false,
            debate_round: 1,
            debate_objection: staticObjection,
            evaluator_tag: "rubric",
            intent: "on_task",
            reply: staticObjection,
            cap_reached: true,
            llm_called: false,
            coach_source: "static",
          };
        } else {
          const challenger = await runDebateChallenger({
            topicPrompt: card.prompt,
            childClaim: input.answer,
            round: 1,
            ageBand,
            gradeBand,
          });
          intent = challenger.intent;
          await commitBucketBudget({
            bucket: "llm",
            reservedCents: reservation.reservedCents,
            actualCents: challenger.usedFallback ? 0 : 1,
            vendor: "google",
            modelOrStt: "gemini-3.5-flash-lite",
            inputUnits: challenger.inputTokens,
            outputUnits: challenger.outputTokens,
            sessionId: input.session_id,
          });
          const isOnTask = challenger.intent === "on_task";
          responsePayload = {
            correct: false,
            ...(isOnTask
              ? { debate_round: 1, debate_objection: challenger.reply }
              : {}),
            evaluator_tag: "rubric",
            intent: challenger.intent,
            reply: challenger.reply,
            llm_called: !challenger.usedFallback,
            coach_source: challenger.usedFallback ? "fallback" : "gemini",
          };
        }
      } else {
        const det = evaluateTrackBDeterministic(
          card,
          input.answer,
          isBossAttempt,
          input.debate_round,
        );
        if (det.handled) {
          turnContent = det.turnContent;
          errorCode = det.errorCode;
          if (det.skipOutcome) skipOutcome = true;
          if (det.isSteelmanStep) isSteelmanStep = true;
          const isChoiceReveal = !det.correct && !det.bossFailed;
          pgRushed = Boolean(
            !det.correct &&
              typeof input.response_time_ms === "number" &&
              input.response_time_ms < trackBPolicy.rapidThresholdMs,
          );
          const rushed = pgRushed;
          const canonicalLabel =
            card.card_mode === "stamp_sort" && card.statements
              ? card.statements.map((s, i) => `${i + 1}: ${s.expected}`).join(" · ")
              : card.card_mode === "weasel_xray" &&
                  card.weasel_options &&
                  card.correct_weasel_index !== undefined
                ? card.weasel_options[card.correct_weasel_index]
                : card.card_mode === "debate_spar" &&
                    card.steelman_choices &&
                    card.correct_steelman_index !== undefined
                  ? card.steelman_choices[card.correct_steelman_index]
                  : card.correct_sentence_index !== undefined
                    ? card.sentences[card.correct_sentence_index]
                    : undefined;
          // Lock card server-side & clear active_cards pin on solve or 1-shot choice reveal.
          // CRITICAL: On debate_spar Step 1 steelman pass, do NOT lock/solve or delete active_cards.
          if (!(det.isSteelmanStep && det.correct)) {
            await Promise.all([
              pool.query(
                `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, attempt_count, hint_count, updated_at)
                 VALUES ($1, $2, $3, $4, 1, $5, now())
                 ON CONFLICT (child_id, card_seed) DO UPDATE
                   SET status = EXCLUDED.status,
                       attempt_count = card_attempt_state.attempt_count + 1,
                       hint_count = GREATEST(card_attempt_state.hint_count, EXCLUDED.hint_count),
                       updated_at = now()`,
                [
                  childId,
                  input.card_seed,
                  node.id,
                  det.correct ? "solved" : "locked",
                  det.correct ? effectiveHintCount : Math.max(effectiveHintCount, 1),
                ],
              ),
              pool.query(
                `DELETE FROM active_cards WHERE child_id = $1 AND node_id = $2`,
                [childId, node.id],
              ),
            ]).catch(() => {});
          }

          responsePayload = {
            correct: det.correct,
            ...(det.bossFailed ? { boss_failed: true } : {}),
            ...(det.steelmanPassed !== undefined
              ? { steelman_passed: det.steelmanPassed }
              : {}),
            choice_card: true,
            ...(isChoiceReveal
              ? {
                  choice_reveal: true,
                  walkthrough: true,
                  swap_required: true,
                  hint_count: 1,
                  rushed,
                  canonical_answer: canonicalLabel,
                  picked_answer: det.turnContent,
                  why_clue: card.why_clue ?? det.reply,
                }
              : {}),
            evaluator_tag: "deterministic",
            error_code: errorCode,
            intent: "on_task",
            reply: det.reply,
            llm_called: false,
            coach_source: det.bossFailed ? "boss_block" : "deterministic",
          };
        } else {
          const reservation = await reserveBucketBudget("rubric", 2);
          if (!reservation.allowed) {
            skipOutcome = true;
            responsePayload = {
              correct: false,
              evaluator_tag: "rubric",
              cap_reached: true,
              reply:
                "Rubric check budget is paused for this month. Try Rung 1 evidence clues instead!",
              coach_source: "static",
            };
          } else {
            const graded = await gradeTrackBRubric({
              passage: card.passage,
              prompt: card.prompt,
              childResponse: input.answer,
              nodeId: node.id,
              ageBand,
              gradeBand,
              priorObjection: input.prior_objection,
              rubricDigest: card.rubric_digest,
            });
            await commitBucketBudget({
              bucket: "rubric",
              reservedCents: reservation.reservedCents,
              actualCents: graded.usedFallback ? 0 : 1,
              vendor: "google",
              modelOrStt: "gemini-3.8-flash",
              inputUnits: graded.inputTokens,
              outputUnits: graded.outputTokens,
              sessionId: input.session_id,
            });
            if (graded.usedFallback) {
              errorCode = null;
              skipOutcome = true;
              responsePayload = {
                correct: false,
                evaluator_tag: "rubric",
                error_code: null,
                intent: "on_task",
                reply:
                  "Our writing helper had trouble connecting just now. Please tap Submit again in a moment!",
                llm_called: false,
                coach_source: "fallback",
              };
            } else {
              const passed = didPassRubric(graded.result);
              const bossBlocked = Boolean(isBossAttempt && !passed);
              errorCode = getRubricErrorCode(graded.result);
              if (passed) {
                await Promise.all([
                  pool.query(
                    `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, attempt_count, hint_count, updated_at)
                     VALUES ($1, $2, $3, 'solved', 1, $4, now())
                     ON CONFLICT (child_id, card_seed) DO UPDATE
                       SET status = 'solved',
                           attempt_count = card_attempt_state.attempt_count + 1,
                           hint_count = GREATEST(card_attempt_state.hint_count, $4),
                           updated_at = now()`,
                    [childId, input.card_seed, node.id, effectiveHintCount],
                  ),
                  pool.query(
                    `DELETE FROM active_cards WHERE child_id = $1 AND node_id = $2`,
                    [childId, node.id],
                  ),
                ]).catch(() => {});
              } else if (bossBlocked) {
                await Promise.all([
                  pool.query(
                    `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, attempt_count, hint_count, updated_at)
                     VALUES ($1, $2, $3, 'locked', 1, $4, now())
                     ON CONFLICT (child_id, card_seed) DO UPDATE
                       SET status = 'locked',
                           attempt_count = card_attempt_state.attempt_count + 1,
                           hint_count = GREATEST(card_attempt_state.hint_count, $4),
                           updated_at = now()`,
                    [childId, input.card_seed, node.id, effectiveHintCount],
                  ),
                  pool.query(
                    `DELETE FROM active_cards WHERE child_id = $1 AND node_id = $2`,
                    [childId, node.id],
                  ),
                ]).catch(() => {});
              }
              responsePayload = {
                correct: passed,
                ...(bossBlocked ? { boss_failed: true } : {}),
                ...(input.debate_round === 2 ? { debate_round: 2 } : {}),
                evaluator_tag: "rubric",
                rubric: graded.result,
                error_code: errorCode,
                intent: "on_task",
                reply: passed
                  ? "Clear claim, reason, and text clue."
                  : bossBlocked
                    ? "Guardian blocked that hit! Review one practice card and try the Boss Stage again."
                    : graded.result.coach_hint ??
                      "Add a clear claim, a reason, and one clue from the passage.",
                llm_called: true,
                coach_source: bossBlocked ? "boss_block" : "gemini",
              };
            }
          }
        }
      }
    }

    const isCorrect = responsePayload.correct === true;
    const bossFailed = responsePayload.boss_failed === true;
    const hadNodeProgress = progressMap.has(progressNode.id);

    const progressRes = resolveProgressUpdate({
      node: progressNode,
      currentProgress,
      isCorrect,
      bossFailed,
      isBossAttempt,
      bossShieldIndex: input.boss_shield_index,
      isRecharge,
      isTeachRookie,
      hintCount: effectiveHintCount,
      skipOutcome,
      isChoiceReveal: responsePayload.choice_reveal === true,
      streakTarget: pgStreakTarget,
    });
    const updatedProgress = progressRes.updatedProgress;
    if (progressRes.shouldSave || !hadNodeProgress) {
      if (updatedProgress.streak >= pgStreakTarget && updatedProgress.status !== "mastered") {
        updatedProgress.bossDueAt = new Date(0);
      }
      progressMap.set(progressNode.id, updatedProgress);
    }

    const nextMap = buildQuestMapView(NODES, progressMap, new Date(), gradeBand);
    const newlyUnlocked = nextMap
      .filter((n) => n.status !== "locked" && !prevUnlocked.has(n.id))
      .map((n) => ({ id: n.id, title: n.title }));

    const baseXp = skipOutcome
      ? 0
      : computeBaseXp({
          isCorrect,
          isTeachRookie,
          isBossAttempt,
          bossShieldIndex: input.boss_shield_index,
          isRecharge,
          wasAlreadyMastered,
          hintCount: effectiveHintCount,
        });
    const allowHonestRadar =
      !isTeachRookie &&
      !wasAlreadyMastered &&
      !isSteelmanStep &&
      !attemptRow?.honest_radar_awarded &&
      effectiveHintCount === 0 &&
      !pgRushed;
    const { bonusXp: confidenceBonusXp, calibrationNote } = skipOutcome
      ? { bonusXp: 0, calibrationNote: null }
      : computeConfidenceBonus(input.confidence, isCorrect, allowHonestRadar);
    const xpEarned = baseXp + confidenceBonusXp;

    if (calibrationNote === "Honest Radar!") {
      await pool
        .query(
          `INSERT INTO card_attempt_state (child_id, card_seed, node_id, status, honest_radar_awarded, updated_at)
           VALUES ($1, $2, $3, 'active', true, now())
           ON CONFLICT (child_id, card_seed) DO UPDATE
             SET honest_radar_awarded = true,
                 updated_at = now()`,
          [childId, input.card_seed, node.id],
        )
        .catch(() => {});
    }

    const enrichedPayload: Record<string, unknown> = {
      ...responsePayload,
      hint_count:
        typeof responsePayload.hint_count === "number"
          ? responsePayload.hint_count
          : effectiveHintCount,
      attempt_hint_count: effectiveHintCount,
      response_time_ms: input.response_time_ms ?? null,
      rushed: pgRushed,
      choice_card: Boolean(responsePayload.choice_card),
      counts_for_accuracy: !skipOutcome,
      ...(progressRes.bossShieldCleared
        ? {
            boss_shield_cleared: true,
            boss_shield_index: input.boss_shield_index,
          }
        : {}),
      prompt: turnPrompt,
      xp_earned: xpEarned,
      ...(confidenceBonusXp > 0 ? { confidence_bonus_xp: confidenceBonusXp } : {}),
      ...(calibrationNote ? { calibration_note: calibrationNote } : {}),
      node_progress: {
        status: updatedProgress.status,
        streak: updatedProgress.streak,
        boss_ready: Boolean(
          updatedProgress.status !== "mastered" &&
            (updatedProgress.streak >= pgStreakTarget ||
              isBossStageDue(updatedProgress.bossDueAt)),
        ),
        gap_flag: updatedProgress.gapFlag,
      },
      step_down_node_id: progressRes.stepDownNodeId,
      newly_unlocked_nodes: newlyUnlocked,
      quest_map: nextMap,
    };

    // Atomic idempotency insert FIRST — prevents double XP / progress / caps on concurrent retries.
    const insertRes = await pool.query<{ id: string }>(
      `INSERT INTO transcript_turns (
        session_id, node_id, card_seed, scenario_fingerprint, role, input_mode,
        content, intent, error_code, confidence, reflection_tag,
        idempotency_key, response_cache
      ) VALUES ($1, $2, $3, $4, 'child', $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
      ON CONFLICT (idempotency_key) DO NOTHING
      RETURNING id`,
      [
        input.session_id,
        input.node_id,
        input.card_seed,
        scenarioFingerprint,
        input.input_mode,
        turnContent,
        intent,
        errorCode,
        input.confidence ?? null,
        input.reflection_tag ?? null,
        input.idempotency_key,
        JSON.stringify(enrichedPayload),
      ],
    );

    if (!insertRes.rowCount || insertRes.rowCount === 0) {
      const winner = await pool.query<{ response_cache: unknown }>(
        `SELECT t.response_cache
         FROM transcript_turns t
         JOIN sessions s ON s.id = t.session_id
         WHERE t.idempotency_key = $1 AND s.child_id = $2
         LIMIT 1`,
        [input.idempotency_key, childId],
      );
      if (winner.rowCount && winner.rowCount > 0 && winner.rows[0].response_cache) {
        return NextResponse.json(winner.rows[0].response_cache);
      }
      return NextResponse.json(
        { error: "Duplicate idempotency key" },
        { status: 409 },
      );
    }

    const turnId = insertRes.rows[0].id;
    if (xpEarned > 0) {
      const totalXp = await addChildXp(pool, childId, xpEarned);
      enrichedPayload.total_xp = totalXp;
      await pool.query(
        `UPDATE transcript_turns SET response_cache = $2::jsonb WHERE id = $1`,
        [turnId, JSON.stringify(enrichedPayload)],
      );
    }

    if (progressRes.shouldSave || !hadNodeProgress) {
      await saveNodeProgress({
        pool,
        childId,
        nodeId: progressNode.id,
        state: updatedProgress,
        evaluatorTag: isTrackAEval ? "deterministic" : "rubric",
        turnId,
      });
    }

    const tz = process.env.FAMILY_TIMEZONE ?? "America/New_York";
    const dateLocal = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    await pool.query(
      `INSERT INTO daily_caps (child_id, date_local, turns_count)
       VALUES ($1, $2, 1)
       ON CONFLICT (child_id, date_local)
       DO UPDATE SET turns_count = daily_caps.turns_count + 1`,
      [childId, dateLocal],
    );

    return NextResponse.json(enrichedPayload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
