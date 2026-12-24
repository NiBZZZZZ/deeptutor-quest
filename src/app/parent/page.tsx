"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AVATAR_OPTIONS, THEME_LIST, THEMES } from "@/curriculum/themes";
import type {
  AgeBand,
  ChildProfile,
  GradeBand,
  ThemeId,
  TranscriptSharing,
  UxSkin,
} from "@/lib/types";
import { getRankForXp } from "@/session/ranks";

type DashboardTab = "pulse" | "settings";

interface SummaryResponse {
  month_utc: string;
  child_id?: string;
  child_profile?: ChildProfile;
  children?: ChildProfile[];
  turns_count?: number;
  today_minutes?: number;
  today_turns?: number;
  week_turns?: number;
  week_accuracy_pct?: number | null;
  first_try_choice_accuracy_pct?: number | null;
  unassisted_accuracy_pct?: number | null;
  assisted_turns_count?: number;
  pacing_summary?: {
    thoughtful_pct?: number | null;
    avg_seconds?: number | null;
    rushed_count?: number;
  };
  mastered_count?: number;
  total_nodes?: number;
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
  at_risk_nodes?: Array<{
    node_id: string;
    title: string;
    next_review_at?: string | null;
    stability_days?: number;
  }>;
  confidence_calibration?: {
    total_bets: number;
    locked_in_accuracy_pct: number | null;
    honest_guessing_count: number;
  };
  pending_missions?: Array<{
    id: string;
    prompt: string;
    status: "pending" | "claimed" | "approved";
    child_note?: string | null;
    created_at?: string;
  }>;
  parent_puzzles?: Array<{
    id: string;
    template: string;
    payload?: {
      question?: string;
      options?: string[];
    };
    creator_name?: string;
  }>;
  trophies_tamed?: Array<{
    code: string;
    label: string;
  }>;
  guild_progress?: {
    completed: number;
    goal: number;
  };
  top_errors: Array<{ error_code: string; label?: string; cnt: number }>;
  recent_sessions: Array<{
    id: string;
    started_at: string;
    arc_phase: string;
    active_seconds: number;
    status: string;
    turns_count?: number;
    skills_practiced?: string[];
  }>;
  offline_prompt: string;
}

interface PairedDeviceRow {
  id: string;
  label: string;
  paired_at: string;
  revoked_at: string | null;
}

function formatSessionDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Recent session";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatDurationMinutes(activeSeconds: number): string {
  if (!Number.isFinite(activeSeconds) || activeSeconds <= 0) return "0 min";
  const mins = Math.round(activeSeconds / 60);
  if (mins === 0) return "<1 min";
  return `${mins} min`;
}

function formatSkillStatus(status: string, bossReady: boolean): {
  label: string;
  className: string;
} {
  if (status === "mastered") {
    return {
      label: "Mastered",
      className: "border-emerald-200 bg-emerald-50 text-emerald-800",
    };
  }
  if (bossReady) {
    return {
      label: "Boss Ready",
      className: "border-amber-200 bg-amber-50 text-amber-900",
    };
  }
  if (status === "practicing") {
    return {
      label: "Practicing",
      className: "border-indigo-200 bg-indigo-50 text-indigo-800",
    };
  }
  return {
    label: "Started",
    className: "border-slate-200 bg-slate-100 text-slate-700",
  };
}

