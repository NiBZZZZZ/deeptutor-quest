"use client";

import { useState } from "react";

export interface StudioSiblingOption {
  id: string;
  display_name: string;
  avatar: string;
}

type StudioTab = "balance" | "robot_maze" | "sneaky_claim";
type RobotCommand = "FORWARD 1" | "FORWARD 2" | "TURN RIGHT" | "TURN LEFT";

const ROBOT_COMMANDS: Array<{ id: RobotCommand; label: string; arrow: string }> = [
  { id: "FORWARD 1", label: "Fwd 1", arrow: "↑" },
  { id: "FORWARD 2", label: "Fwd 2", arrow: "⇑" },
  { id: "TURN RIGHT", label: "Right", arrow: "↻" },
  { id: "TURN LEFT", label: "Left", arrow: "↺" },
];

const GRID_SIZE = 4;

export function PuzzleStudioModal({
  open,
  onClose,
  siblings = [],
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  siblings?: StudioSiblingOption[];
  onCreated?: (xpAwarded?: number) => void;
}) {
  const [tab, setTab] = useState<StudioTab>("balance");
  const [recipient, setRecipient] = useState<string>("parent");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Balance-Scale state
  const [balanceX, setBalanceX] = useState(4);
  const [balanceCount, setBalanceCount] = useState(3);
  const [balanceBonus, setBalanceBonus] = useState(5);

  // Robot Maze state (4x4 grid)
  const [startCell, setStartCell] = useState<[number, number]>([0, 0]);
  const [walls, setWalls] = useState<Set<string>>(() => new Set(["1,1", "2,1"]));
  const [commands, setCommands] = useState<RobotCommand[]>([
    "FORWARD 1",
    "FORWARD 1",
    "TURN RIGHT",
  ]);
  const [mazeEditMode, setMazeEditMode] = useState<"wall" | "start">("wall");

  // Sneaky Claim state
  const [claimText, setClaimText] = useState("");
  const [options, setOptions] = useState<[string, string, string]>(["", "", ""]);
  const [correctIndex, setCorrectIndex] = useState<number>(0);

  if (!open) return null;

  const balanceTotal = balanceCount * balanceX + balanceBonus;

  function toggleWall(r: number, c: number) {
    const key = `${r},${c}`;
    if (mazeEditMode === "start") {
      setStartCell([r, c]);
      setWalls((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      return;
    }
    if (startCell[0] === r && startCell[1] === c) return;
    setWalls((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function addCommand(cmd: RobotCommand) {
    if (commands.length >= 5) return;
    setCommands((prev) => [...prev, cmd]);
  }

  function removeCommandAt(idx: number) {
    setCommands((prev) => prev.filter((_, i) => i !== idx));
  }

  function computeMazeEnd(): { row: number; col: number; hitWall: boolean } {
    const DIRS = ["N", "E", "S", "W"] as const;
    const DELTA = {
      N: [-1, 0],
      E: [0, 1],
      S: [1, 0],
      W: [0, -1],
    } as const;
    let r = startCell[0];
    let c = startCell[1];
    let dirIdx = 1; // Facing East
    let hitWall = false;
    for (const cmd of commands) {
      if (cmd === "TURN RIGHT") {
        dirIdx = (dirIdx + 1) % 4;
      } else if (cmd === "TURN LEFT") {
        dirIdx = (dirIdx + 3) % 4;
      } else {
        const steps = cmd === "FORWARD 2" ? 2 : 1;
        const [dr, dc] = DELTA[DIRS[dirIdx]];
        for (let s = 0; s < steps; s += 1) {
          const nr = r + dr;
          const nc = c + dc;
          if (
            nr < 0 ||
            nr >= GRID_SIZE ||
            nc < 0 ||
            nc >= GRID_SIZE ||
            walls.has(`${nr},${nc}`)
          ) {
            hitWall = true;
          } else {
            r = nr;
            c = nc;
          }
        }
      }
    }
    return { row: r, col: c, hitWall };
  }

  const mazeEnd = computeMazeEnd();

  async function handleSubmit() {
    setErrorMsg(null);
    setSuccessMsg(null);

    let bodyPayload: Record<string, unknown> = {};
    const isParent = recipient === "parent";

    if (tab === "balance") {
      if (balanceX < 2 || balanceX > 15 || balanceCount < 1 || balanceCount > 3 || balanceBonus < 0 || balanceBonus > 15) {
        setErrorMsg("Pick x in 2–15, count in 1–3, and bonus in 0–15.");
        return;
      }
      bodyPayload = {
        action: "create_puzzle",
        target_role: isParent ? "parent" : "sibling",
        to_child_id: isParent ? null : recipient,
        puzzle_type: "balance_scale",
        title: "Kid Balance Scale",
        prompt: `${balanceCount} mystery boxes plus ${balanceBonus} equals ${balanceTotal}. What is one box (x)?`,
        x: balanceX,
        count: balanceCount,
        bonus: balanceBonus,
        unknown_label: "x",
      };
    } else if (tab === "robot_maze") {
      if (commands.length < 3 || commands.length > 5) {
        setErrorMsg("Add between 3 and 5 robot commands.");
        return;
      }
      if (mazeEnd.hitWall) {
        setErrorMsg("Your robot bumps into a wall or edge! Adjust the path or walls first.");
        return;
      }
      const wallList = Array.from(walls).map((k) => {
        const [r, c] = k.split(",").map(Number);
        return { row: r, col: c };
      });
      bodyPayload = {
        action: "create_puzzle",
        target_role: isParent ? "parent" : "sibling",
        to_child_id: isParent ? null : recipient,
        puzzle_type: "robot_maze",
        title: "Kid Robot Maze",
        start: { row: startCell[0], col: startCell[1], dir: "E" },
        walls: wallList,
        commands,
      };
    } else {
      const trimmedClaim = claimText.trim();
      const trimmedOptions = options.map((o) => o.trim());
      if (trimmedClaim.length < 5) {
        setErrorMsg("Write your sneaky claim (at least 5 characters) first!");
        return;
      }
      if (trimmedOptions.some((o) => !o)) {
        setErrorMsg("Fill in all 3 answer choices.");
        return;
      }
      bodyPayload = {
        action: "create_puzzle",
        target_role: isParent ? "parent" : "sibling",
        to_child_id: isParent ? null : recipient,
        puzzle_type: "sneaky_claim",
        title: "Sneaky Claim Trap",
        claim_text: trimmedClaim,
        options: [trimmedOptions[0], trimmedOptions[1], trimmedOptions[2]],
        correct_index: correctIndex,
      };
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        xp_awarded?: number;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Could not send puzzle right now.");
        return;
      }
      const xp = typeof data.xp_awarded === "number" ? data.xp_awarded : 15;
      setSuccessMsg(
        isParent
          ? `Sent to Stump Mom/Dad! +${xp} XP`
          : `Puzzle sent! +${xp} XP`,
      );
      onCreated?.(xp);
    } catch {
      setErrorMsg("Network error sending puzzle. Try again!");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Puzzle Studio"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Creator Lab
            </p>
            <h2 className="text-xl font-bold text-slate-900">Puzzle Studio</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold text-slate-700 hover:bg-slate-100"
          >
            Close
          </button>
        </div>

        {/* Template Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              { id: "balance", label: "⚖️ Balance-Scale" },
              { id: "robot_maze", label: "🤖 Robot Maze" },
              { id: "sneaky_claim", label: "🕵️ Sneaky Claim" },
            ] as Array<{ id: StudioTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`min-h-11 rounded-full px-4 text-sm font-bold transition ${
                tab === t.id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Template Content */}
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          {tab === "balance" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-indigo-200 bg-white p-3 text-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Live Preview
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {balanceCount}×[?] + {balanceBonus} = {balanceTotal}
                </p>
                <p className="text-xs text-slate-500">
                  Secret answer: <strong>x = {balanceX}</strong>
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block space-y-1 text-xs font-bold text-slate-700">
                  Mystery box (x): {balanceX}
                  <input
                    type="range"
                    min={2}
                    max={15}
                    value={balanceX}
                    onChange={(e) => setBalanceX(Number(e.target.value))}
                    className="min-h-11 w-full"
                  />
                </label>
                <label className="block space-y-1 text-xs font-bold text-slate-700">
                  Box count: {balanceCount}
                  <input
                    type="range"
                    min={1}
                    max={3}
                    value={balanceCount}
                    onChange={(e) => setBalanceCount(Number(e.target.value))}
                    className="min-h-11 w-full"
                  />
                </label>
                <label className="block space-y-1 text-xs font-bold text-slate-700">
                  Bonus coins: {balanceBonus}
                  <input
                    type="range"
                    min={0}
                    max={15}
                    value={balanceBonus}
                    onChange={(e) => setBalanceBonus(Number(e.target.value))}
                    className="min-h-11 w-full"
                  />
                </label>
              </div>
            </div>
          )}

          {tab === "robot_maze" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMazeEditMode("wall")}
                    className={`min-h-11 rounded-lg px-3 text-xs font-bold ${
                      mazeEditMode === "wall"
                        ? "bg-slate-800 text-white"
                        : "bg-white text-slate-700 border border-slate-200"
                    }`}
                  >
                    Tap Walls
                  </button>
                  <button
                    type="button"
                    onClick={() => setMazeEditMode("start")}
                    className={`min-h-11 rounded-lg px-3 text-xs font-bold ${
                      mazeEditMode === "start"
                        ? "bg-indigo-600 text-white"
                        : "bg-white text-slate-700 border border-slate-200"
                    }`}
                  >
                    Set Start 🤖
                  </button>
                </div>
                <span className="text-xs font-semibold text-slate-600">
                  {mazeEnd.hitWall
                    ? "⚠️ Hits wall or edge!"
                    : `Ends at (${mazeEnd.row + 1}, ${mazeEnd.col + 1})`}
                </span>
              </div>

              <div className="mx-auto grid max-w-[260px] grid-cols-4 gap-1.5">
                {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
                  const r = Math.floor(idx / GRID_SIZE);
                  const c = idx % GRID_SIZE;
                  const isStart = startCell[0] === r && startCell[1] === c;
                  const isWall = walls.has(`${r},${c}`);
                  const isEnd = !mazeEnd.hitWall && mazeEnd.row === r && mazeEnd.col === c;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => toggleWall(r, c)}
                      className={`flex min-h-11 aspect-square items-center justify-center rounded-xl border text-lg font-bold transition ${
                        isWall
                          ? "border-slate-700 bg-slate-800 text-white"
                          : isStart
                            ? "border-indigo-500 bg-indigo-100 text-indigo-900"
                            : isEnd
                              ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                              : "border-slate-200 bg-white text-slate-400 hover:border-indigo-300"
                      }`}
                    >
                      {isStart ? "🤖" : isWall ? "🧱" : isEnd ? "⭐" : `${r + 1},${c + 1}`}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700">
                  Commands ({commands.length}/5 — need 3–5):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ROBOT_COMMANDS.map((cmd) => (
                    <button
                      key={cmd.id}
                      type="button"
                      disabled={commands.length >= 5}
                      onClick={() => addCommand(cmd.id)}
                      className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-slate-800 hover:bg-indigo-50 disabled:opacity-40"
                    >
                      {cmd.arrow} {cmd.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {commands.map((cmd, idx) => (
                    <button
                      key={`${cmd}-${idx}`}
                      type="button"
                      onClick={() => removeCommandAt(idx)}
                      className="min-h-11 rounded-full bg-indigo-100 px-3 text-xs font-bold text-indigo-900 hover:bg-rose-100 hover:text-rose-800"
                      title="Tap to remove"
                    >
                      {idx + 1}. {cmd} ×
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "sneaky_claim" && (
            <div className="space-y-3">
              <label className="block space-y-1 text-xs font-bold text-slate-700">
                Sneaky Claim
                <input
                  type="text"
                  value={claimText}
                  onChange={(e) => setClaimText(e.target.value)}
                  placeholder="e.g. Everyone buys this cereal so it must be the healthiest!"
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
                />
              </label>
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700">
                  3 Options (tap radio for the right answer):
                </p>
                {([0, 1, 2] as const).map((idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCorrectIndex(idx)}
                      className={`min-h-11 shrink-0 rounded-xl border px-3 text-xs font-bold ${
                        correctIndex === idx
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300 bg-white text-slate-600"
                      }`}
                    >
                      {correctIndex === idx ? "✓ Right" : `Opt ${idx + 1}`}
                    </button>
                    <input
                      type="text"
                      value={options[idx]}
                      onChange={(e) => {
                        const next: [string, string, string] = [...options];
                        next[idx] = e.target.value;
                        setOptions(next);
                      }}
                      placeholder={`Choice ${idx + 1}`}
                      className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recipient Picker */}
        <div className="mt-4 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
            Who should solve it?
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRecipient("parent")}
              className={`min-h-11 rounded-full border px-4 text-sm font-bold ${
                recipient === "parent"
                  ? "border-amber-500 bg-amber-500 text-white"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              Stump Mom/Dad!
            </button>
            {siblings.map((sib) => (
              <button
                key={sib.id}
                type="button"
                onClick={() => setRecipient(sib.id)}
                className={`min-h-11 rounded-full border px-4 text-sm font-bold ${
                  recipient === sib.id
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                {sib.avatar} {sib.display_name}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">
            {errorMsg}
          </p>
        )}
        {successMsg && (
          <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800">
            🎉 {successMsg}
          </p>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSubmit()}
            className="min-h-11 rounded-xl bg-indigo-600 px-5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting ? "Sending..." : "Send Puzzle"}
          </button>
        </div>
      </div>
    </div>
  );
}
