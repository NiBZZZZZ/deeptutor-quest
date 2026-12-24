import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePairedChild, requireParent } from "@/admin/auth";
import { getPool } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import { addChildXp } from "@/lib/progress-db";
import {
  countKidPuzzlesCreatedToday,
  createKidPuzzle,
  getKidPuzzleById,
  listKidPuzzlesForChild,
  listParentPuzzles,
  solveKidPuzzle,
} from "@/lib/progress-db";
import {
  checkKidPuzzleAnswer,
  validateAndBuildKidPuzzle,
} from "@/lib/puzzle-studio";

const CreatePuzzleSchema = z.object({
  action: z.literal("create_puzzle"),
  target_role: z.enum(["parent", "sibling"]).default("parent"),
  to_child_id: z.string().uuid().optional().nullable(),
  puzzle_type: z.enum(["balance_scale", "robot_maze", "sneaky_claim"]),
  title: z.string().min(1).max(120).optional(),
  prompt: z.string().min(1).max(1000).optional(),
  x: z.number().int().min(2).max(15).optional(),
  count: z.number().int().min(1).max(3).optional(),
  bonus: z.number().int().min(0).max(15).optional(),
  unknown_label: z.string().max(6).optional(),
  start: z
    .object({
      row: z.number().int().min(0).max(3),
      col: z.number().int().min(0).max(3),
      dir: z.enum(["N", "E", "S", "W"]),
    })
    .optional(),
  walls: z
    .array(
      z.object({
        row: z.number().int().min(0).max(3),
        col: z.number().int().min(0).max(3),
      }),
    )
    .max(6)
    .optional(),
  commands: z
    .array(z.enum(["FORWARD 1", "FORWARD 2", "TURN RIGHT", "TURN LEFT"]))
    .min(3)
    .max(5)
    .optional(),
  claim_text: z.string().min(5).max(280).optional(),
  options: z.tuple([z.string(), z.string(), z.string()]).optional(),
  correct_index: z.number().int().min(0).max(2).optional(),
});

const SolvePuzzleSchema = z.object({
  action: z.literal("solve_puzzle"),
  puzzle_id: z.string().uuid(),
  solver_response: z.string().min(1).max(500),
  parent_reaction: z.string().max(300).optional().nullable(),
  as_parent: z.boolean().optional(),
});

const StudioPostSchema = z.discriminatedUnion("action", [
  CreatePuzzleSchema,
  SolvePuzzleSchema,
]);

export async function GET(req: NextRequest) {
  try {
    const scope = req.nextUrl.searchParams.get("scope");
    if (scope === "parent") {
      await requireParent();
      if (isDevMemoryMode()) {
        return NextResponse.json({ puzzles: [] });
      }
      const pool = getPool();
      const puzzles = await listParentPuzzles(pool);
      return NextResponse.json({ puzzles });
    }

    const { childId } = await requirePairedChild();
    if (isDevMemoryMode()) {
      return NextResponse.json({ incoming: [], created: [] });
    }
    const pool = getPool();
    const all = await listKidPuzzlesForChild(pool, childId);
    const incoming = all
      .filter((p) => p.target_role === "sibling" && p.target_child_id === childId)
      .map(({ canonical_answer: _hidden, ...rest }) => {
        void _hidden;
        return rest;
      });
    const created = all.filter((p) => p.creator_child_id === childId);
    return NextResponse.json({ incoming, created });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parsed = StudioPostSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const body = parsed.data;

    if (body.action === "create_puzzle") {
      const { childId } = await requirePairedChild();
      if (body.target_role === "sibling") {
        if (!body.to_child_id) {
          return NextResponse.json(
            { error: "to_child_id is required for sibling puzzles" },
            { status: 400 },
          );
        }
        if (body.to_child_id === childId) {
          return NextResponse.json(
            { error: "Cannot send a puzzle to yourself" },
            { status: 400 },
          );
        }
      }

      const built = validateAndBuildKidPuzzle({
        puzzle_type: body.puzzle_type,
        title: body.title,
        prompt: body.prompt,
        x: body.x,
        count: body.count,
        bonus: body.bonus,
        unknown_label: body.unknown_label,
        start: body.start,
        walls: body.walls,
        commands: body.commands,
        claim_text: body.claim_text,
        options: body.options,
        correct_index: body.correct_index,
      });
      if (!built || ("ok" in built && built.ok === false)) {
        return NextResponse.json(
          { error: (built as { error?: string } | null)?.error ?? "Invalid puzzle" },
          { status: 400 },
        );
      }

      if (isDevMemoryMode()) {
        return NextResponse.json({
          puzzle: built,
          xp_awarded: 15,
          dev_memory_mode: true,
        });
      }

      const pool = getPool();
      const createdToday = await countKidPuzzlesCreatedToday(pool, childId);
      const builtData = built.data;
      const puzzle = await createKidPuzzle(pool, {
        creatorChildId: childId,
        targetRole: body.target_role,
        targetChildId:
          body.target_role === "sibling" ? (body.to_child_id ?? null) : null,
        puzzleType: builtData.puzzle_type,
        title: builtData.title,
        payload: builtData.payload,
        canonicalAnswer: builtData.canonical_answer,
      });

      const xpAwarded = createdToday < 3 ? 15 : 0;
      if (xpAwarded > 0) {
        await addChildXp(pool, childId, xpAwarded);
      }

      return NextResponse.json({
        puzzle,
        xp_awarded: xpAwarded,
      });
    }

    // solve_puzzle
    const isParentSolve = Boolean(body.as_parent);
    let actorChildId: string | null = null;
    if (isParentSolve) {
      await requireParent();
    } else {
      const paired = await requirePairedChild();
      actorChildId = paired.childId;
    }

    if (isDevMemoryMode()) {
      return NextResponse.json({
        correct: false,
        xp_awarded: 0,
        dev_memory_mode: true,
      });
    }

    const pool = getPool();
    const puzzle = await getKidPuzzleById(pool, body.puzzle_id);
    if (!puzzle) {
      return NextResponse.json({ error: "Puzzle not found" }, { status: 404 });
    }

    if (isParentSolve) {
      if (puzzle.target_role !== "parent") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else if (puzzle.target_child_id !== actorChildId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const wasOpen = puzzle.status === "open";
    const correct = checkKidPuzzleAnswer(
      puzzle.puzzle_type,
      puzzle.canonical_answer,
      body.solver_response,
    );

    const updated =
      correct || isParentSolve
        ? await solveKidPuzzle(
            pool,
            puzzle.id,
            body.solver_response,
            isParentSolve ? (body.parent_reaction ?? null) : null,
          )
        : null;

    let xpAwarded = 0;
    if (wasOpen && correct) {
      if (isParentSolve) {
        xpAwarded = 10;
        await addChildXp(pool, puzzle.creator_child_id, xpAwarded);
      } else if (actorChildId) {
        xpAwarded = 15;
        await addChildXp(pool, actorChildId, xpAwarded);
      }
    }

    const responsePuzzle =
      !isParentSolve && !correct
        ? (() => {
            const { canonical_answer: _hidden, ...rest } = updated ?? puzzle;
            void _hidden;
            return rest;
          })()
        : (updated ?? puzzle);

    return NextResponse.json({
      puzzle: responsePuzzle,
      correct,
      xp_awarded: xpAwarded,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
