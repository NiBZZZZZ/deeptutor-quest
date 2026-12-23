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

function simulateExtendedSafe(
  start: BotState,
  commands: readonly string[],
  size: number,
  walls: readonly { row: number; col: number }[],
): {
  end: BotState;
  visited: Set<string>;
  walkthrough: string[];
  wallSensorTriggered: boolean;
} | null {
  const wallSet = new Set(walls.map((w) => tileKey(w.row, w.col)));
  let state: BotState = { ...start };
  const visited = new Set<string>([tileKey(start.row, start.col)]);
  const walkthrough: string[] = [
    `Start at ${tileLabel(start.row, start.col)} facing ${DIR_LABEL[start.dir]}.`,
  ];
  let wallSensorTriggered = false;

  const isBlocked = (row: number, col: number): boolean =>
    !inBounds(row, col, size) || wallSet.has(tileKey(row, col));

  const execSingle = (rawCmd: string, stepLabel: string): boolean => {
    const cmd = rawCmd.trim().toUpperCase();
    const { dr, dc } = DIR_DELTA[state.dir];
    const aheadRow = state.row + dr;
    const aheadCol = state.col + dc;
    const blocked = isBlocked(aheadRow, aheadCol);
    const actualWall = inBounds(aheadRow, aheadCol, size) && wallSet.has(tileKey(aheadRow, aheadCol));

    if (cmd === "IF WALL AHEAD -> TURN RIGHT") {
      if (blocked) {
        if (actualWall) wallSensorTriggered = true;
        state = { ...state, dir: turnRight(state.dir) };
        walkthrough.push(
          `${stepLabel} (${cmd}): wall/edge ahead, turned right to face ${DIR_LABEL[state.dir]} at ${tileLabel(state.row, state.col)}.`,
        );
      } else {
        walkthrough.push(
          `${stepLabel} (${cmd}): path ahead is clear, kept facing ${DIR_LABEL[state.dir]}.`,
        );
      }
      return true;
    }

    if (cmd === "IF WALL AHEAD -> TURN LEFT") {
      if (blocked) {
        if (actualWall) wallSensorTriggered = true;
        state = { ...state, dir: turnLeft(state.dir) };
        walkthrough.push(
          `${stepLabel} (${cmd}): wall/edge ahead, turned left to face ${DIR_LABEL[state.dir]} at ${tileLabel(state.row, state.col)}.`,
        );
      } else {
        walkthrough.push(
          `${stepLabel} (${cmd}): path ahead is clear, kept facing ${DIR_LABEL[state.dir]}.`,
        );
      }
      return true;
    }

    if (cmd === "IF CLEAR AHEAD -> FORWARD 1") {
      if (!blocked) {
        state = { row: aheadRow, col: aheadCol, dir: state.dir };
        visited.add(tileKey(state.row, state.col));
        walkthrough.push(
          `${stepLabel} (${cmd}): clear ahead, moved to ${tileLabel(state.row, state.col)}.`,
        );
      } else {
        if (actualWall) wallSensorTriggered = true;
        walkthrough.push(
          `${stepLabel} (${cmd}): blocked ahead, stayed at ${tileLabel(state.row, state.col)}.`,
        );
      }
      return true;
    }

    if (cmd === "TURN RIGHT") {
      state = { ...state, dir: turnRight(state.dir) };
      walkthrough.push(
        `${stepLabel} (${cmd}): now facing ${DIR_LABEL[state.dir]} at ${tileLabel(state.row, state.col)}.`,
      );
      return true;
    }

    if (cmd === "TURN LEFT") {
      state = { ...state, dir: turnLeft(state.dir) };
      walkthrough.push(
        `${stepLabel} (${cmd}): now facing ${DIR_LABEL[state.dir]} at ${tileLabel(state.row, state.col)}.`,
      );
      return true;
    }

    const fwdMatch = cmd.match(/^FORWARD\s+(\d+)$/);
    if (fwdMatch) {
      const steps = Number(fwdMatch[1]);
      for (let i = 0; i < steps; i += 1) {
        const nextR = state.row + dr;
        const nextC = state.col + dc;
        if (isBlocked(nextR, nextC)) {
          return false;
        }
        state = { row: nextR, col: nextC, dir: state.dir };
        visited.add(tileKey(state.row, state.col));
      }
      walkthrough.push(
        `${stepLabel} (${cmd}): moved to ${tileLabel(state.row, state.col)} facing ${DIR_LABEL[state.dir]}.`,
      );
      return true;
    }

    return false;
  };

  for (let idx = 0; idx < commands.length; idx += 1) {
    const raw = commands[idx].trim().toUpperCase();
    const bracketRepeat = raw.match(/^REPEAT\s+(\d+)\s*:\s*\[(.+)\]$/);
    if (bracketRepeat) {
      const count = Math.max(1, Number(bracketRepeat[1]));
      const innerCmds = bracketRepeat[2]
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
      for (let r = 0; r < count; r += 1) {
        for (let j = 0; j < innerCmds.length; j += 1) {
          if (!execSingle(innerCmds[j], `Step ${idx + 1}.${r + 1}`)) {
            return null;
          }
        }
      }
      continue;
    }

    const singleRepeat = raw.match(/^REPEAT\s+(\d+)\s*:\s*(.+)$/);
    if (singleRepeat) {
      const count = Math.max(1, Number(singleRepeat[1]));
      const inner = singleRepeat[2].trim();
      for (let r = 0; r < count; r += 1) {
        if (!execSingle(inner, `Step ${idx + 1}.${r + 1}`)) {
          return null;
        }
      }
      continue;
    }

    if (!execSingle(raw, `Step ${idx + 1}`)) {
      return null;
    }
  }

  return { end: state, visited, walkthrough, wallSensorTriggered };
}

