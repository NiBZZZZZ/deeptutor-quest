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

function simulateRobotSafe(
  start: BotState,
  commands: readonly RobotCommand[],
  size: number,
): { end: BotState; visited: Set<string>; walkthrough: string[] } | null {
  let state: BotState = { ...start };
  const visited = new Set<string>([tileKey(start.row, start.col)]);
  const walkthrough: string[] = [
    `Start at ${tileLabel(start.row, start.col)} facing ${DIR_LABEL[start.dir]}.`,
  ];

  for (let idx = 0; idx < commands.length; idx += 1) {
    const cmd = commands[idx];
    const res = applyCommand(state, cmd, size);
    if (!res) return null;
    for (const tile of res.path) {
      visited.add(tileKey(tile.row, tile.col));
    }
    state = res.next;
    walkthrough.push(
      `Step ${idx + 1} (${cmd}): now at ${tileLabel(state.row, state.col)} facing ${DIR_LABEL[state.dir]}.`,
    );
  }

  return { end: state, visited, walkthrough };
}

function simulateRobot(
  start: BotState,
  commands: readonly RobotCommand[],
  size: number,
): { end: BotState; visited: Set<string>; walkthrough: string[] } {
  const result = simulateRobotSafe(start, commands, size);
  if (!result) {
    throw new Error(
      `Robot command exited grid bounds from ${tileLabel(start.row, start.col)} facing ${start.dir}`,
    );
  }
  return result;
}

function buildProgram(
  rng: () => number,
  targetCount: number,
  boostRepeat: boolean,
): { start: BotState; commands: RobotCommand[] } {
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

    let pool = valid.filter((cmd) => {
      if (prev === "TURN RIGHT" && cmd === "TURN LEFT") return false;
      if (prev === "TURN LEFT" && cmd === "TURN RIGHT") return false;
      return true;
    });
    if (pool.length === 0) pool = valid;

    const moves = pool.filter((cmd) => !cmd.startsWith("TURN"));
    const turns = pool.filter((cmd) => cmd.startsWith("TURN"));
    const repeats = pool.filter((cmd) => cmd === "REPEAT 2: FORWARD 1");

    let chosen: RobotCommand;
    if (boostRepeat && repeats.length > 0 && rng() < 0.55) {
      chosen = repeats[0];
    } else if (moves.length > 0 && (moveCount < 2 || prev?.startsWith("TURN") || rng() < 0.65)) {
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

  return { start, commands };
}

function pickWalls(
  rng: () => number,
  excluded: Set<string>,
  minWalls: number,
  maxWalls: number,
): Array<{ row: number; col: number }> {
  const candidates: Array<{ row: number; col: number }> = [];
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      if (!excluded.has(tileKey(row, col))) {
        candidates.push({ row, col });
      }
    }
  }

  const wallTarget = Math.min(randInt(rng, minWalls, maxWalls), candidates.length);
  const walls: Array<{ row: number; col: number }> = [];
  const pool = [...candidates];
  for (let i = 0; i < wallTarget; i += 1) {
    const pickIdx = randInt(rng, 0, pool.length - 1);
    walls.push(pool[pickIdx]);
    pool.splice(pickIdx, 1);
  }
  return walls;
}

