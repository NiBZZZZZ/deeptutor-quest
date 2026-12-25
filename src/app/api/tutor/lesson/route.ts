import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePairedChild } from "@/admin/auth";
import { commitBucketBudget, reserveBucketBudget } from "@/admin/caps";
import {
  buildDeterministicTwinExample,
  buildExactCardWorkedExample,
  getOrGenerateLessonBlueprint,
  resolveUnmasteredPrerequisite,
} from "@/curriculum/lesson-engine";
import { getSkillNodeById, getTrackAGenerator } from "@/curriculum/registry";
import { leaksCanonicalAnswer } from "@/eval/coach";
import { getPool } from "@/lib/db";
import { getDevStore, isDevMemoryMode } from "@/lib/dev-store";
import { callGeminiLessonQa, getCoachModel } from "@/lib/gemini";
import { getChildProfile, loadChildProgressMap } from "@/lib/progress-db";
import type { GradeBand } from "@/lib/types";

const MAX_QA_PER_LESSON = 3;
const MAX_QA_PER_DAY = 12;

const LessonStartSchema = z.object({
  action: z.literal("start"),
  node_id: z.string().min(1),
  active_card_seed: z.string().optional(),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  skip_prereq_stepdown: z.boolean().optional(),
  use_current_question: z.boolean().optional(),
});

const LessonAskSchema = z.object({
  action: z.literal("ask"),
  node_id: z.string().min(1),
  active_card_seed: z.string().optional(),
  used_current_question: z.boolean().optional(),
  twin_prompt: z.string().min(1).max(600),
  twin_steps: z.array(z.string()).max(6).default([]),
  focused_step_index: z.number().int().min(0).max(6).optional(),
  question: z.string().max(240).optional(),
  mode: z.enum(["simpler", "question"]).default("question"),
  qa_turn_count: z.number().int().min(0).max(10).default(0),
});

const LessonCompleteSchema = z.object({
  action: z.literal("complete"),
  node_id: z.string().min(1),
  skipped: z.boolean().optional(),
});

const LessonRequestSchema = z.discriminatedUnion("action", [
  LessonStartSchema,
  LessonAskSchema,
  LessonCompleteSchema,
]);