interface DebugFixScenario {
  start: BotState;
  walls: Array<{ row: number; col: number }>;
  goal: { row: number; col: number };
  commands: string[];
  choices: Array<{ label: string; lineIndex: number; replacement: string }>;
}

const DEBUG_FIX_SCENARIOS: DebugFixScenario[] = [
  {
    start: { row: 2, col: 0, dir: "E" },
    walls: [{ row: 2, col: 2 }],
    goal: { row: 0, col: 1 },
    commands: [
      "FORWARD 1",
      "IF WALL AHEAD -> TURN RIGHT",
      "REPEAT 2: FORWARD 1",
    ],
    choices: [
      { label: "Line 2: change TURN RIGHT to TURN LEFT", lineIndex: 1, replacement: "IF WALL AHEAD -> TURN LEFT" },
      { label: "Line 1: change FORWARD 1 to FORWARD 2", lineIndex: 0, replacement: "FORWARD 2" },
      { label: "Line 3: change REPEAT 2: FORWARD 1 to REPEAT 3: FORWARD 1", lineIndex: 2, replacement: "REPEAT 3: FORWARD 1" },
      { label: "Line 2: change IF WALL AHEAD -> TURN RIGHT to FORWARD 1", lineIndex: 1, replacement: "FORWARD 1" },
    ],
  },
  {
    start: { row: 1, col: 0, dir: "E" },
    walls: [{ row: 1, col: 2 }],
    goal: { row: 3, col: 1 },
    commands: [
      "FORWARD 1",
      "IF WALL AHEAD -> TURN LEFT",
      "REPEAT 2: FORWARD 1",
    ],
    choices: [
      { label: "Line 2: change TURN LEFT to TURN RIGHT", lineIndex: 1, replacement: "IF WALL AHEAD -> TURN RIGHT" },
      { label: "Line 3: change REPEAT 2: FORWARD 1 to FORWARD 1", lineIndex: 2, replacement: "FORWARD 1" },
      { label: "Line 1: change FORWARD 1 to FORWARD 2", lineIndex: 0, replacement: "FORWARD 2" },
      { label: "Line 2: change IF WALL AHEAD -> TURN LEFT to FORWARD 1", lineIndex: 1, replacement: "FORWARD 1" },
    ],
  },
  {
    start: { row: 3, col: 1, dir: "N" },
    walls: [{ row: 1, col: 1 }],
    goal: { row: 2, col: 3 },
    commands: [
      "FORWARD 1",
      "IF WALL AHEAD -> TURN LEFT",
      "REPEAT 2: FORWARD 1",
    ],
    choices: [
      { label: "Line 2: change TURN LEFT to TURN RIGHT", lineIndex: 1, replacement: "IF WALL AHEAD -> TURN RIGHT" },
      { label: "Line 1: change FORWARD 1 to FORWARD 2", lineIndex: 0, replacement: "FORWARD 2" },
      { label: "Line 3: change REPEAT 2: FORWARD 1 to REPEAT 3: FORWARD 1", lineIndex: 2, replacement: "REPEAT 3: FORWARD 1" },
      { label: "Line 2: change IF WALL AHEAD -> TURN LEFT to FORWARD 1", lineIndex: 1, replacement: "FORWARD 1" },
    ],
  },
  {
    start: { row: 0, col: 2, dir: "S" },
    walls: [{ row: 2, col: 2 }],
    goal: { row: 1, col: 0 },
    commands: [
      "FORWARD 1",
      "IF WALL AHEAD -> TURN LEFT",
      "REPEAT 2: FORWARD 1",
    ],
    choices: [
      { label: "Line 2: change TURN LEFT to TURN RIGHT", lineIndex: 1, replacement: "IF WALL AHEAD -> TURN RIGHT" },
      { label: "Line 1: change FORWARD 1 to FORWARD 2", lineIndex: 0, replacement: "FORWARD 2" },
      { label: "Line 3: change REPEAT 2: FORWARD 1 to REPEAT 3: FORWARD 1", lineIndex: 2, replacement: "REPEAT 3: FORWARD 1" },
      { label: "Line 2: change IF WALL AHEAD -> TURN LEFT to FORWARD 1", lineIndex: 1, replacement: "FORWARD 1" },
    ],
  },
];