export function generateRobotLogic(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const targetCount =
    tier === 1 ? randInt(rng, 3, 4) : tier === 2 ? randInt(rng, 4, 5) : 5;
  const boostRepeat = tier >= 2;

  const { start, commands } = buildProgram(rng, targetCount, boostRepeat);
  const sim = simulateRobot(start, commands, GRID_SIZE);
  const endTileLabel = tileLabel(sim.end.row, sim.end.col);

  const [minWalls, maxWalls] = tier === 1 ? [1, 2] : tier === 2 ? [2, 2] : [2, 3];
  const walls = pickWalls(rng, sim.visited, minWalls, maxWalls);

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

export function generateRobotDebug(cardSeed: string, tier: 1 | 2 | 3 = 1): GeneratorOutput {
  const rng = createRng(cardSeed);
  const targetCount = tier === 1 ? 3 : tier === 2 ? 4 : randInt(rng, 4, 5);

  let chosenStart: BotState | null = null;
  let chosenCommands: RobotCommand[] | null = null;
  let chosenSim: { end: BotState; visited: Set<string>; walkthrough: string[] } | null = null;
  let decoyTile: { row: number; col: number } | null = null;
  let bugReason = "";

  // Deterministically search for a clean program with a real single-command bug decoy in bounds
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const candidate = buildProgram(rng, targetCount, tier >= 2);
    const sim = simulateRobotSafe(candidate.start, candidate.commands, GRID_SIZE);
    if (!sim) continue;

    for (let i = 0; i < candidate.commands.length; i += 1) {
      const origCmd = candidate.commands[i];
      let mutatedCmd: RobotCommand | null = null;
      if (origCmd === "TURN RIGHT") mutatedCmd = "TURN LEFT";
      else if (origCmd === "TURN LEFT") mutatedCmd = "TURN RIGHT";
      else if (origCmd === "REPEAT 2: FORWARD 1") mutatedCmd = "FORWARD 1";
      if (!mutatedCmd) continue;

      const buggy = [...candidate.commands];
      buggy[i] = mutatedCmd;
      const buggySim = simulateRobotSafe(candidate.start, buggy, GRID_SIZE);
      if (
        buggySim &&
        (buggySim.end.row !== sim.end.row || buggySim.end.col !== sim.end.col)
      ) {
        chosenStart = candidate.start;
        chosenCommands = candidate.commands;
        chosenSim = sim;
        decoyTile = { row: buggySim.end.row, col: buggySim.end.col };
        bugReason = `A rookie coder traced step ${i + 1} as ${mutatedCmd} instead of ${origCmd}`;
        break;
      }
    }

    if (chosenStart) break;
  }

  // Fallback guaranteed deterministic in-bounds case with a clear reversed-turn decoy
  if (!chosenStart || !chosenCommands || !chosenSim || !decoyTile) {
    chosenStart = { row: 2, col: 1, dir: "N" };
    chosenCommands = ["FORWARD 1", "TURN RIGHT", "FORWARD 1"];
    chosenSim = simulateRobot(chosenStart, chosenCommands, GRID_SIZE);
    decoyTile = { row: 1, col: 0 };
    bugReason = "A rookie coder traced step 2 as TURN LEFT instead of TURN RIGHT";
  }

  const endLabel = tileLabel(chosenSim.end.row, chosenSim.end.col);
  const decoyLabel = tileLabel(decoyTile.row, decoyTile.col);

  const excluded = new Set(chosenSim.visited);
  excluded.add(tileKey(decoyTile.row, decoyTile.col));
  const walls = pickWalls(rng, excluded, 1, tier === 3 ? 2 : 1);

  const prompt = `Debug alert! ${bugReason} and predicted ${decoyLabel}. Starting at ${tileLabel(chosenStart.row, chosenStart.col)} facing ${DIR_LABEL[chosenStart.dir]}, which tile does the program ACTUALLY land on?`;

  return {
    node_id: "eng-robot-debug",
    card_seed: cardSeed,
    prompt,
    widget: {
      kind: "robot_grid",
      size: GRID_SIZE,
      start: chosenStart,
      walls,
      commands: chosenCommands,
      prompt: `Ignore the buggy guess (${decoyLabel}). Trace every real command carefully.`,
    },
    answer: { kind: "choice", value: endLabel },
    vocab_hints: ["debug", "bug", "trace", "command", "grid"],
    static_hints: {
      logic_contradiction: `Double-check every turn! Right turns clockwise (N→E→S→W), Left turns counter-clockwise (N→W→S→E).`,
      logic_missing_constraint: `Re-read the command list slowly—do NOT skip repeats or flip left/right.`,
      default: `Start at ${tileLabel(chosenStart.row, chosenStart.col)} facing ${DIR_LABEL[chosenStart.dir]} and re-trace command 1 (${chosenCommands[0]}) yourself.`,
    },
    walkthrough_steps: [
      ...chosenSim.walkthrough,
      `Debug check: the buggy guess was ${decoyLabel}, but the real program lands on ${endLabel}.`,
    ],
  };
}

export const ROBOT_GENERATORS: Record<string, (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput> = {
  "eng-robot-logic": generateRobotLogic,
  "eng-robot-debug": generateRobotDebug,
};
