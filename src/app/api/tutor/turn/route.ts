import { NextRequest, NextResponse } from "next/server";
import { requirePairedChild } from "@/admin/auth";
import {
  checkSlidingWindowRateLimit,
  commitBucketBudget,
  reserveBucketBudget,
} from "@/admin/caps";
import skillGraphData from "@/curriculum/skill-graph.json";
import { LOGIC_GENERATORS } from "@/curriculum/generators/logic";
import { MATH_GENERATORS } from "@/curriculum/generators/math";
import { REAL_WORLD_GENERATORS } from "@/curriculum/generators/real-world";
import { ROBOT_GENERATORS } from "@/curriculum/generators/robot";
import { getTrackBCard } from "@/curriculum/track-b-cards";
import { runSocraticCoach } from "@/eval/coach";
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
  loadChildProgressMap,
  saveNodeProgress,
} from "@/lib/progress-db";
import { buildQuestMapView } from "@/session/quest-map";
import { XP_ASSISTED, XP_BOSS_DEFEAT, XP_FIRST_TRY } from "@/session/ranks";
import { applyCardOutcome, computeArcPhase, isBossStageDue } from "@/session/state-machine";
import {
  TutorTurnRequestSchema,
  type DiagnosticContext,
  type ErrorCode,
  type SkillNode,
} from "@/lib/types";

