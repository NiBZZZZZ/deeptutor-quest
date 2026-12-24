"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function ParentLoginPage() {
  const router = useRouter();
  const [hasParent, setHasParent] = useState<boolean | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/login")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { has_parent?: boolean; dev_bypass?: boolean } | null) => {
        if (data?.dev_bypass) {
          router.replace("/parent");
          return;
        }
        const exists = Boolean(data?.has_parent);
        setHasParent(exists);
        setMode(exists ? "signin" : "signup");
      })
      .catch(() => setHasParent(true));
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, mode }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        needs_email_confirm?: boolean;
      };
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed.");
        return;
      }
      if (data.needs_email_confirm) {
        setNotice(
          "Account created! Check your email to confirm your address, then sign in below.",
        );
        setMode("signin");
        setHasParent(true);
        return;
      }
      router.replace("/parent");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <div className="space-y-1 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
          Parent Access
        </p>
        <h1 className="text-2xl font-bold text-slate-900">
          {mode === "signup" ? "Create Parent Account" : "Parent Sign In"}
        </h1>
        <p className="text-sm text-slate-600">
          {mode === "signup"
            ? "First-time setup: create the single parent login to manage devices, PIN, and daily limits."
            : "Sign in to view learning progress, pair child devices, and manage caps."}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {notice}
          </div>
        )}

        <label className="block space-y-1">
          <span className="text-sm font-semibold text-slate-700">Email</span>
          <input
            id="parent-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-semibold text-slate-700">Password</span>
          <input
            id="parent-password"
            name="password"
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </label>

        <button
          type="submit"
          disabled={submitting || hasParent === null}
          className="min-h-12 w-full rounded-xl bg-indigo-600 text-sm font-bold text-white hover:bg-indigo-700 disabled:bg-slate-400"
        >
          {submitting
            ? "Please wait..."
            : mode === "signup"
              ? "Create Parent Account"
              : "Sign In"}
        </button>

        {hasParent === false && (
          <button
            type="button"
            onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
            className="w-full text-center text-xs font-semibold text-indigo-600 hover:underline"
          >
            {mode === "signup"
              ? "Already created an account? Sign in"
              : "Need to create the parent account?"}
          </button>
        )}
      </form>

      <div className="text-center">
        <Link href="/" className="text-sm font-semibold text-slate-600 hover:underline">
          ← Back to Home
        </Link>
      </div>
    </main>
  );
}
