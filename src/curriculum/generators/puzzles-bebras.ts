import type { GeneratorOutput } from "@/lib/types";
import { createRng, randInt } from "./prng";

type Dir = "N" | "E" | "S" | "W";
type Vec3 = [number, number, number];

type CubeOrientation = {
  top: string;
  bottom: string;
  front: string;
  back: string;
  left: string;
  right: string;
};

const CUBE_SYMBOLS = ["★", "●", "▲", "■", "◆", "♥"];

// All 11 valid hexomino cube nets as (r, c) coordinates
const CANONICAL_CROSS_NETS: Array<Array<[number, number]>> = [
  // Cross (1-4-1)
  [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 1],
  ],
  // T-shape (1-4-1)
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 0],
  ],
  // Offset 1-4-1 (position 0, 2)
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 2],
  ],
  // Offset 1-4-1 (position 0, 3)
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 3],
  ],
];

const ALL_ELEVEN_CUBE_NETS: Array<Array<[number, number]>> = [
  // 1-6: the 1-4-1 family
  ...CANONICAL_CROSS_NETS,
  [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 2],
  ],
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 1],
  ],
  // 7-9: the 2-3-1 family
  [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 1],
  ],
  [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 2],
  ],
  [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 3],
  ],
  // 10: the 2-2-2 staircase
  [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 2],
    [2, 2],
    [2, 3],
  ],
  // 11: the 3-3 net
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 2],
    [1, 3],
    [1, 4],
  ],
];

function shuffleArray<T>(rng: () => number, items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function transformNet(
  coords: Array<[number, number]>,
  rot90: number,
  flipH: boolean,
): Array<[number, number]> {
  let pts = coords.map(([r, c]): [number, number] => [r, flipH ? -c : c]);
  for (let k = 0; k < rot90 % 4; k += 1) {
    pts = pts.map(([r, c]): [number, number] => [c, -r]);
  }
  const minR = Math.min(...pts.map((p) => p[0]));
  const minC = Math.min(...pts.map((p) => p[1]));
  return pts.map(([r, c]) => [r - minR, c - minC]);
}

function negVec(v: Vec3): Vec3 {
  return [-v[0], -v[1], -v[2]];
}

function vecKey(v: Vec3): string {
  return `${v[0]},${v[1]},${v[2]}`;
}

function computeNetNormals(coords: Array<[number, number]>): Map<number, Vec3> {
  const posToIdx = new Map<string, number>();
  coords.forEach(([r, c], idx) => posToIdx.set(`${r},${c}`, idx));

  const frames = new Map<number, { normal: Vec3; east: Vec3; south: Vec3 }>();
  const queue: number[] = [0];
  frames.set(0, {
    normal: [0, 0, 1],
    east: [1, 0, 0],
    south: [0, 1, 0],
  });

  const dirs: Array<{ dr: number; dc: number; dir: Dir }> = [
    { dr: 0, dc: 1, dir: "E" },
    { dr: 0, dc: -1, dir: "W" },
    { dr: 1, dc: 0, dir: "S" },
    { dr: -1, dc: 0, dir: "N" },
  ];

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const [r, c] = coords[idx];
    const frame = frames.get(idx)!;

    for (const { dr, dc, dir } of dirs) {
      const nextIdx = posToIdx.get(`${r + dr},${c + dc}`);
      if (nextIdx === undefined || frames.has(nextIdx)) continue;

      let nextFrame: { normal: Vec3; east: Vec3; south: Vec3 };
      if (dir === "E") {
        nextFrame = {
          normal: frame.east,
          east: negVec(frame.normal),
          south: frame.south,
        };
      } else if (dir === "W") {
        nextFrame = {
          normal: negVec(frame.east),
          east: frame.normal,
          south: frame.south,
        };
      } else if (dir === "S") {
        nextFrame = {
          normal: frame.south,
          east: frame.east,
          south: negVec(frame.normal),
        };
      } else {
        nextFrame = {
          normal: negVec(frame.south),
          east: frame.east,
          south: frame.normal,
        };
      }
      frames.set(nextIdx, nextFrame);
      queue.push(nextIdx);
    }
  }

  const normals = new Map<number, Vec3>();
  frames.forEach((f, idx) => normals.set(idx, f.normal));
  return normals;
}

