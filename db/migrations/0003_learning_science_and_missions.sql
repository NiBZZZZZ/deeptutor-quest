ALTER TABLE users ADD COLUMN IF NOT EXISTS age_band TEXT NOT NULL DEFAULT '7-8' CHECK (age_band IN ('7-8', '9-11'));
ALTER TABLE mastery_evidence ADD COLUMN IF NOT EXISTS next_review_at TIMESTAMPTZ;
ALTER TABLE mastery_evidence ADD COLUMN IF NOT EXISTS stability_days SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE transcript_turns ADD COLUMN IF NOT EXISTS confidence SMALLINT CHECK (confidence IN (1, 2, 3));
ALTER TABLE transcript_turns ADD COLUMN IF NOT EXISTS reflection_tag TEXT;

CREATE TABLE IF NOT EXISTS offline_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_id TEXT REFERENCES skill_nodes(id),
  prompt TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'claimed', 'approved')),
  child_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS sibling_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES skill_nodes(id),
  card_seed TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  CHECK (from_child_id <> to_child_id)
);

CREATE INDEX IF NOT EXISTS idx_offline_missions_child ON offline_missions (child_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sibling_challenges_to ON sibling_challenges (to_child_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mastery_evidence_review ON mastery_evidence (child_id, next_review_at);
