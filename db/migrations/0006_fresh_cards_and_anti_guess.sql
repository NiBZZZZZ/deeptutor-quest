-- 0006_fresh_cards_and_anti_guess.sql
-- Zero-repeat scenario fingerprinting, microdollar spend accounting with isolated 'gen' bucket,
-- server-authoritative AI-generated cards, attempt locking, active-card pinning, and boss runs.

-- 1. Seen-card fingerprinting on transcript_turns
ALTER TABLE transcript_turns
  ADD COLUMN IF NOT EXISTS scenario_fingerprint TEXT;

CREATE INDEX IF NOT EXISTS idx_transcript_turns_node_seed
  ON transcript_turns (node_id, session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_sessions_child_id
  ON sessions (child_id, id);

-- 2. Microdollar spend accounting & dedicated 'gen' bucket
ALTER TABLE usage_ledger
  ADD COLUMN IF NOT EXISTS cost_micros BIGINT NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'usage_ledger_bucket_check'
      AND conrelid = 'usage_ledger'::regclass
  ) THEN
    ALTER TABLE usage_ledger DROP CONSTRAINT usage_ledger_bucket_check;
  END IF;
  ALTER TABLE usage_ledger
    ADD CONSTRAINT usage_ledger_bucket_check
    CHECK (bucket IN ('llm', 'stt', 'rubric', 'gen'));
END $$;

ALTER TABLE monthly_spend_rollups
  ADD COLUMN IF NOT EXISTS gen_micros BIGINT NOT NULL DEFAULT 0;

ALTER TABLE monthly_spend_rollups
  ADD COLUMN IF NOT EXISTS gen_cap_cents INT NOT NULL DEFAULT 300;

ALTER TABLE monthly_spend_rollups
  ADD COLUMN IF NOT EXISTS reserved_micros BIGINT NOT NULL DEFAULT 0;

-- 3. Server-authoritative AI-generated cards (split public vs grading payloads)
CREATE TABLE IF NOT EXISTS generated_cards (
  card_seed TEXT PRIMARY KEY,
  node_id TEXT NOT NULL REFERENCES skill_nodes(id),
  track TEXT NOT NULL DEFAULT 'B' CHECK (track IN ('A', 'B')),
  grade_band TEXT NOT NULL CHECK (grade_band IN ('g1-2', 'g3-5', 'g6-8', 'g9-12')),
  card_mode TEXT NOT NULL DEFAULT 'default',
  rung SMALLINT NOT NULL DEFAULT 1 CHECK (rung IN (1, 2, 3)),
  title_hash TEXT NOT NULL,
  content_hash CHAR(64) NOT NULL,
  public_payload JSONB NOT NULL,
  grading_payload JSONB NOT NULL,
  model_used TEXT NOT NULL,
  quality_status TEXT NOT NULL DEFAULT 'active' CHECK (quality_status IN ('active', 'flagged', 'retired')),
  times_served INT NOT NULL DEFAULT 0,
  created_for_child_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days'),
  UNIQUE (node_id, title_hash)
);

CREATE INDEX IF NOT EXISTS idx_generated_cards_lookup
  ON generated_cards (node_id, grade_band, quality_status, times_served ASC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_generated_cards_child_day
  ON generated_cards (created_for_child_id, created_at DESC);

-- 4. Server-authoritative attempt locking
CREATE TABLE IF NOT EXISTS card_attempt_state (
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_seed TEXT NOT NULL,
  node_id TEXT NOT NULL REFERENCES skill_nodes(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'locked', 'solved')),
  attempt_count SMALLINT NOT NULL DEFAULT 0,
  hint_count SMALLINT NOT NULL DEFAULT 0,
  wrong_answers TEXT[] NOT NULL DEFAULT '{}',
  honest_radar_awarded BOOLEAN NOT NULL DEFAULT false,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, card_seed)
);

-- 5. Active-card pinning per (child_id, node_id)
CREATE TABLE IF NOT EXISTS active_cards (
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES skill_nodes(id),
  card_seed TEXT NOT NULL,
  tier SMALLINT NOT NULL DEFAULT 1,
  card_mode TEXT,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, node_id)
);

-- 6. Server-pinned Boss Stage runs
CREATE TABLE IF NOT EXISTS boss_runs (
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_node_id TEXT NOT NULL REFERENCES skill_nodes(id),
  current_shield SMALLINT NOT NULL DEFAULT 1 CHECK (current_shield IN (1, 2, 3)),
  shield_1_seed TEXT,
  shield_2_seed TEXT,
  shield_3_seed TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'passed', 'failed')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, target_node_id)
);

-- 7. Generation coalescing locks
CREATE TABLE IF NOT EXISTS card_gen_locks (
  lock_key TEXT PRIMARY KEY,
  locked_until TIMESTAMPTZ NOT NULL
);
