import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPin, requireParent } from "@/admin/auth";
import { getPool } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import {
  listChildProfiles,
  mapRowToChildProfile,
  type ChildProfileRow,
} from "@/lib/progress-db";
import {
  ageBandToGradeBand,
  gradeBandToDefaultSkin,
  gradeBandToLegacyAgeBand,
  type ChildProfile,
} from "@/lib/types";

const DEV_CHILD: ChildProfile = {
  id: "00000000-0000-0000-0000-000000000002",
  display_name: "Explorer",
  avatar: "🦊",
  theme: "anime_guild",
  xp: 0,
  placement_completed: true,
  age_band: "7-8",
  grade_band: "g1-2",
  grade_level: 2,
  ux_skin: "early_reader",
  auto_read_aloud: true,
  transcript_sharing: "full",
};

const ThemeSchema = z.enum([
  "anime_guild",
  "space_mechs",
  "animal_rescue",
  "sports",
  "studio_slate",
  "studio_paper",
]);

const AgeBandSchema = z.enum(["7-8", "9-11"]);
const GradeBandSchema = z.enum(["g1-2", "g3-5", "g6-8", "g9-12"]);
const UxSkinSchema = z.enum(["early_reader", "explorer", "studio"]);
const TranscriptSharingSchema = z.enum(["full", "summary_only", "opt_in"]);

const CreateChildSchema = z.object({
  display_name: z.string().trim().min(1).max(30),
  avatar: z.string().trim().min(1).max(8),
  pin: z.string().regex(/^\d{4}$/),
  theme: ThemeSchema,
  age_band: AgeBandSchema.optional(),
  grade_band: GradeBandSchema.optional(),
  grade_level: z.number().int().min(1).max(12).nullable().optional(),
  ux_skin: UxSkinSchema.optional(),
  auto_read_aloud: z.boolean().optional(),
  transcript_sharing: TranscriptSharingSchema.optional(),
});

const UpdateChildSchema = z.object({
  child_id: z.string().uuid(),
  display_name: z.string().trim().min(1).max(30).optional(),
  avatar: z.string().trim().min(1).max(8).optional(),
  theme: ThemeSchema.optional(),
  age_band: AgeBandSchema.optional(),
  grade_band: GradeBandSchema.optional(),
  grade_level: z.number().int().min(1).max(12).nullable().optional(),
  ux_skin: UxSkinSchema.optional(),
  auto_read_aloud: z.boolean().optional(),
  transcript_sharing: TranscriptSharingSchema.optional(),
  new_pin: z.string().regex(/^\d{4}$/).optional(),
});

function handleError(err: unknown) {
  const msg = err instanceof Error ? err.message : "Server error";
  if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json({ error: msg }, { status: 500 });
}

export async function GET() {
  try {
    await requireParent();
    if (isDevMemoryMode()) {
      return NextResponse.json({ children: [DEV_CHILD] });
    }
    const pool = getPool();
    const children = await listChildProfiles(pool);
    return NextResponse.json({ children });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireParent();
    const body = await req.json();
    const parsed = CreateChildSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid child profile payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const pool = getPool();
    const pinHash = hashPin(parsed.data.pin);
    const gradeBand =
      parsed.data.grade_band ?? ageBandToGradeBand(parsed.data.age_band ?? "7-8");
    const legacyAgeBand = gradeBandToLegacyAgeBand(gradeBand);
    const uxSkin = parsed.data.ux_skin ?? gradeBandToDefaultSkin(gradeBand);
    const gradeLevel = parsed.data.grade_level ?? null;
    const autoReadAloud =
      parsed.data.auto_read_aloud ?? gradeBand === "g1-2";
    const transcriptSharing = parsed.data.transcript_sharing ?? "full";

    const res = await pool.query<ChildProfileRow>(
      `INSERT INTO users (
         role, pin_hash, display_name, avatar, theme, age_band,
         grade_band, grade_level, ux_skin, auto_read_aloud, transcript_sharing
       )
       VALUES ('child', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, display_name, avatar, theme, xp, placement_completed_at, age_band,
                 grade_band, grade_level, ux_skin, auto_read_aloud, transcript_sharing`,
      [
        pinHash,
        parsed.data.display_name,
        parsed.data.avatar,
        parsed.data.theme,
        legacyAgeBand,
        gradeBand,
        gradeLevel,
        uxSkin,
        autoReadAloud,
        transcriptSharing,
      ],
    );

    return NextResponse.json({ child: mapRowToChildProfile(res.rows[0]) });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireParent();
    const body = await req.json();
    const parsed = UpdateChildSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid child update payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const sets: string[] = [];
    const values: unknown[] = [parsed.data.child_id];
    let idx = 2;

    if (parsed.data.display_name !== undefined) {
      sets.push(`display_name = $${idx++}`);
      values.push(parsed.data.display_name);
    }
    if (parsed.data.avatar !== undefined) {
      sets.push(`avatar = $${idx++}`);
      values.push(parsed.data.avatar);
    }
    if (parsed.data.theme !== undefined) {
      sets.push(`theme = $${idx++}`);
      values.push(parsed.data.theme);
    }
    if (parsed.data.grade_band !== undefined) {
      sets.push(`grade_band = $${idx++}`);
      values.push(parsed.data.grade_band);
      sets.push(`age_band = $${idx++}`);
      values.push(gradeBandToLegacyAgeBand(parsed.data.grade_band));
    } else if (parsed.data.age_band !== undefined) {
      sets.push(`age_band = $${idx++}`);
      values.push(parsed.data.age_band);
      sets.push(`grade_band = $${idx++}`);
      values.push(ageBandToGradeBand(parsed.data.age_band));
    }
    if (parsed.data.grade_level !== undefined) {
      sets.push(`grade_level = $${idx++}`);
      values.push(parsed.data.grade_level);
    }
    if (parsed.data.ux_skin !== undefined) {
      sets.push(`ux_skin = $${idx++}`);
      values.push(parsed.data.ux_skin);
    }
    if (parsed.data.auto_read_aloud !== undefined) {
      sets.push(`auto_read_aloud = $${idx++}`);
      values.push(parsed.data.auto_read_aloud);
    }
    if (parsed.data.transcript_sharing !== undefined) {
      sets.push(`transcript_sharing = $${idx++}`);
      values.push(parsed.data.transcript_sharing);
    }
    if (parsed.data.new_pin !== undefined) {
      sets.push(`pin_hash = $${idx++}`);
      values.push(hashPin(parsed.data.new_pin));
      sets.push("failed_pin_attempts = 0");
      sets.push("locked_until = NULL");
    }

    if (sets.length === 0) {
      return NextResponse.json({ error: "No fields provided to update" }, { status: 400 });
    }

    const pool = getPool();
    const res = await pool.query<ChildProfileRow>(
      `UPDATE users
       SET ${sets.join(", ")}
       WHERE id = $1 AND role = 'child'
       RETURNING id, display_name, avatar, theme, xp, placement_completed_at, age_band,
                 grade_band, grade_level, ux_skin, auto_read_aloud, transcript_sharing`,
      values,
    );

    if (!res.rowCount || res.rowCount === 0) {
      return NextResponse.json({ error: "Child profile not found" }, { status: 404 });
    }

    return NextResponse.json({ child: mapRowToChildProfile(res.rows[0]) });
  } catch (err) {
    return handleError(err);
  }
}
