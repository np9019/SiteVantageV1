-- =============================================================================
-- BuildTrack — Migration 003: add before_photo_key to machine_checklists
-- =============================================================================
-- Stores the Cloudflare R2 object key for the "before-use" inspection photo
-- (the most common use case is a single shot showing the machine's overall
-- condition prior to operation, useful for insurance and incident records).
-- Existing rows get NULL (no photo).
-- =============================================================================

ALTER TABLE machine_checklists
  ADD COLUMN IF NOT EXISTS before_photo_key text;
