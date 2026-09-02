-- User-generated-content moderation.
-- Adds `moderationStatus` (default 'pending') + `moderationReason` (nullable)
-- to Post, Comment, Review. Backfills every existing row to 'approved' so
-- nothing disappears from the public forum / doctor pages when this ships.
-- Additive-only: no columns dropped, no data destroyed. Fully reversible.
--
-- Companion schema.prisma changes in the same commit.
-- Admin UI at /admin/forum + /admin/reviews consumes these fields.
-- Public read sites (23 in total) filter moderationStatus='approved' —
-- covered in the same commit; see forum.ts, doctors.ts, reviews.ts,
-- doctor-viral.ts, hospital-portal.ts, saved-doctors.ts, me-doctor-stats.ts,
-- hospitals/in/[district]/page.tsx, hospital/dashboard/reviews/_client.tsx.
--
-- Rollback (safe, reversible — but note admin UI would break until reverted):
--   DROP INDEX IF EXISTS "Post_moderationStatus_createdAt_idx";
--   DROP INDEX IF EXISTS "Comment_moderationStatus_createdAt_idx";
--   DROP INDEX IF EXISTS "Review_moderationStatus_createdAt_idx";
--   ALTER TABLE "Post"    DROP COLUMN IF EXISTS "moderationStatus", DROP COLUMN IF EXISTS "moderationReason";
--   ALTER TABLE "Comment" DROP COLUMN IF EXISTS "moderationStatus", DROP COLUMN IF EXISTS "moderationReason";
--   ALTER TABLE "Review"  DROP COLUMN IF EXISTS "moderationStatus", DROP COLUMN IF EXISTS "moderationReason";

-- ── Post ────────────────────────────────────────────────────────────
ALTER TABLE "Post"
  ADD COLUMN IF NOT EXISTS "moderationStatus" TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS "moderationReason" TEXT;

-- ── Comment ─────────────────────────────────────────────────────────
ALTER TABLE "Comment"
  ADD COLUMN IF NOT EXISTS "moderationStatus" TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS "moderationReason" TEXT;

-- ── Review ──────────────────────────────────────────────────────────
ALTER TABLE "Review"
  ADD COLUMN IF NOT EXISTS "moderationStatus" TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS "moderationReason" TEXT;

-- ── Backfill existing rows to 'approved' ────────────────────────────
-- Critical: without this, every pre-existing forum post, comment, and review
-- would vanish from the public site the instant the read-site filters ship.
-- Idempotent (WHERE clause) — re-running this migration script by hand is safe.
UPDATE "Post"    SET "moderationStatus" = 'approved' WHERE "moderationStatus" = 'pending';
UPDATE "Comment" SET "moderationStatus" = 'approved' WHERE "moderationStatus" = 'pending';
UPDATE "Review"  SET "moderationStatus" = 'approved' WHERE "moderationStatus" = 'pending';

-- ── Indexes for admin pending-queue list + public approved-only aggregates ──
CREATE INDEX IF NOT EXISTS "Post_moderationStatus_createdAt_idx"
  ON "Post" ("moderationStatus", "createdAt");
CREATE INDEX IF NOT EXISTS "Comment_moderationStatus_createdAt_idx"
  ON "Comment" ("moderationStatus", "createdAt");
CREATE INDEX IF NOT EXISTS "Review_moderationStatus_createdAt_idx"
  ON "Review" ("moderationStatus", "createdAt");
