-- Migration 0005: Universal Grades 1-12 bands, UX skins, and curriculum pack metadata
-- 100% zero-downtime and backward-compatible with legacy users.age_band ('7-8' | '9-11').

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS grade_band TEXT NOT NULL DEFAULT 'g1-2',
  ADD COLUMN IF NOT EXISTS grade_level SMALLINT,
  ADD COLUMN IF NOT EXISTS ux_skin TEXT,
  ADD COLUMN IF NOT EXISTS auto_read_aloud BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS transcript_sharing TEXT NOT NULL DEFAULT 'full';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_grade_band_check') THEN
    ALTER TABLE users
      ADD CONSTRAINT users_grade_band_check
      CHECK (grade_band IN ('g1-2', 'g3-5', 'g6-8', 'g9-12'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_grade_level_check') THEN
    ALTER TABLE users
      ADD CONSTRAINT users_grade_level_check
      CHECK (grade_level IS NULL OR grade_level BETWEEN 1 AND 12);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_ux_skin_check') THEN
    ALTER TABLE users
      ADD CONSTRAINT users_ux_skin_check
      CHECK (ux_skin IS NULL OR ux_skin IN ('early_reader', 'explorer', 'studio'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_transcript_sharing_check') THEN
    ALTER TABLE users
      ADD CONSTRAINT users_transcript_sharing_check
      CHECK (transcript_sharing IN ('full', 'summary_only', 'opt_in'));
  END IF;
END $$;

-- Backfill existing child profiles from legacy age_band
UPDATE users
SET grade_band = CASE
      WHEN age_band = '9-11' THEN 'g3-5'
      ELSE 'g1-2'
    END
WHERE role = 'child'
  AND grade_band = 'g1-2'
  AND age_band = '9-11';

-- Pack & grade range metadata on skill_nodes (non-breaking defaults for existing 50 nodes)
ALTER TABLE skill_nodes
  ADD COLUMN IF NOT EXISTS pack_id TEXT NOT NULL DEFAULT 'core-elementary',
  ADD COLUMN IF NOT EXISTS grade_min SMALLINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS grade_max SMALLINT NOT NULL DEFAULT 5;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'skill_nodes_grade_range_check') THEN
    ALTER TABLE skill_nodes
      ADD CONSTRAINT skill_nodes_grade_range_check
      CHECK (grade_min BETWEEN 1 AND 12 AND grade_max BETWEEN 1 AND 12 AND grade_min <= grade_max);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_skill_nodes_pack_grade ON skill_nodes (pack_id, grade_min, grade_max);