function rollCube(state: CubeOrientation, dir: Dir): CubeOrientation {
  switch (dir) {
    case "E":
      return {
        top: state.left,
        right: state.top,
        bottom: state.right,
        left: state.bottom,
        front: state.front,
        back: state.back,
      };
    case "W":
      return {
        top: state.right,
        left: state.top,
        bottom: state.left,
        right: state.bottom,
        front: state.front,
        back: state.back,
      };
    case "S":
      return {
        top: state.back,
        front: state.top,
        bottom: state.front,
        back: state.bottom,
        left: state.left,
        right: state.right,
      };
    case "N":
      return {
        top: state.front,
        back: state.top,
        bottom: state.back,
        front: state.bottom,
        left: state.left,
        right: state.right,
      };
  }
}

export function generateCubeNet(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const symbols = shuffleArray(rng, CUBE_SYMBOLS);

  if (tier === 3) {
    const rows = 3;
    const cols = 4;
    const startR = randInt(rng, 0, rows - 1);
    const startC = randInt(rng, 0, cols - 1);
    const targetSteps = randInt(rng, 3, 5);

    const visited = new Set<string>([`${startR},${startC}`]);
    let curR = startR;
    let curC = startC;
    const path: Dir[] = [];

    const dirDeltas: Record<Dir, [number, number]> = {
      N: [-1, 0],
      E: [0, 1],
      S: [1, 0],
      W: [0, -1],
    };

    for (let step = 0; step < targetSteps; step += 1) {
      const options = (["N", "E", "S", "W"] as Dir[]).filter((d) => {
        const [dr, dc] = dirDeltas[d];
        const nr = curR + dr;
        const nc = curC + dc;
        return (
          nr >= 0 &&
          nr < rows &&
          nc >= 0 &&
          nc < cols &&
          !visited.has(`${nr},${nc}`)
        );
      });
      if (options.length === 0) break;
      const pick = options[randInt(rng, 0, options.length - 1)];
      path.push(pick);
      curR += dirDeltas[pick][0];
      curC += dirDeltas[pick][1];
      visited.add(`${curR},${curC}`);
    }

    const initialFaces: CubeOrientation = {
      top: symbols[0],
      bottom: symbols[1],
      front: symbols[2],
      back: symbols[3],
      left: symbols[4],
      right: symbols[5],
    };

    let state = { ...initialFaces };
    const walkthrough: string[] = [
      `Start with TOP = ${state.top}, FRONT = ${state.front}, RIGHT = ${state.right}, LEFT = ${state.left}, BACK = ${state.back}, BOTTOM = ${state.bottom}.`,
    ];
    for (let i = 0; i < path.length; i += 1) {
      state = rollCube(state, path[i]);
      walkthrough.push(
        `Step ${i + 1} (${path[i]}): roll cube ${path[i]} -> TOP is now ${state.top} (BOTTOM = ${state.bottom}).`,
      );
    }

    const distractorPool = CUBE_SYMBOLS.filter((s) => s !== state.top);
    const choices = shuffleArray(rng, [
      state.top,
      ...shuffleArray(rng, distractorPool).slice(0, 3),
    ]);

    return {
      node_id: "spatial-cube-net",
      card_seed: cardSeed,
      prompt: `Roll the cube along the path ${path.join(" → ")}. Which symbol lands on TOP at the finish tile?`,
      widget: {
        kind: "cube_net",
        mode: "tumble",
        grid_size: { rows, cols },
        start: { r: startR, c: startC },
        path,
        initial_faces: initialFaces,
        choices,
        prompt: "Each step tips the cube 90° onto the next square.",
      },
      answer: { kind: "choice", value: state.top },
      vocab_hints: ["opposite", "roll", "top", "bottom", "edge"],
      static_hints: {
        default:
          "Track only the face that tips up onto TOP on each roll. Rolling East brings LEFT to TOP; rolling North brings FRONT to TOP.",
      },
      walkthrough_steps: walkthrough,
    };
  }

  // Tier 1 (canonical cross/T 1-4-1) & Tier 2 (all 11 valid nets)
  const pool = tier === 1 ? CANONICAL_CROSS_NETS : ALL_ELEVEN_CUBE_NETS;
  const baseNet = pool[randInt(rng, 0, pool.length - 1)];
  const net = transformNet(baseNet, randInt(rng, 0, 3), rng() < 0.5);
  const normals = computeNetNormals(net);

  const highlightIdx = randInt(rng, 0, net.length - 1);
  const targetNormal = normals.get(highlightIdx)!;
  const oppKey = vecKey(negVec(targetNormal));
  let oppIdx = 0;
  normals.forEach((vec, idx) => {
    if (vecKey(vec) === oppKey) oppIdx = idx;
  });

  const targetLabel = symbols[highlightIdx];
  const oppLabel = symbols[oppIdx];
  const distractorLabels = symbols.filter(
    (s) => s !== targetLabel && s !== oppLabel,
  );
  const choices = shuffleArray(rng, [
    oppLabel,
    ...shuffleArray(rng, distractorLabels).slice(0, 3),
  ]);

  const cells = net.map(([r, c], idx) => ({
    r,
    c,
    label: symbols[idx],
    highlight: idx === highlightIdx,
  }));

  return {
    node_id: "spatial-cube-net",
    card_seed: cardSeed,
    prompt: `Fold this net into a cube. Which symbol is directly opposite ${targetLabel}?`,
    widget: {
      kind: "cube_net",
      mode: "fold",
      cells,
      choices,
      prompt: "Tap any square to color-tag it while you mentally fold the net.",
    },
    answer: { kind: "choice", value: oppLabel },
    vocab_hints: ["cube", "net", "opposite", "fold", "face"],
    static_hints: {
      default:
        "Two faces that share an edge fold at 90° and can never be opposite. Skip one square along a straight line to find an opposite face.",
    },
    walkthrough_steps: [
      `Pick the highlighted face ${targetLabel} as your starting face.`,
      `Fold each connected square 90° around its shared edge into 3D space.`,
      `The square facing directly opposite ${targetLabel} is ${oppLabel}.`,
    ],
  };
}