export default function ParentDashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<DashboardTab>("pulse");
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
  const [newKidAgeBand, setNewKidAgeBand] = useState<AgeBand>("7-8");
  const [newKidPin, setNewKidPin] = useState("");

  // Edit Selected Kid form
  const [editAvatar, setEditAvatar] = useState<string>(AVATAR_OPTIONS[0] ?? "🦊");
  const [editTheme, setEditTheme] = useState<ThemeId>("anime_guild");
  const [editAgeBand, setEditAgeBand] = useState<AgeBand>("7-8");
  const [editGradeBand, setEditGradeBand] = useState<GradeBand>("g3-5");
  const [editUxSkin, setEditUxSkin] = useState<UxSkin>("explorer");
  const [editAutoReadAloud, setEditAutoReadAloud] = useState<boolean>(false);
  const [editTranscriptSharing, setEditTranscriptSharing] =
    useState<TranscriptSharing>("full");
  const [editMsg, setEditMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [approvingMissionId, setApprovingMissionId] = useState<string | null>(null);
  const [missionMsg, setMissionMsg] = useState<string | null>(null);
  const [newMissionPrompt, setNewMissionPrompt] = useState("");
  const [creatingMission, setCreatingMission] = useState(false);
  const [puzzleGuesses, setPuzzleGuesses] = useState<Record<string, string>>({});
  const [puzzleReactions, setPuzzleReactions] = useState<Record<string, string>>({});
  const [solvingPuzzleId, setSolvingPuzzleId] = useState<string | null>(null);
  const [puzzleMsg, setPuzzleMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function loadDashboard(childId?: string | null) {
    setLoading(true);
    setLoadError(null);
    try {
      const query = childId ? `?child_id=${encodeURIComponent(childId)}` : "";
      let res = await fetch(`/api/parent/summary${query}`);
      if (res.status >= 500) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        res = await fetch(`/api/parent/summary${query}`);
      }
      if (res.status === 401 || res.status === 403) {
        router.replace("/parent/login");
        return;
      }
      if (!res.ok) {
        setLoadError("Could not load parent dashboard data. Please tap Retry.");
        return;
      }
      const data = (await res.json()) as SummaryResponse;
      setSummary(data);
      if (data.children) setChildren(data.children);
      const activeId = data.child_id ?? data.children?.[0]?.id ?? null;
      setSelectedChildId(activeId);

      const profile =
        data.child_profile ?? data.children?.find((c) => c.id === activeId) ?? null;
      if (profile) {
        setEditAvatar(profile.avatar);
        setEditTheme(profile.theme);
        setEditAgeBand(profile.age_band ?? "7-8");
        setEditGradeBand(profile.grade_band ?? (profile.age_band === "9-11" ? "g3-5" : "g1-2"));
        setEditUxSkin(profile.ux_skin ?? "explorer");
        setEditAutoReadAloud(Boolean(profile.auto_read_aloud));
        setEditTranscriptSharing(profile.transcript_sharing ?? "full");
      }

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
    } catch {
      setLoadError("Could not load parent dashboard data. Please tap Retry.");
    } finally {
      setLoading(false);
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
        age_band: newKidAgeBand,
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
    setNewKidAgeBand("7-8");
    setAdminMsg(`Added ${data.child.display_name}!`);
    await loadDashboard(data.child.id);
  }

  async function handleApproveMission(missionId: string) {
    setMissionMsg(null);
    setApprovingMissionId(missionId);
    try {
      const res = await fetch("/api/missions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve_mission", mission_id: missionId }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setMissionMsg(data.error ?? "Could not approve mission.");
        return;
      }
      setMissionMsg("Field mission approved (+25 XP awarded)!");
      await loadDashboard(selectedChildId);
    } finally {
      setApprovingMissionId(null);
    }
  }

  async function handleCreateMission() {
    const prompt = newMissionPrompt.trim();
    if (!prompt || !selectedChildId) return;
    setMissionMsg(null);
    setCreatingMission(true);
    try {
      const res = await fetch("/api/missions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_mission",
          child_id: selectedChildId,
          prompt,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMissionMsg(data.error ?? "Could not send field mission.");
        return;
      }
      setNewMissionPrompt("");
      setMissionMsg("Field mission sent!");
      await loadDashboard(selectedChildId);
    } finally {
      setCreatingMission(false);
    }
  }

  async function handleSolveParentPuzzle(puzzleId: string) {
    const guess = (puzzleGuesses[puzzleId] ?? "").trim();
    if (!guess) {
      setPuzzleMsg("Enter or tap your guess first.");
      return;
    }
    setPuzzleMsg(null);
    setSolvingPuzzleId(puzzleId);
    try {
      const res = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "solve_puzzle",
          puzzle_id: puzzleId,
          solver_response: guess,
          parent_reaction: puzzleReactions[puzzleId] || undefined,
          as_parent: true,
        }),
      });
      const data = (await res.json()) as { correct?: boolean; error?: string };
      if (!res.ok) {
        setPuzzleMsg(data.error ?? "Could not submit your guess.");
        return;
      }
      setPuzzleMsg(
        data.correct ? "You solved it! Reaction sent." : "Nice try! Reaction sent.",
      );
      await loadDashboard(selectedChildId);
    } finally {
      setSolvingPuzzleId(null);
    }
  }

  async function handleUpdateSelectedKid() {
    if (!selectedChildId) return;
    setEditMsg(null);
    setSavingProfile(true);
    try {
      const res = await fetch("/api/parent/children", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          child_id: selectedChildId,
          avatar: editAvatar,
          theme: editTheme,
          age_band: editAgeBand,
          grade_band: editGradeBand,
          ux_skin: editUxSkin,
          auto_read_aloud: editAutoReadAloud,
          transcript_sharing: editTranscriptSharing,
        }),
      });
      const data = (await res.json()) as { child?: ChildProfile; error?: string };
      if (!res.ok || !data.child) {
        setEditMsg(data.error ?? "Could not update profile.");
        return;
      }
      setEditMsg(`Updated ${data.child.display_name}'s profile settings!`);
      await loadDashboard(data.child.id);
    } finally {
      setSavingProfile(false);
    }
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
  const todayMinutes = summary?.today_minutes ?? 0;
  const todayTurns = summary?.today_turns ?? 0;
  const weekTurns = summary?.week_turns ?? 0;
  const weekAccuracyPct =
    typeof summary?.week_accuracy_pct === "number" ? summary.week_accuracy_pct : null;
  const firstTryChoiceAccuracyPct =
    typeof summary?.first_try_choice_accuracy_pct === "number"
      ? summary.first_try_choice_accuracy_pct
      : null;
  const unassistedAccuracyPct =
    typeof summary?.unassisted_accuracy_pct === "number"
      ? summary.unassisted_accuracy_pct
      : null;
  const assistedTurnsCount = summary?.assisted_turns_count ?? 0;
  const masteredCount = summary?.mastered_count ?? 0;
  const totalNodes = summary?.total_nodes ?? 0;
  const gapCount = summary?.prerequisite_gaps.length ?? 0;
  const activeProfile =
    summary?.child_profile ?? children.find((c) => c.id === selectedChildId) ?? null;
  const activeRank = activeProfile
    ? getRankForXp(activeProfile.xp, activeProfile.theme)
    : null;
  const topErrors = summary?.top_errors ?? [];
  const atRiskNodes = summary?.at_risk_nodes ?? [];
  const calibration = summary?.confidence_calibration;
  const pendingMissions = summary?.pending_missions ?? [];
  const guildCompleted = summary?.guild_progress?.completed ?? 0;
  const guildGoal = summary?.guild_progress?.goal ?? 15;
  const guildPct = Math.min(100, Math.round((guildCompleted / Math.max(1, guildGoal)) * 100));

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
            DeepTutor Quest
          </p>
          <h1 className="text-2xl font-bold text-slate-900">Parent Dashboard</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Home
          </Link>
          {!summary?.dev_memory_mode && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Sign Out
            </button>
          )}
        </div>
      </header>

      {/* Multi-Kid Profile Bar */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          {children.map((child) => {
            const active = child.id === selectedChildId;
            return (
              <button
                key={child.id}
                type="button"
                onClick={() => {
                  setEditMsg(null);
                  setAdminMsg(null);
                  setCapsMsg(null);
                  void loadDashboard(child.id);
                }}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-bold transition ${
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
        </div>

        {activeProfile && activeRank && (
          <p className="text-xs text-slate-500">
            Viewing <strong>{activeProfile.display_name}</strong> ·{" "}
            {THEMES[activeProfile.theme]?.emoji} {THEMES[activeProfile.theme]?.label} · Rank:{" "}
            <strong>{activeRank.title}</strong> ({activeRank.xp} XP)
          </p>
        )}
      </section>

      {/* Two-Tab Navigation */}
      <nav
        aria-label="Dashboard sections"
        className="flex gap-2 border-b border-slate-200"
      >
        <button
          type="button"
          onClick={() => setActiveTab("pulse")}
          className={`min-h-11 border-b-2 px-4 py-2.5 text-sm font-bold transition ${
            activeTab === "pulse"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          Learning Pulse
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`min-h-11 border-b-2 px-4 py-2.5 text-sm font-bold transition ${
            activeTab === "settings"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          Kids, Devices &amp; Caps
        </button>
      </nav>

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadDashboard(selectedChildId)}
            className="min-h-11 rounded-lg bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {summary?.alert_80_banner && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-900">
          Monthly API spend has reached 80% of your cap.
        </div>
      )}

      {loading && !summary ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm font-medium text-slate-600">
          Loading parent dashboard...
        </section>
      ) : activeTab === "pulse" ? (
        <div className="space-y-6">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Today&apos;s Study
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {todayMinutes} min
                <span className="text-sm font-medium text-slate-500">
                  {" "}
                  / {maxMinutes} min cap
                </span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {todayTurns} {todayTurns === 1 ? "answer" : "answers"} today
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                7-Day Accuracy
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {weekAccuracyPct !== null ? `${weekAccuracyPct}%` : "—"}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {unassistedAccuracyPct !== null
                  ? `${unassistedAccuracyPct}% solo · ${assistedTurnsCount} with hints`
                  : `${weekTurns} ${weekTurns === 1 ? "card" : "cards"}`}
                {firstTryChoiceAccuracyPct !== null
                  ? ` · ${firstTryChoiceAccuracyPct}% first-try choice`
                  : ""}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Mastery Progress
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {masteredCount} / {totalNodes}
                <span className="text-sm font-medium text-slate-500"> Quests</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {summary?.skills_progress?.length ?? 0} started so far
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Monthly Spend
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                ${totalDollars}
                <span className="text-sm font-medium text-slate-500"> / ${capDollars}</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {summary?.alert_80_banner
                  ? "Approaching monthly cap"
                  : `Month: ${summary?.month_utc ?? "current"}`}
              </p>
            </div>
          </div>

          {/* Highlighted Dinner Table Prompt (or Weekly Focus Summary for G9–12) */}
          {activeProfile?.grade_band === "g9-12" ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-600">
                  Weekly Focus Summary
                </p>
                {selectedChildId && (
                  <Link
                    href={`/parent/report?child_id=${encodeURIComponent(selectedChildId)}`}
                    className="text-xs font-bold text-indigo-600 hover:underline"
                  >
                    Export Progress Report →
                  </Link>
                )}
              </div>
              <p className="mt-2 text-sm font-medium text-slate-800">
                {weekTurns} {weekTurns === 1 ? "problem" : "problems"} this week
                {weekAccuracyPct !== null ? ` at ${weekAccuracyPct}% accuracy` : ""} ·{" "}
                {masteredCount} of {totalNodes} quests mastered
                {gapCount > 0 ? ` · ${gapCount} prerequisite gap(s) flagged.` : "."}
              </p>
            </section>
          ) : (
            <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-amber-50/60 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-widest text-indigo-700">
                  Dinner Table Prompt
                </p>
                {selectedChildId && (
                  <Link
                    href={`/parent/report?child_id=${encodeURIComponent(selectedChildId)}`}
                    className="text-xs font-bold text-indigo-700 hover:underline"
                  >
                    Export Progress Report →
                  </Link>
                )}
              </div>
              <p className="mt-2 text-base font-medium leading-relaxed text-slate-900">
                {summary?.offline_prompt ??
                  "Ask which quest looks most exciting to try next and what they want to solve first."}
              </p>
            </section>
          )}

          {/* Tricks Tamed compact badge strip */}
          {(() => {
            const rawTrophies = summary?.trophies_tamed as
              | Array<{ code: string; label: string }>
              | { count: number; items: Array<{ error_code: string; title: string }> }
              | undefined;
            const list = Array.isArray(rawTrophies)
              ? rawTrophies
              : (rawTrophies?.items ?? []).map((t) => ({
                  code: t.error_code,
                  label: t.title,
                }));
            if (list.length === 0) return null;
            return (
              <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                  🏆 Tricks Tamed ({list.length})
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {list.map((t) => (
                    <span
                      key={t.code}
                      className="rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-bold text-emerald-900"
                    >
                      🏅 {t.label}
                    </span>
                  ))}
                </div>
              </section>
            );
          })()}

          {/* Stump-the-Parent interactive card (hidden for G9–12) */}
          {activeProfile?.grade_band !== "g9-12" &&
            summary?.parent_puzzles &&
            summary.parent_puzzles.length > 0 && (
            <section className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50/70 p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-amber-800">
                  Stump-the-Parent Challenge
                </p>
                <p className="text-xs text-amber-900/80">
                  Solve a puzzle made by {activeProfile?.display_name ?? "your kid"} and send a reaction!
                </p>
              </div>
              {puzzleMsg && (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                  {puzzleMsg}
                </p>
              )}
              <div className="space-y-3">
                {summary.parent_puzzles.map((p) => {
                  const payloadObj = p.payload as {
                    question?: string;
                    prompt?: string;
                    claim_text?: string;
                    options?: string[];
                  } | null;
                  const puzzleRow = p as typeof p & { puzzle_type?: string };
                  const options = payloadObj?.options ?? [];
                  const reaction = puzzleReactions[p.id] ?? "";
                  return (
                    <div
                      key={p.id}
                      className="space-y-2.5 rounded-xl border border-amber-200 bg-white p-4"
                    >
                      <p className="text-sm font-bold text-slate-900">
                        {payloadObj?.question ??
                          payloadObj?.prompt ??
                          payloadObj?.claim_text ??
                          `Puzzle (${puzzleRow.puzzle_type ?? p.template ?? "custom"})`}
                      </p>
                      {options.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {options.map((opt, idx) => (
                            <button
                              key={`${idx}-${opt}`}
                              type="button"
                              onClick={() =>
                                setPuzzleGuesses((prev) => ({
                                  ...prev,
                                  [p.id]: String(idx),
                                }))
                              }
                              className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${
                                puzzleGuesses[p.id] === String(idx)
                                  ? "border-indigo-600 bg-indigo-600 text-white"
                                  : "border-slate-300 bg-slate-50 text-slate-800"
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={puzzleGuesses[p.id] ?? ""}
                          onChange={(e) =>
                            setPuzzleGuesses((prev) => ({
                              ...prev,
                              [p.id]: e.target.value,
                            }))
                          }
                          placeholder="Type your guess..."
                          className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
                        />
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          "Whoa, you got me!",
                          "Clever trap!",
                          "So fun—make another!",
                        ].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() =>
                              setPuzzleReactions((prev) => ({ ...prev, [p.id]: chip }))
                            }
                            className={`min-h-11 rounded-full border px-3 text-xs font-semibold ${
                              reaction === chip
                                ? "border-amber-500 bg-amber-500 text-white"
                                : "border-slate-200 bg-slate-50 text-slate-700"
                            }`}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={solvingPuzzleId === p.id}
                        onClick={() => void handleSolveParentPuzzle(p.id)}
                        className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-60"
                      >
                        {solvingPuzzleId === p.id ? "Sending..." : "Submit Guess"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Learning Pulse Highlights: Guild Goal, Shields Due, Confidence & Field Missions */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
                  Family Guild Goal
                </h2>
                <span className="text-xs font-bold text-indigo-700">
                  {guildCompleted} / {guildGoal}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{ width: `${guildPct}%` }}
                />
              </div>
              <p className="text-xs text-slate-500">
                {guildCompleted >= guildGoal
                  ? "Weekly family goal unlocked!"
                  : "Weekly clean solves across all kids in the family guild."}
              </p>

              <div className="border-t border-slate-100 pt-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Comprehension &amp; Pacing
                </h3>
                {calibration && calibration.total_bets > 0 ? (
                  <p className="mt-1 text-xs text-slate-700">
                    {calibration.locked_in_accuracy_pct !== null
                      ? `Locked-In accuracy: ${calibration.locked_in_accuracy_pct}%`
                      : `${calibration.total_bets} confidence checks logged`}
                    {" · "}
                    Honest guesses caught: <strong>{calibration.honest_guessing_count}</strong>
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">
                    Confidence checks will appear after their next quest turns.
                  </p>
                )}
                {summary?.pacing_summary && (
                  <p className="mt-1 text-xs text-slate-600">
                    Thoughtful pace:{" "}
                    <strong>
                      {typeof summary.pacing_summary.thoughtful_pct === "number"
                        ? `${summary.pacing_summary.thoughtful_pct}%`
                        : "—"}
                    </strong>
                    {typeof summary.pacing_summary.avg_seconds === "number"
                      ? ` · Avg ${summary.pacing_summary.avg_seconds}s/card`
                      : ""}
                    {typeof summary.pacing_summary.rushed_count === "number" &&
                    summary.pacing_summary.rushed_count > 0
                      ? ` · ${summary.pacing_summary.rushed_count} rushed`
                      : ""}
                  </p>
                )}
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="space-y-2">
                <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
                  Shields Due for Review ({atRiskNodes.length})
                </h2>
                {atRiskNodes.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {atRiskNodes.map((item) => (
                      <span
                        key={item.node_id}
                        className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-900"
                      >
                        {item.title}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    All mastered shields are strong right now.
                  </p>
                )}
              </div>

              {activeProfile?.grade_band !== "g9-12" && (
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Field Missions ({pendingMissions.length})
                </h3>
                {missionMsg && (
                  <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800">
                    {missionMsg}
                  </p>
                )}
                {pendingMissions.length > 0 ? (
                  <ul className="space-y-2">
                    {pendingMissions.map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{m.prompt}</p>
                          <p className="text-[11px] text-slate-500">
                            {m.status === "claimed" ? "Claimed by kid" : "Pending"}
                            {m.child_note ? ` · "${m.child_note}"` : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={approvingMissionId === m.id}
                          onClick={() => void handleApproveMission(m.id)}
                          className="min-h-11 shrink-0 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {approvingMissionId === m.id ? "Saving..." : "Approve"}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">
                    No field missions waiting for approval.
                  </p>
                )}

                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-xs font-bold text-slate-700">
                    Send Field Mission
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Play the Fool: spot a sneaky excuse at dinner!",
                      "Spot 1 sneaky ad or commercial trick!",
                    ].map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => setNewMissionPrompt(starter)}
                        className="min-h-11 rounded-full border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={newMissionPrompt}
                      onChange={(e) => setNewMissionPrompt(e.target.value)}
                      placeholder="Write a real-world mission..."
                      className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
                    />
                    <button
                      type="button"
                      disabled={creatingMission || !newMissionPrompt.trim()}
                      onClick={() => void handleCreateMission()}
                      className="min-h-11 shrink-0 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {creatingMission ? "Sending..." : "Send"}
                    </button>
                  </div>
                </div>
              </div>
              )}
            </section>
          </div>

          {/* Skills in Progress & Where They Got Stuck */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
                Skills in Progress
              </h2>
              {summary?.skills_progress && summary.skills_progress.length > 0 ? (
                <ul className="space-y-2">
                  {summary.skills_progress.map((skill) => {
                    const badge = formatSkillStatus(skill.status, skill.boss_ready);
                    return (
                      <li
                        key={skill.node_id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {skill.title ?? skill.node_id}
                          </p>
                          <p className="text-xs text-slate-500">
                            Streak: {skill.streak}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">
                  No skills started yet. Check back after their first quest!
                </p>
              )}
            </section>

            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="space-y-2">
                <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
                  Where They Got Stuck
                </h2>
                {topErrors.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {topErrors.map((err) => (
                      <span
                        key={err.error_code}
                        className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800"
                      >
                        {err.label ?? err.error_code.replace(/_/g, " ")} ({err.cnt})
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    No recurring slip-ups flagged right now.
                  </p>
                )}
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Prerequisite Gaps ({gapCount})
                </h3>
                {gapCount > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {summary!.prerequisite_gaps.map((g) => (
                      <span
                        key={g.node_id}
                        className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900"
                      >
                        {g.title ?? g.node_id}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No prerequisite gaps flagged.
                  </p>
                )}
              </div>
            </section>
          </div>

          {/* Recent Sessions (no raw UUIDs!) */}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
              Recent Sessions
            </h2>
            {summary?.recent_sessions && summary.recent_sessions.length > 0 ? (
              <ul className="space-y-2 text-sm">
                {summary.recent_sessions.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {formatSessionDateTime(s.started_at)}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                          {formatDurationMinutes(s.active_seconds)}
                        </span>
                        {typeof s.turns_count === "number" && (
                          <span className="text-xs text-slate-500">
                            {s.turns_count} {s.turns_count === 1 ? "answer" : "answers"}
                          </span>
                        )}
                      </div>
                      {s.skills_practiced && s.skills_practiced.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {s.skills_practiced.map((skill) => (
                            <span
                              key={skill}
                              className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {activeProfile?.transcript_sharing === "summary_only" ||
                    activeProfile?.transcript_sharing === "opt_in" ? (
                      <span className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600">
                        {activeProfile.transcript_sharing === "summary_only"
                          ? "Summary Only"
                          : "Opt-In Privacy"}
                      </span>
                    ) : (
                      <Link
                        href={`/parent/transcripts/${encodeURIComponent(s.id)}`}
                        className="inline-flex min-h-11 shrink-0 items-center font-semibold text-indigo-600 hover:underline"
                      >
                        View transcript →
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No sessions recorded yet.</p>
            )}
          </section>
        </div>
      ) : !summary ? (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm font-medium text-slate-700">
            Kid profiles, devices, and caps are temporarily unavailable.
          </p>
          <button
            type="button"
            onClick={() => void loadDashboard(selectedChildId)}
            className="min-h-11 rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white hover:bg-indigo-700"
          >
            Retry
          </button>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Edit Selected Kid's Avatar & Story Theme */}
          {activeProfile && (
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
                    Customize {activeProfile.display_name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Update avatar and story theme for the selected kid profile.
                  </p>
                </div>
                {!summary?.dev_memory_mode && (
                  <button
                    type="button"
                    onClick={() => setShowAddKid((v) => !v)}
                    className="min-h-11 rounded-full border border-dashed border-indigo-400 bg-indigo-50 px-4 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    {showAddKid ? "Cancel Add Kid" : "+ Add Kid"}
                  </button>
                )}
              </div>

              {editMsg && (
                <p className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-900">
                  {editMsg}
                </p>
              )}

              {summary?.dev_memory_mode ? (
                <p className="text-xs text-slate-500">
                  Profile customization, adding kids, and device pairing require a connected database.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-700">Avatar</span>
                    <div className="flex flex-wrap gap-2">
                      {AVATAR_OPTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => setEditAvatar(emoji)}
                          className={`h-11 w-11 rounded-xl border text-xl ${
                            editAvatar === emoji
                              ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-300"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-700">Story Theme</span>
                    <div className="flex flex-wrap gap-2">
                      {THEME_LIST.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setEditTheme(t.id)}
                          className={`min-h-11 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                            editTheme === t.id
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {t.emoji} {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-700">Grade Band</span>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { id: "g1-2", label: "G1–2" },
                          { id: "g3-5", label: "G3–5" },
                          { id: "g6-8", label: "G6–8" },
                          { id: "g9-12", label: "G9–12" },
                        ] as const
                      ).map((band) => (
                        <button
                          key={band.id}
                          type="button"
                          onClick={() => setEditGradeBand(band.id)}
                          className={`min-h-11 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                            editGradeBand === band.id
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {band.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-700">Experience Skin</span>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { id: "early_reader", label: "Early Reader" },
                          { id: "explorer", label: "Explorer" },
                          { id: "studio", label: "Studio Lab" },
                        ] as const
                      ).map((skin) => (
                        <button
                          key={skin.id}
                          type="button"
                          onClick={() => setEditUxSkin(skin.id)}
                          className={`min-h-11 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                            editUxSkin === skin.id
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {skin.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div>
                      <p className="text-xs font-bold text-slate-800">Auto Read-Aloud</p>
                      <p className="text-[11px] text-slate-500">
                        Automatically read prompts aloud for emerging readers.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={editAutoReadAloud}
                      onClick={() => setEditAutoReadAloud((v) => !v)}
                      className={`min-h-11 rounded-full border px-4 text-xs font-bold transition ${
                        editAutoReadAloud
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      {editAutoReadAloud ? "On" : "Off"}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-700">Transcript Privacy</span>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { id: "full", label: "Full" },
                          { id: "summary_only", label: "Summary Only" },
                          { id: "opt_in", label: "Opt-In" },
                        ] as const
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setEditTranscriptSharing(mode.id)}
                          className={`min-h-11 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                            editTranscriptSharing === mode.id
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={() => void handleUpdateSelectedKid()}
                    className="min-h-11 rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {savingProfile ? "Saving..." : "Save Profile Settings"}
                  </button>
                </>
              )}

              {showAddKid && !summary?.dev_memory_mode && (
                <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-indigo-800">
                    Add New Kid Profile
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700">Name</span>
                      <input
                        type="text"
                        value={newKidName}
                        onChange={(e) => setNewKidName(e.target.value)}
                        placeholder="e.g. Maya"
                        className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700">4-Digit PIN</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={newKidPin}
                        onChange={(e) =>
                          setNewKidPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                        }
                        placeholder="e.g. 5678"
                        className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-base tracking-widest"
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
                          className={`h-11 w-11 rounded-xl border text-xl ${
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
                          className={`min-h-11 rounded-xl border px-3 py-1.5 text-xs font-bold ${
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

                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-slate-700">Age Band</span>
                    <div className="flex flex-wrap gap-2">
                      {(["7-8", "9-11"] as const).map((band) => (
                        <button
                          key={band}
                          type="button"
                          onClick={() => setNewKidAgeBand(band)}
                          className={`min-h-11 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                            newKidAgeBand === band
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          Ages {band}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleAddKid()}
                    className="min-h-11 rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    Create Kid Profile
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Devices & PIN */}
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
                      className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-base"
                    />
                    <button
                      type="button"
                      onClick={() => void handlePairThisDevice()}
                      className="min-h-11 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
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
                      onChange={(e) =>
                        setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                      }
                      placeholder="e.g. 2468"
                      className="min-h-11 w-32 rounded-xl border border-slate-300 bg-white px-3 text-center font-mono text-base tracking-widest"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSavePin()}
                      className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-100"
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
                            className="min-h-11 px-2 text-xs font-semibold text-rose-600 hover:underline"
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

          {/* Daily Time & Monthly Budget Caps */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
                Daily Time &amp; Monthly Budget Caps
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Current monthly spend: <strong>${totalDollars}</strong> of{" "}
                <strong>${capDollars}</strong> cap.
              </p>
            </div>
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
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base"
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
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => void handleSaveCaps()}
              className="min-h-11 rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Save Caps
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
