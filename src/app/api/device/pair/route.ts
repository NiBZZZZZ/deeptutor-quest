import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CHILD_UNLOCKED_COOKIE,
  getPairedCookieOptions,
  hashDeviceToken,
  PAIRED_DEVICE_COOKIE,
  requireParent,
} from "@/admin/auth";
import { getPool } from "@/lib/db";
import { getOrCreateChildUser } from "@/lib/progress-db";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const PairSchema = z.object({
  child_id: z.string().uuid().optional(),
  label: z.string().min(1).max(60),
});

export async function POST(req: NextRequest) {
  try {
    await requireParent();
    const body = await req.json();
    const parsed = PairSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid pairing request" }, { status: 400 });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashDeviceToken(rawToken);
    const pool = getPool();
    const targetChildId =
      parsed.data.child_id ?? (await getOrCreateChildUser(pool)).id;

    await pool.query(
      `INSERT INTO paired_devices (user_id, token_hash, label)
       VALUES ($1, $2, $3)`,
      [targetChildId, tokenHash, parsed.data.label],
    );

    // Exit parent session synchronously on this device.
    try {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore in dev bypass mode when Supabase env vars are absent.
    }

    const res = NextResponse.json({ paired: true, label: parsed.data.label });
    res.cookies.set(PAIRED_DEVICE_COOKIE, rawToken, getPairedCookieOptions());
    res.cookies.set(CHILD_UNLOCKED_COOKIE, "", { path: "/", maxAge: 0 });
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
