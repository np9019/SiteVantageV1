-- =============================================================================
-- BuildTrack — Migration 002: add receipt_key to daily_expenses
-- =============================================================================
-- Adds a column to store the Cloudflare R2 object key for an uploaded receipt
-- photo. Existing rows get NULL (no receipt attached).
-- =============================================================================

ALTER TABLE daily_expenses
  ADD COLUMN IF NOT EXISTS receipt_key text;
