"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AVATAR_OPTIONS, THEME_LIST, THEMES } from "@/curriculum/themes";
import type { ChildProfile, ThemeId } from "@/lib/types";
import { getRankForXp } from "@/session/ranks";

interface SummaryResponse {
  month_utc: string;
  child_id?: string;
  child_profile?: ChildProfile;
  children?: ChildProfile[];
  turns_count?: number;
  alert_80_banner: boolean;
  dev_memory_mode?: boolean;
  spend: {
    total_cents: number;
    cap_cents: number;
    llm_cents: number;
    stt_cents: number;
    rubric_cents: number;
  };
  skills_progress?: Array<{
    node_id: string;
    title?: string;
    status: string;
    streak: number;
    boss_ready: boolean;
    gap_flag: boolean;
  }>;
  prerequisite_gaps: Array<{ node_id: string; title?: string }>;
  top_errors: Array<{ error_code: string; cnt: number }>;
  recent_sessions: Array<{
    id: string;
    started_at: string;
    arc_phase: string;
    active_seconds: number;
    status: string;
  }>;
  offline_prompt: string;
}

interface PairedDeviceRow {
  id: string;
  label: string;
  paired_at: string;
  revoked_at: string | null;
}

export default function ParentDashboardPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [devices, setDevices] = useState<PairedDeviceRow[]>([]);
  const [deviceLabel, setDeviceLabel] = useState("Family Tablet");
  const [newPin, setNewPin] = useState("");
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const [maxMinutes, setMaxMinutes] = useState<number>(25);
  const [capDollarsInput, setCapDollarsInput] = useState<string>("40");
  const [capsMsg, setCapsMsg] = useState<string | null>(null);

  // Add Kid form
  const [showAddKid, setShowAddKid] = useState(false);
  const [newKidName, setNewKidName] = useState("");
  const [newKidAvatar, setNewKidAvatar] = useState<string>(AVATAR_OPTIONS[1] ?? "🐺");
  const [newKidTheme, setNewKidTheme] = useState<ThemeId>("space_mechs");
  const [newKidPin, setNewKidPin] = useState("");

  async function loadDashboard(childId?: string | null) {
    const query = childId ? `?child_id=${encodeURIComponent(childId)}` : "";
    const res = await fetch(`/api/parent/summary${query}`);
    if (res.status === 401 || res.status === 403) {
      router.replace("/parent/login");
      return;
    }
    if (!res.ok) return;
    const data = (await res.json()) as SummaryResponse;
    setSummary(data);
    if (data.children) setChildren(data.children);
    const activeId = data.child_id ?? data.children?.[0]?.id ?? null;
    setSelectedChildId(activeId);

    const capsQuery = activeId ? `?child_id=${encodeURIComponent(activeId)}` : "";
    const capsRes = await fetch(`/api/parent/caps${capsQuery}`);
    if (capsRes.ok) {
      const caps = (await capsRes.json()) as { cap_cents?: number; max_minutes?: number };
      if (typeof caps.max_minutes === "number") setMaxMinutes(caps.max_minutes);
      if (typeof caps.cap_cents === "number") {
        setCapDollarsInput(String(Math.round(caps.cap_cents / 100)));
      }
    }

    if (!data.dev_memory_mode) {
      const devRes = await fetch("/api/parent/devices");
      if (devRes.ok) {
        const devData = (await devRes.json()) as { devices?: PairedDeviceRow[] };
        setDevices(devData.devices ?? []);
      }
    }
  }

  useEffect(() => {
    void loadDashboard(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAddKid() {
    setAdminMsg(null);
    if (!newKidName.trim()) {
      setAdminMsg("Please enter a name for the new kid profile.");
      return;
    }
    if (!/^\d{4}$/.test(newKidPin)) {
      setAdminMsg("New kid PIN must be exactly 4 digits.");
      return;
    }
    const res = await fetch("/api/parent/children", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        display_name: newKidName.trim(),
        avatar: newKidAvatar,
        theme: newKidTheme,
        pin: newKidPin,
      }),
    });
    const data = (await res.json()) as { child?: ChildProfile; error?: string };
    if (!res.ok || !data.child) {
      setAdminMsg(data.error ?? "Could not add kid profile.");
      return;
    }
    setShowAddKid(false);
    setNewKidName("");
    setNewKidPin("");
    setAdminMsg(`Added ${data.child.display_name}!`);
    await loadDashboard(data.child.id);
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/parent/login");
  }

  async function handlePairThisDevice() {
    setAdminMsg(null);
    const res = await fetch("/api/device/pair", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        child_id: selectedChildId ?? summary?.child_id,
        label: deviceLabel.trim() || "Child Device",
      }),
    });
    const data = (await res.json()) as { paired?: boolean; error?: string };
    if (!res.ok || !data.paired) {
      setAdminMsg(data.error ?? "Could not pair this device.");
      return;
    }
    router.replace("/play");
  }

  async function handleRevokeDevice(deviceId: string) {
    setAdminMsg(null);
    const res = await fetch("/api/parent/devices", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id: deviceId }),
    });
    if (res.ok) {
      setAdminMsg("Device revoked.");
      void loadDashboard(selectedChildId);
    }
  }

  async function handleSavePin() {
    setAdminMsg(null);
    if (!/^\d{4}$/.test(newPin)) {
      setAdminMsg("PIN must be exactly 4 digits.");
      return;
    }
    const res = await fetch("/api/parent/pin-reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        child_id: selectedChildId ?? summary?.child_id,
        new_pin: newPin,
      }),
    });
    const data = (await res.json()) as { reset?: boolean; error?: string };
    if (!res.ok || !data.reset) {
      setAdminMsg(data.error ?? "Could not update PIN.");
      return;
    }
    setNewPin("");
    setAdminMsg("Child 4-digit PIN updated!");
  }

  async function handleSaveCaps() {
    setCapsMsg(null);
    const parsedDollars = Number(capDollarsInput);
    if (!Number.isFinite(parsedDollars) || parsedDollars < 5 || parsedDollars > 100) {
      setCapsMsg("Monthly cap must be between $5 and $100.");
      return;
    }
    if (!Number.isInteger(maxMinutes) || maxMinutes < 5 || maxMinutes > 120) {
      setCapsMsg("Daily limit must be between 5 and 120 minutes.");
      return;
    }
    const res = await fetch("/api/parent/caps", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        child_id: selectedChildId ?? undefined,
        cap_cents: Math.round(parsedDollars * 100),
        max_minutes: maxMinutes,
      }),
    });
    const data = (await res.json()) as {
      cap_cents?: number;
      max_minutes?: number;
      error?: string;
    };
    if (!res.ok) {
      setCapsMsg(data.error ?? "Could not save caps.");
      return;
    }
    if (typeof data.max_minutes === "number") setMaxMinutes(data.max_minutes);
    if (typeof data.cap_cents === "number") {
      setCapDollarsInput(String(Math.round(data.cap_cents / 100)));
      setSummary((prev) =>
        prev ? { ...prev, spend: { ...prev.spend, cap_cents: data.cap_cents! } } : prev,
      );
    }
    setCapsMsg("Saved daily time limit and monthly budget cap!");
  }

  const totalDollars = summary ? (summary.spend.total_cents / 100).toFixed(2) : "0.00";
  const capDollars = summary ? (summary.spend.cap_cents / 100).toFixed(2) : "40.00";
  const gapCount = summary?.prerequisite_gaps.length ?? 0;
  const activeProfile =
    summary?.child_profile ?? children.find((c) => c.id === selectedChildId) ?? null;
  const activeRank = activeProfile ? getRankForXp(activeProfile.xp) : null;

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
            Parent Dashboard
          </p>
          <h1 className="text-2xl font-bold text-slate-900">
            Single-Screen Learning Summary
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Home
          </Link>
          {!summary?.dev_memory_mode && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Sign Out
            </button>
          )}
        </div>
      </header>

      {/* Multi-Kid Profile Tabs */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          {children.map((child) => {
            const active = child.id === selectedChildId;
            return (
              <button
                key={child.id}
                type="button"
                onClick={() => void loadDashboard(child.id)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-bold transition ${
                  active
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-300"
                }`}
              >
                <span>{child.avatar}</span>
                <span>{child.display_name}</span>
              </button>
            );
          })}
          {!summary?.dev_memory_mode && (
            <button
              type="button"
              onClick={() => setShowAddKid((v) => !v)}
              className="rounded-full border border-dashed border-indigo-400 bg-indigo-50 px-4 py-1.5 text-sm font-bold text-indigo-700 hover:bg-indigo-100"
            >
              {showAddKid ? "Cancel" : "+ Add Kid"}
            </button>
          )}
        </div>

        {activeProfile && activeRank && (
          <p className="text-xs text-slate-500">
            Viewing <strong>{activeProfile.display_name}</strong> ·{" "}
            {THEMES[activeProfile.theme]?.emoji} {THEMES[activeProfile.theme]?.label} · Rank:{" "}
            <strong>{activeRank.title}</strong> ({activeRank.xp} XP)
          </p>
        )}

        {showAddKid && (
          <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Name</span>
                <input
                  type="text"
                  value={newKidName}
                  onChange={(e) => setNewKidName(e.target.value)}
                  placeholder="e.g. Maya"
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">4-Digit PIN</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={newKidPin}
                  onChange={(e) => setNewKidPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  placeholder="e.g. 5678"
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm tracking-widest"
                />
              </label>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-700">Avatar</span>
              <div className="flex flex-wrap gap-2">
                {AVATAR_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setNewKidAvatar(emoji)}
                    className={`h-10 w-10 rounded-xl border text-xl ${
                      newKidAvatar === emoji
                        ? "border-indigo-600 bg-white ring-2 ring-indigo-300"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-700">Story Theme</span>
              <div className="flex flex-wrap gap-2">
                {THEME_LIST.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setNewKidTheme(t.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                      newKidTheme === t.id
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {t.emoji} {t.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleAddKid()}
              className="min-h-10 rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Create Kid Profile
            </button>
          </div>
        )}
      </section>

      {summary?.alert_80_banner && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-900">
          Monthly API spend has reached 80% of your cap.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Answers Total</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {summary?.turns_count ?? 0}
          </p>
          <p className="text-xs text-slate-500">Daily cap: {maxMinutes} min</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Monthly Spend</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            ${totalDollars} / ${capDollars}
          </p>
          <p className="text-xs text-slate-500">LLM $15 · STT $10 · Rubric $5 · Buffer $10</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Prerequisite Gaps</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{gapCount} active</p>
          <p className="text-xs text-slate-500">
            {gapCount > 0
              ? summary!.prerequisite_gaps.map((g) => g.title ?? g.node_id).join(", ")
              : "2-strike breaker flags"}
          </p>
        </div>
      </div>

      {summary?.skills_progress && summary.skills_progress.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
            Skills in Progress
          </h2>
          <div className="flex flex-wrap gap-2">
            {summary.skills_progress.map((skill) => (
              <span
                key={skill.node_id}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-800"
              >
                {skill.title ?? skill.node_id}: {skill.status} (streak {skill.streak})
              </span>
            ))}
          </div>
        </section>
      )}

      {summary?.top_errors && summary.top_errors.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
            Top Mistake Patterns
          </h2>
          <div className="flex flex-wrap gap-2">
            {summary.top_errors.map((err) => (
              <span
                key={err.error_code}
                className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800"
              >
                {err.error_code.replace(/_/g, " ")} ({err.cnt})
              </span>
            ))}
          </div>
        </section>
      )}

      {summary?.recent_sessions && summary.recent_sessions.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
            Recent Sessions
          </h2>
          <ul className="space-y-2 text-sm">
            {summary.recent_sessions.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
              >
                <span className="font-medium text-slate-800">
                  {s.id} · {s.arc_phase}
                </span>
                <Link
                  href={`/parent/transcripts/${encodeURIComponent(s.id)}`}
                  className="font-semibold text-indigo-600 hover:underline"
                >
                  View transcript →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {summary && !summary.dev_memory_mode && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
            Devices &amp; Child PIN
          </h2>
          {adminMsg && (
            <p className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-900">
              {adminMsg}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-bold text-slate-900">Pair This Device</p>
              <p className="text-xs text-slate-600">
                Pairs this browser for all kids (each unlocks with their own PIN) and signs you out of Parent mode.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={deviceLabel}
                  onChange={(e) => setDeviceLabel(e.target.value)}
                  placeholder="Family iPad"
                  className="min-h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => void handlePairThisDevice()}
                  className="min-h-10 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  Pair &amp; Switch
                </button>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-bold text-slate-900">
                Reset PIN for {activeProfile?.display_name ?? "Child"}
              </p>
              <p className="text-xs text-slate-600">
                Set a new 4-digit PIN for the selected profile above.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  placeholder="e.g. 2468"
                  className="min-h-10 w-32 rounded-xl border border-slate-300 bg-white px-3 text-center font-mono text-sm tracking-widest"
                />
                <button
                  type="button"
                  onClick={() => void handleSavePin()}
                  className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  Save PIN
                </button>
              </div>
            </div>
          </div>

          {devices.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Paired Devices
              </p>
              <ul className="space-y-2 text-sm">
                {devices.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <span className="font-medium text-slate-800">
                      {d.label}
                      {d.revoked_at ? (
                        <span className="ml-2 text-xs text-slate-500">(revoked)</span>
                      ) : null}
                    </span>
                    {!d.revoked_at && (
                      <button
                        type="button"
                        onClick={() => void handleRevokeDevice(d.id)}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Revoke
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
          Daily Time &amp; Monthly Budget Caps
        </h2>
        {capsMsg && (
          <p className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-900">
            {capsMsg}
          </p>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Daily Time Limit for {activeProfile?.display_name ?? "Child"} (min, 5–120)
            </span>
            <input
              type="number"
              min={5}
              max={120}
              value={maxMinutes}
              onChange={(e) => setMaxMinutes(Number(e.target.value))}
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Monthly Budget Cap ($, 5–100)
            </span>
            <input
              type="number"
              min={5}
              max={100}
              value={capDollarsInput}
              onChange={(e) => setCapDollarsInput(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => void handleSaveCaps()}
          className="min-h-10 rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white hover:bg-indigo-700"
        >
          Save Caps
        </button>
      </section>

      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
          Offline Discussion Prompt
        </h2>
        <p className="text-sm text-slate-700">
          {summary?.offline_prompt ??
            "Ask him to explain one clue from today's puzzle and name a second way to check the answer."}
        </p>
      </section>
    </main>
  );
}
