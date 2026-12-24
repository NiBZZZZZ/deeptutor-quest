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
import type { ChildProfile } from "@/lib/types";

const DEV_CHILD: ChildProfile = {
  id: "00000000-0000-0000-0000-000000000002",
  display_name: "Explorer",
  avatar: "🦊",
  theme: "anime_guild",
  xp: 0,
  placement_completed: true,
  age_band: "7-8",
};

const ThemeSchema = z.enum([
  "anime_guild",
  "space_mechs",
  "animal_rescue",
  "sports",
]);

const AgeBandSchema = z.enum(["7-8", "9-11"]);

const CreateChildSchema = z.object({
  display_name: z.string().trim().min(1).max(30),
  avatar: z.string().trim().min(1).max(8),
  pin: z.string().regex(/^\d{4}$/),
  theme: ThemeSchema,
  age_band: AgeBandSchema.optional(),
});

const UpdateChildSchema = z.object({
  child_id: z.string().uuid(),
  display_name: z.string().trim().min(1).max(30).optional(),
  avatar: z.string().trim().min(1).max(8).optional(),
  theme: ThemeSchema.optional(),
  age_band: AgeBandSchema.optional(),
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
    const ageBand = parsed.data.age_band ?? "7-8";
    const res = await pool.query<ChildProfileRow>(
      `INSERT INTO users (role, pin_hash, display_name, avatar, theme, age_band)
       VALUES ('child', $1, $2, $3, $4, $5)
       RETURNING id, display_name, avatar, theme, xp, placement_completed_at, age_band`,
      [pinHash, parsed.data.display_name, parsed.data.avatar, parsed.data.theme, ageBand],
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
    if (parsed.data.age_band !== undefined) {
      sets.push(`age_band = $${idx++}`);
      values.push(parsed.data.age_band);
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
       RETURNING id, display_name, avatar, theme, xp, placement_completed_at, age_band`,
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
