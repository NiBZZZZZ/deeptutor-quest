CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL CHECK (role IN ('parent', 'child')),
  auth_subject TEXT UNIQUE,
  pin_hash TEXT,
  failed_pin_attempts INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE paired_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  paired_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ
);

CREATE TABLE skill_nodes (
  id TEXT PRIMARY KEY,
  domain_tag TEXT NOT NULL,
  track TEXT NOT NULL CHECK (track IN ('A', 'B')),
  rung SMALLINT NOT NULL DEFAULT 1 CHECK (rung IN (1, 2, 3)),
  prerequisite_ids TEXT[] NOT NULL DEFAULT '{}',
  difficulty_band SMALLINT NOT NULL CHECK (difficulty_band >= 1),
  evaluator_type TEXT NOT NULL CHECK (evaluator_type IN ('deterministic', 'rubric')),
  min_operand INT,
  max_operand INT,
  vocab_hints TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  arc_phase TEXT NOT NULL DEFAULT 'warmup' CHECK (arc_phase IN ('warmup', 'frontier', 'closer', 'wrapped')),
  active_seconds INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed'))
);

CREATE TABLE transcript_turns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES skill_nodes(id),
  card_seed TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('child', 'tutor', 'system')),
  input_mode TEXT NOT NULL CHECK (input_mode IN ('text', 'stt_batch', 'stt_browser')),
  content TEXT NOT NULL,
  intent TEXT CHECK (intent IN ('on_task', 'off_topic', 'give_me_answer')),
  error_code TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  response_cache JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE mastery_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES skill_nodes(id),
  status TEXT NOT NULL CHECK (status IN ('attempted', 'practicing', 'mastered')),
  streak SMALLINT NOT NULL DEFAULT 0,
  boss_due_at TIMESTAMPTZ,
  evaluator_tag TEXT NOT NULL CHECK (evaluator_tag IN ('deterministic', 'rubric')),
  gap_flag BOOLEAN NOT NULL DEFAULT false,
  turn_id UUID REFERENCES transcript_turns(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE daily_caps (
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date_local DATE NOT NULL,
  max_minutes SMALLINT NOT NULL DEFAULT 25 CHECK (max_minutes BETWEEN 5 AND 120),
  used_seconds INT NOT NULL DEFAULT 0,
  turns_count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (child_id, date_local)
);

CREATE TABLE usage_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  month_utc CHAR(7) NOT NULL,
  session_id UUID REFERENCES sessions(id),
  turn_id UUID REFERENCES transcript_turns(id),
  bucket TEXT NOT NULL CHECK (bucket IN ('llm', 'stt', 'rubric')),
  vendor TEXT NOT NULL,
  model_or_stt TEXT NOT NULL,
  input_units INT NOT NULL DEFAULT 0,
  output_units INT NOT NULL DEFAULT 0,
  cost_usd_cents INT NOT NULL CHECK (cost_usd_cents >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE monthly_spend_rollups (
  month_utc CHAR(7) PRIMARY KEY,
  llm_cents INT NOT NULL DEFAULT 0,
  stt_cents INT NOT NULL DEFAULT 0,
  rubric_cents INT NOT NULL DEFAULT 0,
  reserved_cents INT NOT NULL DEFAULT 0,
  total_cents INT NOT NULL DEFAULT 0,
  llm_cap_cents INT NOT NULL DEFAULT 1500,
  stt_cap_cents INT NOT NULL DEFAULT 1000,
  rubric_cap_cents INT NOT NULL DEFAULT 500,
  cap_cents INT NOT NULL DEFAULT 4000,
  alert_80_sent_at TIMESTAMPTZ
);

CREATE INDEX idx_usage_ledger_month_bucket ON usage_ledger (month_utc, bucket, created_at);
CREATE INDEX idx_transcript_turns_session ON transcript_turns (session_id, created_at);
CREATE INDEX idx_mastery_evidence_child_node ON mastery_evidence (child_id, node_id, created_at DESC);
