import type { GeneratorOutput } from "@/lib/types";
import { createRng, randInt } from "./prng";

type Dir = "N" | "E" | "S" | "W";

interface BotState {
  row: number;
  col: number;
  dir: Dir;
}

const GRID_SIZE = 4;
const ROW_LABELS = ["A", "B", "C", "D"] as const;
const DIRS: readonly Dir[] = ["N", "E", "S", "W"];

const DIR_DELTA: Record<Dir, { dr: number; dc: number }> = {
  N: { dr: -1, dc: 0 },
  E: { dr: 0, dc: 1 },
  S: { dr: 1, dc: 0 },
  W: { dr: 0, dc: -1 },
};

const DIR_LABEL: Record<Dir, string> = {
  N: "North (↑)",
  E: "East (→)",
  S: "South (↓)",
  W: "West (←)",
};

const ALL_COMMANDS = [
  "FORWARD 1",
  "FORWARD 2",
  "TURN RIGHT",
  "TURN LEFT",
  "REPEAT 2: FORWARD 1",
] as const;

type RobotCommand = (typeof ALL_COMMANDS)[number];

function tileKey(row: number, col: number): string {
  return `${row},${col}`;
}

function tileLabel(row: number, col: number): string {
  return `${ROW_LABELS[row]}${col + 1}`;
}

function inBounds(row: number, col: number, size: number): boolean {
  return row >= 0 && row < size && col >= 0 && col < size;
}

function turnRight(dir: Dir): Dir {
  return DIRS[(DIRS.indexOf(dir) + 1) % 4];
}

function turnLeft(dir: Dir): Dir {
  return DIRS[(DIRS.indexOf(dir) + 3) % 4];
}

function applyCommand(
  state: BotState,
  command: RobotCommand,
  size: number,
): { next: BotState; path: Array<{ row: number; col: number }> } | null {
  if (command === "TURN RIGHT") {
    return { next: { ...state, dir: turnRight(state.dir) }, path: [] };
  }
  if (command === "TURN LEFT") {
    return { next: { ...state, dir: turnLeft(state.dir) }, path: [] };
  }

  const steps = command === "FORWARD 1" ? 1 : 2;
  const { dr, dc } = DIR_DELTA[state.dir];
  const path: Array<{ row: number; col: number }> = [];
  let row = state.row;
  let col = state.col;

  for (let i = 0; i < steps; i += 1) {
    row += dr;
    col += dc;
    if (!inBounds(row, col, size)) {
      return null;
    }
    path.push({ row, col });
  }

  return { next: { row, col, dir: state.dir }, path };
}

function simulateRobot(
  start: BotState,
  commands: readonly RobotCommand[],
  size: number,
): { end: BotState; visited: Set<string>; walkthrough: string[] } {
  let state: BotState = { ...start };
  const visited = new Set<string>([tileKey(start.row, start.col)]);
  const walkthrough: string[] = [
    `Start at ${tileLabel(start.row, start.col)} facing ${DIR_LABEL[start.dir]}.`,
  ];

  commands.forEach((cmd, idx) => {
    const res = applyCommand(state, cmd, size);
    if (!res) {
      throw new Error(`Robot command "${cmd}" exited grid bounds from ${tileLabel(state.row, state.col)} facing ${state.dir}`);
    }
    for (const tile of res.path) {
      visited.add(tileKey(tile.row, tile.col));
    }
    state = res.next;
    walkthrough.push(
      `Step ${idx + 1} (${cmd}): now at ${tileLabel(state.row, state.col)} facing ${DIR_LABEL[state.dir]}.`,
    );
  });

  return { end: state, visited, walkthrough };
}

export function generateRobotLogic(cardSeed: string): GeneratorOutput {
  const rng = createRng(cardSeed);
  const targetCount = randInt(rng, 3, 4);

  const start: BotState = {
    row: randInt(rng, 0, GRID_SIZE - 1),
    col: randInt(rng, 0, GRID_SIZE - 1),
    dir: DIRS[randInt(rng, 0, 3)],
  };

  let state: BotState = { ...start };
  const commands: RobotCommand[] = [];
  let moveCount = 0;

  for (let i = 0; i < targetCount; i += 1) {
    const valid = ALL_COMMANDS.filter((cmd) => applyCommand(state, cmd, GRID_SIZE) !== null);
    const prev = commands[commands.length - 1];

    // Prefer productive moves and avoid pointless immediate turn-backs
    let pool = valid.filter((cmd) => {
      if (prev === "TURN RIGHT" && cmd === "TURN LEFT") return false;
      if (prev === "TURN LEFT" && cmd === "TURN RIGHT") return false;
      return true;
    });
    if (pool.length === 0) pool = valid;

    const moves = pool.filter((cmd) => !cmd.startsWith("TURN"));
    const turns = pool.filter((cmd) => cmd.startsWith("TURN"));

    let chosen: RobotCommand;
    if (moves.length > 0 && (moveCount < 2 || prev?.startsWith("TURN") || rng() < 0.65)) {
      chosen = moves[randInt(rng, 0, moves.length - 1)];
    } else if (turns.length > 0 && rng() < 0.7) {
      chosen = turns[randInt(rng, 0, turns.length - 1)];
    } else {
      chosen = pool[randInt(rng, 0, pool.length - 1)];
    }

    const applied = applyCommand(state, chosen, GRID_SIZE)!;
    state = applied.next;
    if (!chosen.startsWith("TURN")) moveCount += 1;
    commands.push(chosen);
  }

  // Independent full simulation double-check
  const sim = simulateRobot(start, commands, GRID_SIZE);
  const endTileLabel = tileLabel(sim.end.row, sim.end.col);

  // Pick 1–2 walls strictly on UNVISITED tiles
  const unvisited: Array<{ row: number; col: number }> = [];
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      if (!sim.visited.has(tileKey(row, col))) {
        unvisited.push({ row, col });
      }
    }
  }

  const wallTarget = Math.min(randInt(rng, 1, 2), unvisited.length);
  const walls: Array<{ row: number; col: number }> = [];
  const pool = [...unvisited];
  for (let i = 0; i < wallTarget; i += 1) {
    const pickIdx = randInt(rng, 0, pool.length - 1);
    walls.push(pool[pickIdx]);
    pool.splice(pickIdx, 1);
  }

  const prompt = `Trace the bot commands from ${tileLabel(start.row, start.col)} facing ${DIR_LABEL[start.dir]}. Which tile (like B3) does the bot finish on?`;

  return {
    node_id: "eng-robot-logic",
    card_seed: cardSeed,
    prompt,
    widget: {
      kind: "robot_grid",
      size: GRID_SIZE,
      start,
      walls,
      commands,
      prompt: "Follow every command in order. Rows are A–D (top to bottom), columns are 1–4 (left to right).",
    },
    answer: { kind: "choice", value: endTileLabel },
    vocab_hints: ["forward", "turn", "repeat", "loop", "command"],
    static_hints: {
      logic_contradiction: `Remember which way the bot is facing after each turn: N moves up a row, S down, E right, W left.`,
      logic_missing_constraint: `"REPEAT 2: FORWARD 1" moves 2 tiles straight ahead in the current direction.`,
      default: `Start at ${tileLabel(start.row, start.col)} facing ${DIR_LABEL[start.dir]}, then trace step 1 (${commands[0]}) before moving to the next command.`,
    },
    walkthrough_steps: sim.walkthrough,
  };
}

export const ROBOT_GENERATORS: Record<string, (seed: string) => GeneratorOutput> = {
  "eng-robot-logic": generateRobotLogic,
};
