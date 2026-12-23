import { assertDevBypassSafe } from "@/admin/auth";
import skillGraphData from "@/curriculum/skill-graph.json";
import type { ErrorCode, InputMode, SkillNode } from "@/lib/types";
import { buildQuestMapView, type QuestMapNodeView } from "@/session/quest-map";
import type { NodeProgressState } from "@/session/state-machine";

const NODES = skillGraphData as SkillNode[];

export interface DevTurnRecord {
  id: string;
  session_id: string;
  node_id: string;
  card_seed: string;
  role: "child" | "tutor" | "system";
  input_mode: InputMode;
  content: string;
  prompt?: string;
  tutor_reply?: string;
  correct?: boolean;
  coach_source?: string;
  intent: "on_task" | "off_topic" | "give_me_answer";
  error_code: ErrorCode | null;
  created_at: string;
}

interface DevStoreState {
  sessionId: string;
  startedAt: string;
  activeSeconds: number;
  llmCents: number;
  rubricCents: number;
  turns: DevTurnRecord[];
  progress: Map<string, NodeProgressState>;
  idempotencyCache: Map<string, Record<string, unknown>>;
}

const globalForDevStore = globalThis as unknown as {
  __dtDevStore?: DevStoreState;
};

export function isDevMemoryMode(): boolean {
  return assertDevBypassSafe() && !process.env.DATABASE_URL;
}

export function getDevStore(): DevStoreState {
  if (!isDevMemoryMode()) {
    throw new Error("Dev memory store is disabled");
  }
  if (!globalForDevStore.__dtDevStore) {
    globalForDevStore.__dtDevStore = {
      sessionId: "dev-session-1",
      startedAt: new Date().toISOString(),
      activeSeconds: 0,
      llmCents: 0,
      rubricCents: 0,
      turns: [],
      progress: new Map(),
      idempotencyCache: new Map(),
    };
  }
  // Ensure existing HMR instances also have progress map and spend fields.
  if (!globalForDevStore.__dtDevStore.progress) {
    globalForDevStore.__dtDevStore.progress = new Map();
  }
  if (typeof globalForDevStore.__dtDevStore.llmCents !== "number") {
    globalForDevStore.__dtDevStore.llmCents = 0;
  }
  if (typeof globalForDevStore.__dtDevStore.rubricCents !== "number") {
    globalForDevStore.__dtDevStore.rubricCents = 0;
  }
  return globalForDevStore.__dtDevStore;
}

export function getDefaultNodeProgress(): NodeProgressState {
  return {
    status: "attempted",
    streak: 0,
    consecutiveFailures: 0,
    bossDueAt: null,
    gapFlag: false,
  };
}

export function serializeQuestMap(store: DevStoreState): QuestMapNodeView[] {
  return buildQuestMapView(NODES, store.progress);
}
