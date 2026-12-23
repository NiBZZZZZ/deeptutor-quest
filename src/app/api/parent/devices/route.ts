import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireParent } from "@/admin/auth";
import { getPool } from "@/lib/db";

const RevokeSchema = z.object({
  device_id: z.string().uuid(),
});

export async function GET() {
  try {
    await requireParent();
    const pool = getPool();
    const res = await pool.query(
      `SELECT id, user_id, label, paired_at, revoked_at
       FROM paired_devices
       ORDER BY paired_at DESC`,
    );
    return NextResponse.json({ devices: res.rows });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireParent();
    const body = await req.json();
    const parsed = RevokeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid device_id" }, { status: 400 });
    }

    const pool = getPool();
    await pool.query(
      `UPDATE paired_devices SET revoked_at = now() WHERE id = $1`,
      [parsed.data.device_id],
    );
    return NextResponse.json({ revoked: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
