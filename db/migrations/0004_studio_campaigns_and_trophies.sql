CREATE TABLE IF NOT EXISTS kid_puzzles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_role TEXT NOT NULL CHECK (target_role IN ('sibling', 'parent')),
  target_child_id UUID REFERENCES users(id) ON DELETE CASCADE,
  puzzle_type TEXT NOT NULL CHECK (puzzle_type IN ('balance_scale', 'robot_maze', 'sneaky_claim')),
  title TEXT NOT NULL,
  payload JSONB NOT NULL,
  canonical_answer TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'solved')),
  solver_response TEXT,
  parent_reaction TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  solved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS campaign_progress (
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  campaign_id TEXT NOT NULL,
  current_chapter SMALLINT NOT NULL DEFAULT 1 CHECK (current_chapter BETWEEN 1 AND 5),
  chapters_completed SMALLINT NOT NULL DEFAULT 0 CHECK (chapters_completed BETWEEN 0 AND 5),
  last_chapter_completed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, campaign_id)
);

CREATE TABLE IF NOT EXISTS gauntlet_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  domains TEXT[] NOT NULL DEFAULT '{}',
  score SMALLINT NOT NULL CHECK (score BETWEEN 0 AND 3),
  xp_awarded SMALLINT NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kid_puzzles_target ON kid_puzzles (target_role, target_child_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_kid_puzzles_creator ON kid_puzzles (creator_child_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gauntlet_runs_child_date ON gauntlet_runs (child_id, completed_at DESC);
