import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePairedChild } from "@/admin/auth";
import { getPool } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import {
  addChildXp,
  countGauntletRunsToday,
  recordGauntletRun,
} from "@/lib/progress-db";

const GauntletSubmitSchema = z.object({
  domains: z.array(z.string().min(1).max(60)).min(1).max(10),
  score: z.number().int().min(0).max(3),
});

export async function POST(req: NextRequest) {
  try {
    const { childId } = await requirePairedChild();
    const rawBody = await req.json();
    const parsed = GauntletSubmitSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { domains, score } = parsed.data;
    const reward = score >= 2 ? 50 : 20;

    if (isDevMemoryMode()) {
      return NextResponse.json({
        xp_awarded: reward,
        already_claimed_today: false,
        dev_memory_mode: true,
      });
    }

    const pool = getPool();
    const runsToday = await countGauntletRunsToday(pool, childId);
    const alreadyClaimedToday = runsToday > 0;
    const xpAwarded = alreadyClaimedToday ? 0 : reward;

    await recordGauntletRun(pool, childId, domains, score, xpAwarded);

    if (xpAwarded > 0) {
      await addChildXp(pool, childId, xpAwarded);
    }

    return NextResponse.json({
      xp_awarded: xpAwarded,
      already_claimed_today: alreadyClaimedToday,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