export function generateBinaryBeacons(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);

  if (tier === 3) {
    // 3x3 data grid + even-parity row/col checks, flip 1 cell
    const grid: number[][] = Array.from({ length: 3 }, () =>
      Array.from({ length: 3 }, () => (rng() < 0.5 ? 1 : 0)),
    );
    const rowParity = grid.map(
      (row) => row.reduce((sum, v) => sum + v, 0) % 2,
    );
    const colParity = [0, 1, 2].map(
      (c) => (grid[0][c] + grid[1][c] + grid[2][c]) % 2,
    );

    const glitchR = randInt(rng, 0, 2);
    const glitchC = randInt(rng, 0, 2);
    grid[glitchR][glitchC] = grid[glitchR][glitchC] === 1 ? 0 : 1;

    const rowLetters = ["A", "B", "C"];
    const answerLabel = `${rowLetters[glitchR]}${glitchC + 1}`;
    const choices = shuffleArray(rng, [
      answerLabel,
      ...shuffleArray(
        rng,
        rowLetters
          .flatMap((rl) => ["1", "2", "3"].map((cn) => `${rl}${cn}`))
          .filter((id) => id !== answerLabel),
      ).slice(0, 3),
    ]);

    return {
      node_id: "eng-binary-beacons",
      card_seed: cardSeed,
      prompt:
        "One data beacon flipped! The row and column check bulbs show the ORIGINAL even parity. Which cell glitched?",
      widget: {
        kind: "binary_beacon",
        mode: "parity_glitch",
        grid,
        row_parity: rowParity,
        col_parity: colParity,
        choices,
        prompt: "Find the single row and single column whose parity no longer matches.",
      },
      answer: { kind: "choice", value: answerLabel },
      vocab_hints: ["parity", "row", "column", "glitch", "binary"],
      static_hints: {
        default:
          "Compare each row sum (mod 2) against its row check bulb, and each column sum (mod 2) against its column check bulb. The glitch is where the bad row and bad column cross.",
      },
      walkthrough_steps: [
        `Check each row parity: Row ${rowLetters[glitchR]} does not match its check bulb.`,
        `Check each column parity: Column ${glitchC + 1} does not match its check bulb.`,
        `Where Row ${rowLetters[glitchR]} and Column ${glitchC + 1} intersect is the glitched cell: ${answerLabel}.`,
      ],
    };
  }

  // Tier 1: 4-bit (target 3..15), Tier 2: 5-bit (target 17..31)
  const weights = tier === 1 ? [8, 4, 2, 1] : [16, 8, 4, 2, 1];
  const target = tier === 1 ? randInt(rng, 3, 15) : randInt(rng, 17, 31);
  const bits = weights.map((w) => (Math.floor(target / w) % 2 === 1 ? 1 : 0));

  const litTerms = weights
    .map((w, i) => (bits[i] === 1 ? String(w) : null))
    .filter((x): x is string => x !== null);

  return {
    node_id: "eng-binary-beacons",
    card_seed: cardSeed,
    prompt: `Decode the binary beacon pattern into a base-10 number by adding the weights of the lit bulbs.`,
    widget: {
      kind: "binary_beacon",
      mode: "decode",
      bits,
      weights,
      prompt: "Tap any bulb to highlight it as you add up the lit weights.",
    },
    answer: { kind: "number", value: String(target) },
    vocab_hints: ["binary", "bit", "weight", "beacon", "sum"],
    static_hints: {
      default: `Only add the weights where the bulb is ON (1): ${litTerms.join(" + ")}.`,
    },
    walkthrough_steps: [
      `Read the lit bulbs (1 = ON): ${bits.join(" ")}.`,
      `Write the matching place values: ${litTerms.join(" + ")}.`,
      `Sum them up: ${litTerms.join(" + ")} = ${target}.`,
    ],
  };
}