export async function POST(req: NextRequest) {
  try {
    const { childId } = await requirePairedChild();
    const rawBody = await req.json();
    const parsed = LessonRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid lesson request", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const body = parsed.data;
    const node = getSkillNodeById(body.node_id);
    if (!node) {
      return NextResponse.json({ error: "Skill node not found" }, { status: 404 });
    }

    const pool = isDevMemoryMode() ? null : getPool();

    if (body.action === "complete") {
      if (pool) {
        await pool
          .query(
            `INSERT INTO lesson_events (child_id, node_id, event_type)
             VALUES ($1, $2, $3)`,
            [childId, node.id, body.skipped ? "skipped" : "completed"],
          )
          .catch(() => {});
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "start") {
      const progressMap = pool
        ? await loadChildProgressMap(pool, childId)
        : getDevStore().progress;
      const profile = pool ? await getChildProfile(pool, childId) : null;
      const gradeBand: GradeBand = profile?.grade_band ?? "g3-5";

      const useCurrent = Boolean(body.use_current_question && body.active_card_seed);
      const prereqNode =
        !useCurrent && !body.skip_prereq_stepdown
          ? resolveUnmasteredPrerequisite(node, progressMap)
          : null;
      const targetNode = prereqNode ?? node;
      const steppedDown = Boolean(prereqNode);

      const [{ blueprint }, twin] = await Promise.all([
        getOrGenerateLessonBlueprint({ pool, node: targetNode, gradeBand }),
        useCurrent && body.active_card_seed
          ? buildExactCardWorkedExample({
              node,
              activeCardSeed: body.active_card_seed,
              tier: body.tier ?? 1,
              pool,
            }).then(
              (exact) =>
                exact ??
                buildDeterministicTwinExample({
                  node,
                  activeCardSeed: body.active_card_seed,
                  tier: body.tier ?? 1,
                }),
            )
          : Promise.resolve(
              buildDeterministicTwinExample({
                node: targetNode,
                activeCardSeed: steppedDown ? undefined : body.active_card_seed,
                tier: body.tier ?? 1,
              }),
            ),
      ]);

      if (useCurrent && body.active_card_seed && pool) {
        await pool
          .query(
            `INSERT INTO card_attempt_state (child_id, node_id, card_seed, attempts, status, locked_at, updated_at)
             VALUES ($1, $2, $3, 0, 'locked', now(), now())
             ON CONFLICT (child_id, card_seed) DO UPDATE
               SET status = 'locked',
                   locked_at = COALESCE(card_attempt_state.locked_at, now()),
                   updated_at = now()`,
            [childId, node.id, body.active_card_seed],
          )
          .catch(() => {});
        await pool
          .query(`DELETE FROM active_cards WHERE child_id = $1 AND node_id = $2`, [
            childId,
            node.id,
          ])
          .catch(() => {});
      }

      if (pool) {
        await pool
          .query(
            `INSERT INTO lesson_events (child_id, node_id, event_type)
             VALUES ($1, $2, $3)`,
            [childId, node.id, steppedDown ? "prereq_stepdown" : "offered"],
          )
          .catch(() => {});
      }

      return NextResponse.json({
        stepped_down: steppedDown,
        used_current_question: useCurrent,
        must_swap_after: useCurrent,
        original_node: { id: node.id, title: node.title },
        target_node: targetNode,
        blueprint,
        twin,
        max_qa_turns: MAX_QA_PER_LESSON,
      });
    }

    // action === "ask"
    if (body.qa_turn_count >= MAX_QA_PER_LESSON) {
      return NextResponse.json({
        capped: true,
        intent: "on_task",
        reply:
          "You've used all 3 quick questions for this mini-lesson! Try the practice problem—you've got this.",
        qa_turn_count: body.qa_turn_count,
      });
    }

    if (pool) {
      const dayRes = await pool.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM lesson_events
         WHERE child_id = $1
           AND event_type = 'qa_turn'
           AND created_at >= now() - interval '24 hours'`,
        [childId],
      );
      if (Number(dayRes.rows[0]?.cnt ?? 0) >= MAX_QA_PER_DAY) {
        return NextResponse.json({
          capped: true,
          intent: "on_task",
          reply:
            "You've reached today's question limit for mini-lessons. Review the steps above and give the problem a try!",
          qa_turn_count: MAX_QA_PER_LESSON,
        });
      }
    }

    const profile = pool ? await getChildProfile(pool, childId) : null;
    const gradeBand: GradeBand = profile?.grade_band ?? "g3-5";

    let activeCanonical: string | null = null;
    if (
      node.track === "A" &&
      body.active_card_seed &&
      body.active_card_seed.startsWith(`${node.id}:`)
    ) {
      const gen = getTrackAGenerator(node.id);
      if (gen) {
        try {
          activeCanonical = gen(body.active_card_seed, 1).answer.value;
        } catch {
          activeCanonical = null;
        }
      }
    }

    if (!process.env.GEMINI_API_KEY?.trim() || isDevMemoryMode()) {
      const stepText =
        body.focused_step_index !== undefined &&
        body.twin_steps[body.focused_step_index]
          ? body.twin_steps[body.focused_step_index]
          : body.twin_steps[0] ?? node.mission;
      return NextResponse.json({
        intent: "on_task",
        reply: `Look at this key step: ${stepText}`,
        qa_turn_count: body.qa_turn_count + 1,
      });
    }

    const reservation = await reserveBucketBudget("llm", 1);
    if (!reservation.allowed) {
      return NextResponse.json({
        capped: true,
        intent: "on_task",
        reply:
          body.twin_steps[body.focused_step_index ?? 0] ??
          "Try reading the worked example one line at a time!",
        qa_turn_count: body.qa_turn_count,
      });
    }

    const studentQuestion =
      body.mode === "simpler"
        ? "Please explain the current step in simpler words with a clear everyday idea."
        : (body.question?.trim() || "Can you explain why we do this step?");

    const systemPrompt = [
      `You are a clear, patient K-12 tutor teaching a ${gradeBand} student during a mini-lesson.`,
      "Explain strictly the worked twin example provided—never solve a different homework problem.",
      "Keep your reply to 2-3 short, crystal-clear sentences.",
      "Never introduce unrelated off-topic chat.",
    ].join("\n");

    const userPrompt = JSON.stringify({
      skill: node.title,
      twin_prompt: body.twin_prompt,
      twin_steps: body.twin_steps,
      focused_step_index: body.focused_step_index ?? 0,
      student_question: studentQuestion,
    });

    const res = await callGeminiLessonQa({ systemPrompt, userPrompt });
    await commitBucketBudget({
      bucket: "llm",
      reservedCents: reservation.reservedCents,
      actualCents: 1,
      vendor: "google",
      modelOrStt: getCoachModel(),
      inputUnits: res.inputTokens,
      outputUnits: res.outputTokens,
    }).catch(() => {});

    let reply = res.data.reply;
    if (!body.used_current_question && activeCanonical && leaksCanonicalAnswer(reply, activeCanonical)) {
      reply =
        "Good question! Focus on the pattern shown in the example steps above, then try applying that exact same method to your problem.";
    }

    if (pool) {
      await pool
        .query(
          `INSERT INTO lesson_events (child_id, node_id, event_type)
           VALUES ($1, $2, 'qa_turn')`,
          [childId, node.id],
        )
        .catch(() => {});
    }

    return NextResponse.json({
      intent: res.data.intent,
      reply,
      qa_turn_count: body.qa_turn_count + 1,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[tutor/lesson] error:", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
