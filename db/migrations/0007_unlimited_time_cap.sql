-- 0007_unlimited_time_cap.sql
-- Allow marking a profile (e.g. Test kid) as having an unlimited daily time cap.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS unlimited_time BOOLEAN NOT NULL DEFAULT false;