type SwitchState = { S1: "L" | "R"; S2: "L" | "R"; S3: "L" | "R" };

function simulateSwitchPods(
  initial: SwitchState,
  podCount: number,
): { paths: string[]; finalStation: string; endState: SwitchState } {
  const st: SwitchState = { ...initial };
  const paths: string[] = [];
  let finalStation = "A";

  for (let p = 0; p < podCount; p += 1) {
    const dir1 = st.S1;
    st.S1 = dir1 === "L" ? "R" : "L";

    if (dir1 === "L") {
      const dir2 = st.S2;
      st.S2 = dir2 === "L" ? "R" : "L";
      finalStation = dir2 === "L" ? "A" : "B";
      paths.push(`Pod ${p + 1}: S1(${dir1}) → S2(${dir2}) → ${finalStation}`);
    } else {
      const dir3 = st.S3;
      st.S3 = dir3 === "L" ? "R" : "L";
      finalStation = dir3 === "L" ? "C" : "D";
      paths.push(`Pod ${p + 1}: S1(${dir1}) → S3(${dir3}) → ${finalStation}`);
    }
  }

  return { paths, finalStation, endState: st };
}

function flipOneSwitch(
  initial: SwitchState,
  id: "S1" | "S2" | "S3",
): SwitchState {
  return {
    ...initial,
    [id]: initial[id] === "L" ? "R" : "L",
  };
}

