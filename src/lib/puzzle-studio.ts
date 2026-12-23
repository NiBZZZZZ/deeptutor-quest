import { z } from "zod";
import type { WidgetPayload } from "@/lib/types";

export type KidPuzzleType = "balance_scale" | "robot_maze" | "sneaky_claim";

const RobotDirSchema = z.enum(["N", "E", "S", "W"]);
type RobotDir = z.infer<typeof RobotDirSchema>;

const RobotCommandSchema = z.enum([
  "FORWARD 1",
  "FORWARD 2",
  "TURN RIGHT",
  "TURN LEFT",
]);

const BalanceScaleInputSchema = z.object({
  puzzle_type: z.literal("balance_scale"),
  title: z.string().trim().min(1).max(80).optional(),
  prompt: z.string().trim().min(1).max(240).optional(),
  x: z.number().int().min(2).max(15),
  count: z.number().int().min(1).max(3),
  bonus: z.number().int().min(0).max(15),
  unknown_label: z.string().trim().min(1).max(6).default("x"),
});

const CoordSchema = z.object({
  row: z.number().int().min(0).max(3),
  col: z.number().int().min(0).max(3),
});

const RobotMazeInputSchema = z.object({
  puzzle_type: z.literal("robot_maze"),
  title: z.string().trim().min(1).max(80).optional(),
  prompt: z.string().trim().min(1).max(240).optional(),
  start: z.object({
    row: z.number().int().min(0).max(3),
    col: z.number().int().min(0).max(3),
    dir: RobotDirSchema,
  }),
  walls: z.array(CoordSchema).max(6).default([]),
  commands: z.array(RobotCommandSchema).min(3).max(5),
});

const SneakyClaimInputSchema = z.object({
  puzzle_type: z.literal("sneaky_claim"),
  title: z.string().trim().min(1).max(80).optional(),
  prompt: z.string().trim().min(1).max(240).optional(),
  claim_text: z.string().trim().min(5).max(280),
  options: z.tuple([
    z.string().trim().min(1).max(160),
    z.string().trim().min(1).max(160),
    z.string().trim().min(1).max(160),
  ]),
  correct_index: z.number().int().min(0).max(2),
});

export const KidPuzzleInputSchema = z.discriminatedUnion("puzzle_type", [
  BalanceScaleInputSchema,
  RobotMazeInputSchema,
  SneakyClaimInputSchema,
]);

export type KidPuzzleInput = z.infer<typeof KidPuzzleInputSchema>;

export interface BuiltKidPuzzle {
  puzzle_type: KidPuzzleType;
  title: string;
  prompt: string;
  payload:
    | (WidgetPayload & { question?: string })
    | { kind: "sneaky_claim"; claim_text: string; options: string[]; question?: string };
  canonical_answer: string;
}

const DIR_ORDER: RobotDir[] = ["N", "E", "S", "W"];
const DIR_DELTA: Record<RobotDir, { dr: number; dc: number }> = {
  N: { dr: -1, dc: 0 },
  E: { dr: 0, dc: 1 },
  S: { dr: 1, dc: 0 },
  W: { dr: 0, dc: -1 },
};

function coordToLabel(row: number, col: number): string {
  const rowLetter = String.fromCharCode(65 + row);
  return `${rowLetter}${col + 1}`;
}