export function generateCodingLoopsSensors(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);

  if (tier === 1) {
    const presets: Array<{ start: BotState; commands: string[]; walls: Array<{ row: number; col: number }> }> = [
      {
        start: { row: 1, col: 0, dir: "E" },
        commands: ["REPEAT 2: [FORWARD 1, TURN RIGHT]", "FORWARD 1"],
        walls: [{ row: 0, col: 2 }],
      },
      {
        start: { row: 3, col: 0, dir: "N" },
        commands: ["REPEAT 3: FORWARD 1", "TURN RIGHT", "FORWARD 2"],
        walls: [{ row: 2, col: 2 }],
      },
      {
        start: { row: 0, col: 1, dir: "E" },
        commands: ["REPEAT 2: [FORWARD 1, TURN RIGHT]", "FORWARD 1"],
        walls: [{ row: 3, col: 3 }],
      },
      {
        start: { row: 2, col: 2, dir: "W" },
        commands: ["REPEAT 2: FORWARD 1", "TURN RIGHT", "REPEAT 2: FORWARD 1"],
        walls: [{ row: 1, col: 2 }],
      },
    ];
    const picked = presets[randInt(rng, 0, presets.length - 1)];
    const sim = simulateExtendedSafe(picked.start, picked.commands, GRID_SIZE, picked.walls);
    if (!sim) {
      throw new Error("Tier 1 loops preset failed simulation");
    }
    const endLabel = tileLabel(sim.end.row, sim.end.col);
    return {
      node_id: "eng-coding-loops-sensors",
      card_seed: cardSeed,
      prompt: `Trace the loop program starting at ${tileLabel(picked.start.row, picked.start.col)} facing ${DIR_LABEL[picked.start.dir]}. Which tile does the bot finish on?`,
      widget: {
        kind: "robot_grid",
        size: GRID_SIZE,
        start: picked.start,
        walls: picked.walls,
        commands: picked.commands,
        mode: "trace",
        prompt: "REPEAT runs the commands inside it multiple times in order.",
      },
      answer: { kind: "choice", value: endLabel },
      vocab_hints: ["loop", "repeat", "sequence", "trace"],
      static_hints: {
        logic_missing_constraint: "Unroll each REPEAT block step by step so you don't skip a turn or move.",
        default: `Start at ${tileLabel(picked.start.row, picked.start.col)} facing ${DIR_LABEL[picked.start.dir]} and expand "${picked.commands[0]}".`,
      },
      walkthrough_steps: sim.walkthrough,
    };
  }

  if (tier === 2) {
    const presets: Array<{ start: BotState; commands: string[]; walls: Array<{ row: number; col: number }> }> = [
      {
        start: { row: 2, col: 0, dir: "E" },
        walls: [{ row: 2, col: 2 }],
        commands: [
          "FORWARD 1",
          "IF WALL AHEAD -> TURN LEFT",
          "IF CLEAR AHEAD -> FORWARD 1",
          "FORWARD 1",
        ],
      },
      {
        start: { row: 1, col: 0, dir: "E" },
        walls: [{ row: 1, col: 2 }],
        commands: [
          "FORWARD 1",
          "IF WALL AHEAD -> TURN RIGHT",
          "IF CLEAR AHEAD -> FORWARD 1",
          "FORWARD 1",
        ],
      },
      {
        start: { row: 3, col: 1, dir: "N" },
        walls: [{ row: 1, col: 1 }],
        commands: [
          "FORWARD 1",
          "IF WALL AHEAD -> TURN RIGHT",
          "IF CLEAR AHEAD -> FORWARD 1",
          "FORWARD 1",
        ],
      },
      {
        start: { row: 0, col: 2, dir: "S" },
        walls: [{ row: 2, col: 2 }],
        commands: [
          "FORWARD 1",
          "IF WALL AHEAD -> TURN RIGHT",
          "IF CLEAR AHEAD -> FORWARD 1",
          "FORWARD 1",
        ],
      },
    ];
    const picked = presets[randInt(rng, 0, presets.length - 1)];
    const sim = simulateExtendedSafe(picked.start, picked.commands, GRID_SIZE, picked.walls);
    if (!sim || !sim.wallSensorTriggered) {
      throw new Error("Tier 2 sensor preset did not trigger against a wall");
    }
    const endLabel = tileLabel(sim.end.row, sim.end.col);
    return {
      node_id: "eng-coding-loops-sensors",
      card_seed: cardSeed,
      prompt: `Trace the sensor program from ${tileLabel(picked.start.row, picked.start.col)} facing ${DIR_LABEL[picked.start.dir]}. Watch for walls! Which tile does the bot finish on?`,
      widget: {
        kind: "robot_grid",
        size: GRID_SIZE,
        start: picked.start,
        walls: picked.walls,
        commands: picked.commands,
        mode: "trace",
        prompt: "Check IF WALL AHEAD / IF CLEAR AHEAD against the brick walls before moving.",
      },
      answer: { kind: "choice", value: endLabel },
      vocab_hints: ["sensor", "condition", "if", "wall"],
      static_hints: {
        logic_missing_constraint: "Look right in front of the robot before deciding whether an IF block runs.",
        default: `Move forward first, then check whether the tile directly ahead has a brick wall.`,
      },
      walkthrough_steps: sim.walkthrough,
    };
  }

  // Tier 3: Bug-fix mode with exhaustive uniqueness check
  const scenario = DEBUG_FIX_SCENARIOS[randInt(rng, 0, DEBUG_FIX_SCENARIOS.length - 1)];
  const winners: Array<{ label: string; walkthrough: string[] }> = [];
  for (const choice of scenario.choices) {
    const mutated = [...scenario.commands];
    mutated[choice.lineIndex] = choice.replacement;
    const sim = simulateExtendedSafe(scenario.start, mutated, GRID_SIZE, scenario.walls);
    if (sim && sim.end.row === scenario.goal.row && sim.end.col === scenario.goal.col) {
      winners.push({ label: choice.label, walkthrough: sim.walkthrough });
    }
  }
  if (winners.length !== 1) {
    throw new Error(`Debug fix scenario must have exactly 1 winning choice, got ${winners.length}`);
  }
  const winner = winners[0];
  const shuffledChoices = [...scenario.choices.map((c) => c.label)].sort(() => rng() - 0.5);
  const goalLabel = tileLabel(scenario.goal.row, scenario.goal.col);

  return {
    node_id: "eng-coding-loops-sensors",
    card_seed: cardSeed,
    prompt: `Bug fix! This program should guide the robot from ${tileLabel(scenario.start.row, scenario.start.col)} to the star at ${goalLabel} without hitting a wall. Which single fix works?`,
    widget: {
      kind: "robot_grid",
      size: GRID_SIZE,
      start: scenario.start,
      walls: scenario.walls,
      goal: scenario.goal,
      commands: scenario.commands,
      choices: shuffledChoices,
      mode: "debug_fix",
      prompt: `Pick the one edit that lands on ⭐ ${goalLabel} safely.`,
    },
    answer: { kind: "choice", value: winner.label },
    vocab_hints: ["debug", "sensor", "fix", "goal"],
    static_hints: {
      logic_contradiction: `Trace each choice from ${tileLabel(scenario.start.row, scenario.start.col)} and eliminate any that hit a wall or leave the 4×4 grid.`,
      default: `Check what happens at the wall in front of the robot—does it turn toward ${goalLabel} or away from it?`,
    },
    walkthrough_steps: [
      ...winner.walkthrough,
      `Winning fix: "${winner.label}" is the only edit that reaches ⭐ ${goalLabel} safely.`,
    ],
  };
}

export const ROBOT_GENERATORS: Record<string, (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput> = {
  "eng-robot-logic": generateRobotLogic,
  "eng-robot-debug": generateRobotDebug,
  "eng-coding-loops-sensors": generateCodingLoopsSensors,
};