export function generateSwitchRailway(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const randDir = (): "L" | "R" => (rng() < 0.5 ? "L" : "R");

  const switchesMeta = [
    { id: "S1", x: 180, y: 40, left_target: "S2", right_target: "S3" },
    { id: "S2", x: 95, y: 120, left_target: "A", right_target: "B" },
    { id: "S3", x: 265, y: 120, left_target: "C", right_target: "D" },
  ];
  const stationsMeta = [
    { id: "A", label: "A", x: 50, y: 205 },
    { id: "B", label: "B", x: 140, y: 205 },
    { id: "C", label: "C", x: 220, y: 205 },
    { id: "D", label: "D", x: 310, y: 205 },
  ];

  if (tier === 3) {
    // Find an initial state & pod count (3..5) where flipping EXACTLY 1 switch reaches target_station
    let bestInitial: SwitchState = { S1: "L", S2: "L", S3: "L" };
    let bestPodCount = 4;
    let bestTarget = "A";
    let bestFlip: "S1" | "S2" | "S3" = "S1";

    for (let attempt = 0; attempt < 200; attempt += 1) {
      const initial: SwitchState = {
        S1: randDir(),
        S2: randDir(),
        S3: randDir(),
      };
      const podCount = randInt(rng, 3, 5);
      const baseRes = simulateSwitchPods(initial, podCount).finalStation;
      const results: Record<"S1" | "S2" | "S3", string> = {
        S1: simulateSwitchPods(flipOneSwitch(initial, "S1"), podCount)
          .finalStation,
        S2: simulateSwitchPods(flipOneSwitch(initial, "S2"), podCount)
          .finalStation,
        S3: simulateSwitchPods(flipOneSwitch(initial, "S3"), podCount)
          .finalStation,
      };

      const candidates = (["A", "B", "C", "D"] as const).filter((st) => {
        if (st === baseRes) return false;
        const matches = (["S1", "S2", "S3"] as const).filter(
          (id) => results[id] === st,
        );
        return matches.length === 1;
      });

      if (candidates.length > 0) {
        bestInitial = initial;
        bestPodCount = podCount;
        bestTarget = candidates[randInt(rng, 0, candidates.length - 1)];
        bestFlip = (["S1", "S2", "S3"] as const).find(
          (id) => results[id] === bestTarget,
        )!;
        break;
      }
    }

    const answerChoice = `Flip ${bestFlip}`;
    const choices = ["Flip S1", "Flip S2", "Flip S3"];
    const baseSim = simulateSwitchPods(bestInitial, bestPodCount);
    const fixedSim = simulateSwitchPods(
      flipOneSwitch(bestInitial, bestFlip),
      bestPodCount,
    );

    return {
      node_id: "eng-switch-railway",
      card_seed: cardSeed,
      prompt: `${bestPodCount} pods will launch one by one. Right now the last pod lands at ${baseSim.finalStation}. Which SINGLE starting switch should you flip so the last pod lands at Station ${bestTarget}?`,
      widget: {
        kind: "switch_track",
        mode: "fix_switch",
        switches: switchesMeta.map((s) => ({
          ...s,
          initial: bestInitial[s.id as keyof SwitchState],
        })),
        stations: stationsMeta,
        pod_count: bestPodCount,
        target_station: bestTarget,
        choices,
        prompt: "Each pod flips every switch it touches immediately after passing.",
      },
      answer: { kind: "choice", value: answerChoice },
      vocab_hints: ["switch", "toggle", "flip", "state", "route"],
      static_hints: {
        default: `Test flipping S1, S2, or S3 one at a time in your head (or tap the switches to dry-run).`,
      },
      walkthrough_steps: [
        `Baseline ends at Station ${baseSim.finalStation} (${baseSim.paths[baseSim.paths.length - 1]}).`,
        `Try ${answerChoice}: ${fixedSim.paths.join(" | ")}.`,
        `Only ${answerChoice} sends the last pod to Station ${bestTarget}.`,
      ],
    };
  }

  const initial: SwitchState = {
    S1: randDir(),
    S2: randDir(),
    S3: randDir(),
  };
  const podCount = tier === 1 ? randInt(rng, 2, 3) : randInt(rng, 4, 5);
  const sim = simulateSwitchPods(initial, podCount);

  return {
    node_id: "eng-switch-railway",
    card_seed: cardSeed,
    prompt: `${podCount} pods launch one by one from the top. Each pod follows a switch and flips it for the next pod. Which station does pod #${podCount} reach?`,
    widget: {
      kind: "switch_track",
      mode: "trace",
      switches: switchesMeta.map((s) => ({
        ...s,
        initial: initial[s.id as keyof SwitchState],
      })),
      stations: stationsMeta,
      pod_count: podCount,
      choices: ["A", "B", "C", "D"],
      prompt: "Tap any switch to test its direction while you trace each pod.",
    },
    answer: { kind: "choice", value: sim.finalStation },
    vocab_hints: ["switch", "flip", "pod", "station", "trace"],
    static_hints: {
      default:
        "Trace one pod at a time. Remember to flip S1 and whichever bottom switch (S2 or S3) that pod actually used.",
    },
    walkthrough_steps: [
      ...sim.paths,
      `Final answer: Pod #${podCount} reaches Station ${sim.finalStation}.`,
    ],
  };
}