export function validateAndBuildKidPuzzle(
  rawInput: unknown,
): { ok: true; data: BuiltKidPuzzle } | { ok: false; error: string } {
  const parsed = KidPuzzleInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid puzzle settings.",
    };
  }

  const input = parsed.data;

  if (input.puzzle_type === "balance_scale") {
    const label = input.unknown_label || "x";
    const left: string[] = [];
    for (let i = 0; i < input.count; i++) left.push(label);
    if (input.bonus > 0) left.push(String(input.bonus));
    const rightTotal = input.count * input.x + input.bonus;
    const right = [String(rightTotal)];

    return {
      ok: true,
      data: {
        puzzle_type: "balance_scale",
        title: input.title || "Kid Balance Scale",
        prompt:
          input.prompt ||
          `Find the value of ${label} that keeps both sides of the scale balanced.`,
        payload: {
          kind: "balance_scale",
          left,
          right,
          unknown_label: label,
          question:
            input.prompt ||
            `Find the value of ${label} that keeps both sides of the scale balanced.`,
        },
        canonical_answer: String(input.x),
      },
    };
  }

  if (input.puzzle_type === "robot_maze") {
    const wallKeys = new Set<string>();
    const uniqueWalls: Array<{ row: number; col: number }> = [];
    for (const w of input.walls) {
      if (w.row === input.start.row && w.col === input.start.col) {
        return { ok: false, error: "A wall cannot sit on the robot's start tile." };
      }
      const key = `${w.row},${w.col}`;
      if (wallKeys.has(key)) {
        return { ok: false, error: "Duplicate wall coordinates are not allowed." };
      }
      wallKeys.add(key);
      uniqueWalls.push(w);
    }

    let row = input.start.row;
    let col = input.start.col;
    let dirIdx = DIR_ORDER.indexOf(input.start.dir);

    for (const cmd of input.commands) {
      if (cmd === "TURN RIGHT") {
        dirIdx = (dirIdx + 1) % 4;
      } else if (cmd === "TURN LEFT") {
        dirIdx = (dirIdx + 3) % 4;
      } else {
        const steps = cmd === "FORWARD 2" ? 2 : 1;
        const delta = DIR_DELTA[DIR_ORDER[dirIdx]];
        for (let s = 0; s < steps; s++) {
          const nextRow = row + delta.dr;
          const nextCol = col + delta.dc;
          if (nextRow < 0 || nextRow > 3 || nextCol < 0 || nextCol > 3) {
            return {
              ok: false,
              error: `Command "${cmd}" walks off the 4×4 grid.`,
            };
          }
          if (wallKeys.has(`${nextRow},${nextCol}`)) {
            return {
              ok: false,
              error: `Command "${cmd}" crashes into a wall at ${coordToLabel(nextRow, nextCol)}.`,
            };
          }
          row = nextRow;
          col = nextCol;
        }
      }
    }

    const endLabel = coordToLabel(row, col);

    return {
      ok: true,
      data: {
        puzzle_type: "robot_maze",
        title: input.title || "Kid Robot Maze",
        prompt:
          input.prompt ||
          "Trace the commands step by step. Which tile does the robot land on?",
        payload: {
          kind: "robot_grid",
          size: 4,
          start: input.start,
          walls: uniqueWalls,
          commands: input.commands,
          prompt:
            input.prompt ||
            "Trace the commands step by step. Which tile does the robot land on?",
          mode: "trace",
        },
        canonical_answer: endLabel,
      },
    };
  }

  return {
    ok: true,
    data: {
      puzzle_type: "sneaky_claim",
      title: input.title || "Kid Sneaky Claim",
      prompt: input.prompt || "Spot what makes this claim sneaky or tricky!",
      payload: {
        kind: "sneaky_claim",
        claim_text: input.claim_text,
        options: [...input.options],
      },
      canonical_answer: String(input.correct_index),
    },
  };
}

export function checkKidPuzzleAnswer(
  puzzleType: KidPuzzleType,
  canonicalAnswer: string,
  submitted: string,
): boolean {
  const normSub = submitted.trim().toUpperCase();
  const normCanon = canonicalAnswer.trim().toUpperCase();
  if (!normSub || !normCanon) return false;

  if (puzzleType === "balance_scale") {
    const a = Number(normSub);
    const b = Number(normCanon);
    return Number.isFinite(a) && Number.isFinite(b) && a === b;
  }

  if (puzzleType === "robot_maze") {
    return normSub.replace(/\s+/g, "") === normCanon.replace(/\s+/g, "");
  }

  return normSub === normCanon;
}
