import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPin, requireParent } from "@/admin/auth";
import { getPool } from "@/lib/db";
import { getOrCreateChildUser } from "@/lib/progress-db";

const ResetSchema = z.object({
  child_id: z.string().uuid().optional(),
  new_pin: z.string().regex(/^\d{4}$/).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await requireParent();
    const body = await req.json();
    const parsed = ResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "PIN must be exactly 4 digits." },
        { status: 400 },
      );
    }

    const pool = getPool();
    const childId = parsed.data.child_id ?? (await getOrCreateChildUser(pool)).id;

    if (parsed.data.new_pin) {
      const pinHash = hashPin(parsed.data.new_pin);
      await pool.query(
        `UPDATE users
         SET pin_hash = $2, failed_pin_attempts = 0, locked_until = NULL
         WHERE id = $1 AND role = 'child'`,
        [childId, pinHash],
      );
    } else {
      await pool.query(
        `UPDATE users
         SET failed_pin_attempts = 0, locked_until = NULL
         WHERE id = $1 AND role = 'child'`,
        [childId],
      );
    }

    return NextResponse.json({ reset: true, pin_updated: Boolean(parsed.data.new_pin) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
