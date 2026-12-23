import { describe, expect, it } from "vitest";
import { normalizeDatabaseUrl } from "@/lib/db";

describe("normalizeDatabaseUrl", () => {
  it("rewrites Supabase session pooler port 5432 to transaction pooler 6543", () => {
    const input =
      "postgresql://postgres.proj:secret@aws-0-us-east-2.pooler.supabase.com:5432/postgres";
    expect(normalizeDatabaseUrl(input)).toBe(
      "postgresql://postgres.proj:secret@aws-0-us-east-2.pooler.supabase.com:6543/postgres",
    );
  });

  it("rewrites Supabase pooler URL without explicit port to 6543", () => {
    const input =
      "postgresql://postgres.proj:secret@aws-0-us-east-2.pooler.supabase.com/postgres";
    expect(normalizeDatabaseUrl(input)).toBe(
      "postgresql://postgres.proj:secret@aws-0-us-east-2.pooler.supabase.com:6543/postgres",
    );
  });

  it("leaves an existing 6543 Supabase pooler URL unchanged", () => {
    const input =
      "postgresql://postgres.proj:secret@aws-0-us-east-2.pooler.supabase.com:6543/postgres";
    expect(normalizeDatabaseUrl(input)).toBe(input);
  });

  it("leaves localhost and non-Supabase URLs unchanged", () => {
    const local = "postgresql://user:pass@localhost:5432/deeptutor";
    const other = "postgresql://user:pass@db.example.com:5432/app";
    expect(normalizeDatabaseUrl(local)).toBe(local);
    expect(normalizeDatabaseUrl(other)).toBe(other);
  });
});
