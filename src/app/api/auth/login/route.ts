import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureFamilyBootstrap } from "@/admin/auth";
import { getPool } from "@/lib/db";
import { isDevMemoryMode } from "@/lib/dev-store";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  mode: z.enum(["signin", "signup"]).optional().default("signin"),
});

export async function GET() {
  try {
    if (isDevMemoryMode()) {
      return NextResponse.json({ has_parent: true, dev_bypass: true });
    }
    const pool = getPool();
    const res = await pool.query(`SELECT 1 FROM users WHERE role = 'parent' LIMIT 1`);
    return NextResponse.json({ has_parent: Boolean(res.rowCount && res.rowCount > 0) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email and password (min 6 characters)." },
        { status: 400 },
      );
    }

    const { email, password, mode } = parsed.data;
    const supabase = await createSupabaseServerClient();

    if (mode === "signup") {
      const pool = getPool();
      const existing = await pool.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM users WHERE role = 'parent'`,
      );
      if (Number(existing.rows[0]?.cnt ?? 0) > 0) {
        return NextResponse.json(
          { error: "Parent account already exists. Please sign in." },
          { status: 403 },
        );
      }

      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message ?? "Could not create parent account." },
          { status: 400 },
        );
      }
      if (!data.session) {
        return NextResponse.json({ ok: true, needs_email_confirm: true });
      }
      await ensureFamilyBootstrap(data.user.id);
      return NextResponse.json({ ok: true });
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "Invalid email or password." },
        { status: 401 },
      );
    }

    await ensureFamilyBootstrap(data.user.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server error";
    if (msg === "FORBIDDEN") {
      return NextResponse.json(
        { error: "This account is not authorized as the family parent." },
        { status: 403 },
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