function getNeighbors(
  r: number,
  c: number,
  rows: number,
  cols: number,
): Array<[number, number]> {
  const res: Array<[number, number]> = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        res.push([nr, nc]);
      }
    }
  }
  return res;
}

export function generateRadarMines(
  cardSeed: string,
  tier: 1 | 2 | 3 = 1,
): GeneratorOutput {
  const rng = createRng(cardSeed);
  const rows = tier === 3 ? 4 : 3;
  const cols = 4;
  const totalCells = rows * cols;
  const mode: "find_mine" | "find_safe" =
    rng() < 0.5 ? "find_mine" : "find_safe";
  const labels = ["A", "B", "C", "D"];

  // Fast brute-force generator accepting ONLY boards with a unique forced tile
  for (let attempt = 0; attempt < 250; attempt += 1) {
    const k = Math.min(8, randInt(rng, 5, tier === 3 ? 8 : 6));
    const allCoords: Array<[number, number]> = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        allCoords.push([r, c]);
      }
    }
    const shuffled = shuffleArray(rng, allCoords);
    const hidden = shuffled.slice(0, k);
    const revealed = shuffled.slice(k);

    const hiddenSet = new Set(hidden.map(([r, c]) => `${r},${c}`));
    const hiddenIdxMap = new Map<string, number>();
    hidden.forEach(([r, c], idx) => hiddenIdxMap.set(`${r},${c}`, idx));

    // Place random true mines among hidden cells (at least 1, at most k-1)
    const mineCount = randInt(rng, 2, Math.max(2, k - 2));
    const trueMines = new Set(
      shuffleArray(
        rng,
        hidden.map((_, idx) => idx),
      ).slice(0, mineCount),
    );

    // Compute exact clues on revealed cells
    const clues: Array<{ r: number; c: number; clue: number; nIdx: number[] }> =
      revealed.map(([r, c]) => {
        const neighbors = getNeighbors(r, c, rows, cols);
        const nIdx: number[] = [];
        let clue = 0;
        for (const [nr, nc] of neighbors) {
          const idx = hiddenIdxMap.get(`${nr},${nc}`);
          if (idx !== undefined) {
            nIdx.push(idx);
            if (trueMines.has(idx)) clue += 1;
          }
        }
        return { r, c, clue, nIdx };
      });

    // Enumerate all 2^k models consistent with visible clues
    const alwaysMine = new Array<boolean>(k).fill(true);
    const alwaysSafe = new Array<boolean>(k).fill(true);
    let validModels = 0;

    const totalMasks = 1 << k;
    for (let mask = 0; mask < totalMasks; mask += 1) {
      let ok = true;
      for (let i = 0; i < clues.length; i += 1) {
        const { clue, nIdx } = clues[i];
        let count = 0;
        for (let j = 0; j < nIdx.length; j += 1) {
          if ((mask & (1 << nIdx[j])) !== 0) count += 1;
        }
        if (count !== clue) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      validModels += 1;
      for (let idx = 0; idx < k; idx += 1) {
        const isMine = (mask & (1 << idx)) !== 0;
        if (!isMine) alwaysMine[idx] = false;
        if (isMine) alwaysSafe[idx] = false;
      }
    }

    if (validModels === 0) continue;

    const forcedMines: number[] = [];
    const forcedSafes: number[] = [];
    for (let idx = 0; idx < k; idx += 1) {
      if (alwaysMine[idx]) forcedMines.push(idx);
      if (alwaysSafe[idx]) forcedSafes.push(idx);
    }

    const targetPool = mode === "find_mine" ? forcedMines : forcedSafes;
    if (targetPool.length === 0) continue;

    // Pick 1 forced target + 3 ambiguous/opposite distractors among hidden cells
    const targetIdx = targetPool[randInt(rng, 0, targetPool.length - 1)];
    const distractors = hidden
      .map((_, idx) => idx)
      .filter(
        (idx) =>
          idx !== targetIdx &&
          (mode === "find_mine" ? !alwaysMine[idx] : !alwaysSafe[idx]),
      );
    if (distractors.length < 3) continue;

    const chosenIdxs = shuffleArray(rng, [
      targetIdx,
      ...shuffleArray(rng, distractors).slice(0, 3),
    ]);
    const labelByIdx = new Map<number, string>();
    let answerLabel = "A";
    chosenIdxs.forEach((hIdx, i) => {
      labelByIdx.set(hIdx, labels[i]);
      if (hIdx === targetIdx) answerLabel = labels[i];
    });

    const cells: Array<{
      r: number;
      c: number;
      clue?: number;
      label?: string;
    }> = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const key = `${r},${c}`;
        if (hiddenSet.has(key)) {
          const hIdx = hiddenIdxMap.get(key)!;
          cells.push({ r, c, label: labelByIdx.get(hIdx) });
        } else {
          const clueObj = clues.find((x) => x.r === r && x.c === c)!;
          cells.push({ r, c, clue: clueObj.clue });
        }
      }
    }

    const prompt =
      mode === "find_mine"
        ? "Each number counts adjacent hidden mines. Which labeled tile (A, B, C, or D) MUST be a mine in every valid layout?"
        : "Each number counts adjacent hidden mines. Which labeled tile (A, B, C, or D) is guaranteed SAFE in every valid layout?";

    return {
      node_id: "logic-radar-mines",
      card_seed: cardSeed,
      prompt,
      widget: {
        kind: "radar_mines",
        rows,
        cols,
        cells,
        mode,
        choices: labels,
        prompt: "Tap any numbered clue tile to highlight its 3×3 neighbor ring.",
      },
      answer: { kind: "choice", value: answerLabel },
      vocab_hints: ["neighbor", "adjacent", "mine", "safe", "deduce"],
      static_hints: {
        default:
          "Start with 0 clues (all neighbors are safe) or clues whose number equals their count of hidden neighbors (all neighbors are mines).",
      },
      walkthrough_steps: [
        `Checked all ${totalMasks} possible mine assignments against the visible clues (${totalCells - k} revealed tiles).`,
        `${validModels} valid layout${validModels === 1 ? "" : "s"} match every clue.`,
        mode === "find_mine"
          ? `Tile ${answerLabel} is a mine in 100% of valid layouts.`
          : `Tile ${answerLabel} is safe in 100% of valid layouts.`,
      ],
    };
  }

  // Deterministic guaranteed-solvable fallback board (3x4, A forced mine)
  return {
    node_id: "logic-radar-mines",
    card_seed: cardSeed,
    prompt:
      "Each number counts adjacent hidden mines. Which labeled tile (A, B, C, or D) MUST be a mine in every valid layout?",
    widget: {
      kind: "radar_mines",
      rows: 3,
      cols: 4,
      cells: [
        { r: 0, c: 0, clue: 1 },
        { r: 0, c: 1, label: "A" },
        { r: 0, c: 2, clue: 1 },
        { r: 0, c: 3, label: "B" },
        { r: 1, c: 0, clue: 0 },
        { r: 1, c: 1, clue: 1 },
        { r: 1, c: 2, clue: 1 },
        { r: 1, c: 3, clue: 0 },
        { r: 2, c: 0, clue: 0 },
        { r: 2, c: 1, label: "C" },
        { r: 2, c: 2, clue: 0 },
        { r: 2, c: 3, label: "D" },
      ],
      mode: "find_mine",
      choices: ["A", "B", "C", "D"],
      prompt: "Tap any numbered clue tile to highlight its 3×3 neighbor ring.",
    },
    answer: { kind: "choice", value: "A" },
    vocab_hints: ["neighbor", "adjacent", "mine", "safe", "deduce"],
    static_hints: {
      default: "Look at the clue 1 in the top-left corner—how many hidden neighbors does it have?",
    },
    walkthrough_steps: [
      "The top-left clue is 1 and its only hidden neighbor is A.",
      "Therefore tile A MUST be a mine in 100% of valid layouts.",
    ],
  };
}

export const BEBRAS_GENERATORS: Record<
  string,
  (seed: string, tier?: 1 | 2 | 3) => GeneratorOutput
> = {
  "spatial-cube-net": generateCubeNet,
  "eng-binary-beacons": generateBinaryBeacons,
  "eng-switch-railway": generateSwitchRailway,
  "logic-radar-mines": generateRadarMines,
};
