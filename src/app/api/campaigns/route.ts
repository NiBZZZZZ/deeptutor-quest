import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePairedChild } from "@/admin/auth";
import { getPool } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import {
  addChildXp,
  getCampaignProgress,
  getChildProfile,
  upsertCampaignProgress,
} from "@/lib/progress-db";
import {
  doesNodeMatchChapter,
  getCampaignById,
  getCampaignForTheme,
} from "@/session/campaigns";
import type { ThemeId } from "@/lib/types";

const CampaignAdvanceSchema = z.object({
  campaign_id: z.string().min(1).max(120),
  chapter: z.number().int().min(1).max(5),
  node_id: z.string().min(1).max(120),
});

export async function GET() {
  try {
    const { childId } = await requirePairedChild();

    if (isDevMemoryMode()) {
      const theme: ThemeId = "anime_guild";
      const campaign = getCampaignForTheme(theme);
      return NextResponse.json({
        campaign,
        progress: {
          campaign_id: campaign.id,
          current_chapter: 1,
          completed_chapters: 0,
        },
        dev_memory_mode: true,
      });
    }

    const pool = getPool();
    const profile = await getChildProfile(pool, childId);
    const theme: ThemeId = profile?.theme ?? "anime_guild";
    const campaign = getCampaignForTheme(theme);
    const progress = await getCampaignProgress(pool, childId, campaign.id);

    return NextResponse.json({
      campaign,
      progress: progress ?? {
        campaign_id: campaign.id,
        current_chapter: 1,
        completed_chapters: 0,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { childId } = await requirePairedChild();
    const rawBody = await req.json();
    const parsed = CampaignAdvanceSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { campaign_id, chapter, node_id } = parsed.data;
    const campaign = getCampaignById(campaign_id);
    if (!campaign || !doesNodeMatchChapter(campaign, chapter, node_id)) {
      return NextResponse.json(
        { error: "node_id does not match campaign chapter" },
        { status: 400 },
      );
    }

    const isFinale = chapter === 5;
    const xpAwarded = isFinale ? 60 : 25;
    const nextChapter = Math.min(5, chapter + 1);

    if (isDevMemoryMode()) {
      return NextResponse.json({
        progress: {
          campaign_id,
          current_chapter: nextChapter,
          chapters_completed: Math.min(5, chapter),
        },
        xp_awarded: xpAwarded,
        dev_memory_mode: true,
      });
    }

    const pool = getPool();
    const existing = await getCampaignProgress(pool, childId, campaign_id);
    const currentCompleted = existing?.chapters_completed ?? 0;
    const alreadyCompleted = chapter <= currentCompleted;
    const newCompleted = Math.max(currentCompleted, Math.min(5, chapter));

    const updated = await upsertCampaignProgress(
      pool,
      childId,
      campaign_id,
      Math.max(existing?.current_chapter ?? 1, nextChapter),
      newCompleted,
      newCompleted >= 5,
    );

    const finalXp = alreadyCompleted ? 0 : xpAwarded;
    if (finalXp > 0) {
      await addChildXp(pool, childId, finalXp);
    }

    return NextResponse.json({
      progress: updated,
      xp_awarded: finalXp,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
