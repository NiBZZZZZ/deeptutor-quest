-- 0008_teach_me_lessons.sql
-- Universal "Teach Me How" micro-lessons: cached conceptual blueprints per (node_id, grade_band)
-- and lesson telemetry/events (offered, completed, skipped, qa_turn, prereq_stepdown).

CREATE TABLE IF NOT EXISTS skill_lessons (
  node_id TEXT NOT NULL REFERENCES skill_nodes(id),
  grade_band TEXT NOT NULL CHECK (grade_band IN ('g1-2', 'g3-5', 'g6-8', 'g9-12')),
  curriculum_hash TEXT NOT NULL,
  blueprint JSONB NOT NULL,
  model_used TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (node_id, grade_band)
);

CREATE TABLE IF NOT EXISTS lesson_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES skill_nodes(id),
  event_type TEXT NOT NULL CHECK (event_type IN ('offered', 'completed', 'skipped', 'qa_turn', 'prereq_stepdown')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lesson_events_child_node
  ON lesson_events (child_id, node_id, event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_lesson_events_child_day
  ON lesson_events (child_id, event_type, created_at DESC);
