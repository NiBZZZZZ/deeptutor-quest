import { NextResponse } from "next/server";
import { requirePairedChild } from "@/admin/auth";
import { getPool } from "@/lib/db";
import { getDevStore, isDevMemoryMode } from "@/lib/dev-store";
import { loadRecentTurnsForTrophies } from "@/lib/progress-db";
import { computeTrophiesFromTurns } from "@/session/trophies";

export async function GET() {
  try {
    const { childId } = await requirePairedChild();

    if (isDevMemoryMode()) {
      const store = getDevStore();
      const trophies = computeTrophiesFromTurns(
        store.turns.map((t) => ({
          error_code: t.error_code ?? null,
          correct: t.correct ?? null,
        })),
      );
      return NextResponse.json(trophies);
    }

    const pool = getPool();
    const turns = await loadRecentTurnsForTrophies(pool, childId);
    const trophies = computeTrophiesFromTurns(turns);
    return NextResponse.json(trophies);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
