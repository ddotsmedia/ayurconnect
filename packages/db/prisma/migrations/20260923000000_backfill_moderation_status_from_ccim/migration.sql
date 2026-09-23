-- Backfill Doctor.moderationStatus + Hospital.moderationStatus from ccimVerified.
--
-- Context: until 2026-09-23 the admin verifyRouter.approve / reject mutations
-- only flipped ccimVerified and never touched moderationStatus. Result: every
-- previously-approved doctor / hospital still has moderationStatus='pending'
-- (the schema default). The 2026-09-23 fix (same commit) makes the public
-- /doctors list filter on moderationStatus='approved'. Without this backfill,
-- every currently-live doctor + hospital would disappear from the public site
-- at deploy. This migration marks them approved to preserve the current
-- visible set.
--
-- Additive-only, idempotent (WHERE clause narrows to pending rows only), fully
-- reversible. Safe to re-run.
--
-- Rollback (reverts approved rows back to pending — only run if you also
-- revert the code that filters public list on moderationStatus, otherwise the
-- public site goes empty):
--   UPDATE "Doctor"   SET "moderationStatus" = 'pending'
--     WHERE "moderationStatus" = 'approved' AND "ccimVerified" = true;
--   UPDATE "Hospital" SET "moderationStatus" = 'pending'
--     WHERE "moderationStatus" = 'approved' AND "ccimVerified" = true;

UPDATE "Doctor"
  SET "moderationStatus" = 'approved'
  WHERE "ccimVerified" = true
    AND "moderationStatus" = 'pending';

UPDATE "Hospital"
  SET "moderationStatus" = 'approved'
  WHERE "ccimVerified" = true
    AND "moderationStatus" = 'pending';