const NODES = skillGraphData as SkillNode[];
const TRACK_A_GENERATORS = {
  ...MATH_GENERATORS,
  ...LOGIC_GENERATORS,
  ...REAL_WORLD_GENERATORS,
  ...ROBOT_GENERATORS,
};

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

    const input = parsed.data;
    const tierMatch = input.card_seed.match(/:t([123]):/);
    const tier = (tierMatch ? Number(tierMatch[1]) : 1) as 1 | 2 | 3;
    const node = NODES.find((n) => n.id === input.node_id);
    if (!node) {
      return NextResponse.json({ error: "Unknown skill node" }, { status: 404 });
    }

    if (isDevMemoryMode()) {
      const store = getDevStore();
      const cached = store.idempotencyCache.get(input.idempotency_key);
      if (cached) {
        return NextResponse.json(cached);
      }

      const currentProgress =
        store.progress.get(node.id) ?? getDefaultNodeProgress();
      const rawDevArcPhase = computeArcPhase(store.activeSeconds);
      const devArcPhase: DiagnosticContext["pacing_state"]["arc_phase"] =
        rawDevArcPhase === "wrapped" ? "closer" : rawDevArcPhase;
      const devStrikeCount: 0 | 1 =
        currentProgress.consecutiveFailures >= 1 ? 1 : 0;

      let payload: Record<string, unknown>;
      let errorCode: ErrorCode | null = null;
      let turnPrompt = "";
      let turnContent = input.answer;
      let skipOutcome = false;

      if (node.track === "A") {
        const gen = TRACK_A_GENERATORS[node.id];
        if (!gen) {
          return NextResponse.json({ error: "Generator not found" }, { status: 404 });
        }
        const generated = gen(input.card_seed, tier);
        turnPrompt = generated.prompt;

        if (input.request_hint) {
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
        if (verdict.correct) {
          payload = {
            correct: true,
            evaluator_tag: "deterministic",
            intent: "on_task",
            reply: "Solved! No hints needed.",
            llm_called: false,
            coach_source: "deterministic",
          };
        } else if (input.is_boss_attempt) {
          payload = {
            correct: false,
            boss_failed: true,
            evaluator_tag: "deterministic",
            error_code: verdict.error_code,
            intent: "on_task",
            reply:
              "Guardian blocked that hit! Review one practice card and try the Boss Stage again.",
            hint_count: input.hint_count,
            llm_called: false,
            coach_source: "boss_block",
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
        const card = getTrackBCard(node.id, input.card_seed);
        turnPrompt = card.prompt;
        if (card.rung === 1) {
          const idx = Number(input.answer);
          const correct = idx === card.correct_sentence_index;
          if (!Number.isNaN(idx) && card.sentences[idx]) {
            turnContent = card.sentences[idx];
          }
          const bossBlocked = Boolean(input.is_boss_attempt && !correct);
          errorCode = correct ? null : "missing_evidence";
          payload = {
            correct,
            ...(bossBlocked ? { boss_failed: true } : {}),
            evaluator_tag: "deterministic",
            error_code: errorCode,
            intent: "on_task",
            reply: correct
              ? card.why_clue
                ? `You found the clue! ${card.why_clue}`
                : "You found the exact clue sentence!"
              : bossBlocked
                ? "Guardian blocked that hit! Review one practice card and try the Boss Stage again."
                : "Re-read the passage carefully and tap the exact clue sentence that answers the question.",
            llm_called: false,
            coach_source: bossBlocked ? "boss_block" : "deterministic",
          };
        } else if (process.env.GEMINI_API_KEY) {
          const graded = await gradeTrackBRubric({
            passage: card.passage,
            prompt: card.prompt,
            childResponse: input.answer,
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
            const passed =
              graded.result.has_claim &&
              graded.result.reason_supports_claim &&
              graded.result.cites_specific_detail;
            const bossBlocked = Boolean(input.is_boss_attempt && !passed);
            errorCode = !graded.result.has_claim
              ? "missing_claim"
              : !graded.result.reason_supports_claim
                ? "weak_reason"
                : !graded.result.cites_specific_detail
                  ? "missing_evidence"
                  : null;
            payload = {
              correct: passed,
              ...(bossBlocked ? { boss_failed: true } : {}),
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
          const bossBlocked = Boolean(input.is_boss_attempt && !devPassed);
          payload = {
            correct: devPassed,
            ...(bossBlocked ? { boss_failed: true } : {}),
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

      const prevMap = serializeQuestMap(store);
      const prevUnlocked = new Set(
        prevMap.filter((n) => n.status !== "locked").map((n) => n.id),
      );
      const isCorrect = payload.correct === true;
      const bossFailed = payload.boss_failed === true;
      const shouldRecordOutcome =
        !skipOutcome && (isCorrect || bossFailed || input.hint_count >= 2);
      let stepDownNodeId: string | null = null;
      let updatedProgress = currentProgress;

      if (!store.progress.has(node.id)) {
        store.progress.set(node.id, currentProgress);
      }

      if (shouldRecordOutcome) {
        const outcome = applyCardOutcome({
          node,
          current: currentProgress,
          passedUnassisted: isCorrect && input.hint_count === 0,
          isBossAttempt: Boolean(input.is_boss_attempt),
        });
        updatedProgress = outcome.nextState;
        stepDownNodeId = outcome.stepDownNodeId;

        // In dev preview mode, make Boss Stage playable immediately after 3 solves.
        if (updatedProgress.streak >= 3 && updatedProgress.status !== "mastered") {
          updatedProgress.bossDueAt = new Date(0);
        }

        store.progress.set(node.id, updatedProgress);
      }

      const nextMap = serializeQuestMap(store);
      const newlyUnlocked = nextMap
        .filter((n) => n.status !== "locked" && !prevUnlocked.has(n.id))
        .map((n) => ({ id: n.id, title: n.title }));
      const xpEarned = isCorrect
        ? Boolean(input.is_boss_attempt)
          ? XP_BOSS_DEFEAT
          : input.hint_count === 0
            ? XP_FIRST_TRY
            : XP_ASSISTED
        : 0;

      const enrichedPayload = {
        ...payload,
        xp_earned: xpEarned,
        node_progress: {
          status: updatedProgress.status,
          streak: updatedProgress.streak,
          boss_ready: Boolean(
            updatedProgress.status !== "mastered" &&
              (updatedProgress.streak >= 3 || isBossStageDue(updatedProgress.bossDueAt)),
          ),
          gap_flag: updatedProgress.gapFlag,
        },
        step_down_node_id: stepDownNodeId,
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

    const pool = getPool();

    // Idempotency replay check
    const existing = await pool.query<{ response_cache: unknown }>(
      `SELECT response_cache
       FROM transcript_turns
       WHERE idempotency_key = $1
       LIMIT 1`,
      [input.idempotency_key],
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

    const progressMap = await loadChildProgressMap(pool, childId);
    const prevMap = buildQuestMapView(NODES, progressMap);
    const prevUnlocked = new Set(
      prevMap.filter((n) => n.status !== "locked").map((n) => n.id),
    );
    const currentProgress = progressMap.get(node.id) ?? getDefaultNodeProgress();
    const strikeCount: 0 | 1 =
      currentProgress.consecutiveFailures >= 1 ? 1 : 0;

    let responsePayload: Record<string, unknown>;
    let intent: "on_task" | "off_topic" | "give_me_answer" = "on_task";
    let errorCode: ErrorCode | null = null;
    let turnPrompt = "";
    let turnContent = input.answer;
    let skipOutcome = false;

    if (node.track === "A") {
      const gen = TRACK_A_GENERATORS[node.id];
      if (!gen) {
        return NextResponse.json({ error: "Generator not found" }, { status: 404 });
      }
      const generated = gen(input.card_seed, tier);
      turnPrompt = generated.prompt;

      if (input.request_hint) {
        const reservation = await reserveBucketBudget("llm", 1);
        if (!reservation.allowed) {
          return NextResponse.json({
            correct: false,
            evaluator_tag: "deterministic",
            intent: "on_task",
            reply: generated.static_hints.default,
            hint_count: Math.min(2, input.hint_count + 1),
            cap_reached: true,
            llm_called: false,
            coach_source: "static",
          });
        }
        const diagnostic: DiagnosticContext = {
          skill_status: currentProgress.status,
          recent_error_codes: [],
          pacing_state: {
            arc_phase: "frontier",
            hint_count: input.hint_count,
            strike_count: strikeCount,
          },
        };
        const coached = await runSocraticCoach({
          prompt: generated.prompt,
          childAnswer: input.answer.trim() || "(asked for a hint)",
          canonicalAnswer: generated.answer.value,
          hintCount: input.hint_count,
          diagnostic,
          errorCode: null,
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
          hint_count: Math.min(2, input.hint_count + 1),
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

      if (verdict.correct) {
        responsePayload = {
          correct: true,
          evaluator_tag: "deterministic",
          intent: "on_task",
          reply: "Solved! No hints needed.",
          llm_called: false,
          coach_source: "deterministic",
        };
      } else if (input.is_boss_attempt) {
        responsePayload = {
          correct: false,
          boss_failed: true,
          evaluator_tag: "deterministic",
          error_code: verdict.error_code,
          intent: "on_task",
          reply:
            "Guardian blocked that hit! Review one practice card and try the Boss Stage again.",
          hint_count: input.hint_count,
          llm_called: false,
          coach_source: "boss_block",
        };
      } else if (input.hint_count >= 2) {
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
              arc_phase: "frontier",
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
      const card = getTrackBCard(node.id, input.card_seed);
      turnPrompt = card.prompt;
      if (card.rung === 1) {
        const idx = Number(input.answer);
        const correct = idx === card.correct_sentence_index;
        if (!Number.isNaN(idx) && card.sentences[idx]) {
          turnContent = card.sentences[idx];
        }
        const bossBlocked = Boolean(input.is_boss_attempt && !correct);
        errorCode = correct ? null : "missing_evidence";
        responsePayload = {
          correct,
          ...(bossBlocked ? { boss_failed: true } : {}),
          evaluator_tag: "deterministic",
          error_code: errorCode,
          intent: "on_task",
          reply: correct
            ? card.why_clue
              ? `You found the clue! ${card.why_clue}`
              : "You found the exact clue sentence!"
            : bossBlocked
              ? "Guardian blocked that hit! Review one practice card and try the Boss Stage again."
              : "Re-read the passage carefully and tap the exact clue sentence that answers the question.",
          llm_called: false,
          coach_source: bossBlocked ? "boss_block" : "deterministic",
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
            const passed =
              graded.result.has_claim &&
              graded.result.reason_supports_claim &&
              graded.result.cites_specific_detail;
            const bossBlocked = Boolean(input.is_boss_attempt && !passed);
            errorCode = !graded.result.has_claim
              ? "missing_claim"
              : !graded.result.reason_supports_claim
                ? "weak_reason"
                : !graded.result.cites_specific_detail
                  ? "missing_evidence"
                  : null;
            responsePayload = {
              correct: passed,
              ...(bossBlocked ? { boss_failed: true } : {}),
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

    const isCorrect = responsePayload.correct === true;
    const bossFailed = responsePayload.boss_failed === true;
    const shouldRecordOutcome =
      !skipOutcome && (isCorrect || bossFailed || input.hint_count >= 2);
    const hadNodeProgress = progressMap.has(node.id);
    let stepDownNodeId: string | null = null;
    let updatedProgress = currentProgress;

    if (shouldRecordOutcome) {
      const outcome = applyCardOutcome({
        node,
        current: currentProgress,
        passedUnassisted: isCorrect && input.hint_count === 0,
        isBossAttempt: Boolean(input.is_boss_attempt),
      });
      updatedProgress = outcome.nextState;
      stepDownNodeId = outcome.stepDownNodeId;
      progressMap.set(node.id, updatedProgress);
    } else if (!hadNodeProgress) {
      progressMap.set(node.id, currentProgress);
    }

    const nextMap = buildQuestMapView(NODES, progressMap);
    const newlyUnlocked = nextMap
      .filter((n) => n.status !== "locked" && !prevUnlocked.has(n.id))
      .map((n) => ({ id: n.id, title: n.title }));

    const xpEarned = isCorrect
      ? Boolean(input.is_boss_attempt)
        ? XP_BOSS_DEFEAT
        : input.hint_count === 0
          ? XP_FIRST_TRY
          : XP_ASSISTED
      : 0;
    const totalXp = xpEarned > 0 ? await addChildXp(pool, childId, xpEarned) : undefined;

    const enrichedPayload = {
      ...responsePayload,
      prompt: turnPrompt,
      xp_earned: xpEarned,
      ...(totalXp !== undefined ? { total_xp: totalXp } : {}),
      node_progress: {
        status: updatedProgress.status,
        streak: updatedProgress.streak,
        boss_ready: Boolean(
          updatedProgress.status !== "mastered" &&
            (updatedProgress.streak >= 3 || isBossStageDue(updatedProgress.bossDueAt)),
        ),
        gap_flag: updatedProgress.gapFlag,
      },
      step_down_node_id: stepDownNodeId,
      newly_unlocked_nodes: newlyUnlocked,
      quest_map: nextMap,
    };

    const insertRes = await pool.query<{ id: string }>(
      `INSERT INTO transcript_turns (
        session_id, node_id, card_seed, role, input_mode,
        content, intent, error_code, idempotency_key, response_cache
      ) VALUES ($1, $2, $3, 'child', $4, $5, $6, $7, $8, $9::jsonb)
      ON CONFLICT (idempotency_key) DO NOTHING
      RETURNING id`,
      [
        input.session_id,
        input.node_id,
        input.card_seed,
        input.input_mode,
        turnContent,
        intent,
        errorCode,
        input.idempotency_key,
        JSON.stringify(enrichedPayload),
      ],
    );

    const turnId = insertRes.rows[0]?.id ?? null;
    if (shouldRecordOutcome || !hadNodeProgress) {
      await saveNodeProgress({
        pool,
        childId,
        nodeId: node.id,
        state: updatedProgress,
        evaluatorTag: node.evaluator_type,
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
