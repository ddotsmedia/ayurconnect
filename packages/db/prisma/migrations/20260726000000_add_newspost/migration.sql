-- News system — DB-backed replacement for file-based news-seed.ts.
-- Additive-only: single new table, no changes to existing schema.

CREATE TABLE IF NOT EXISTS "NewsPost" (
  "id"              TEXT NOT NULL,
  "title"           TEXT NOT NULL,
  "slug"            TEXT NOT NULL,
  "excerpt"         TEXT NOT NULL,
  "content"         TEXT NOT NULL,
  "imageUrl"        TEXT,
  "category"        TEXT NOT NULL,
  "authorId"        TEXT NOT NULL,
  "status"          TEXT NOT NULL DEFAULT 'draft',
  "approvedBy"      TEXT,
  "rejectionReason" TEXT,
  "isHighlighted"   BOOLEAN NOT NULL DEFAULT false,
  "viewCount"       INTEGER NOT NULL DEFAULT 0,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL,
  "publishedAt"     TIMESTAMP(3),
  CONSTRAINT "NewsPost_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "NewsPost_title_key" ON "NewsPost" ("title");
CREATE UNIQUE INDEX IF NOT EXISTS "NewsPost_slug_key"  ON "NewsPost" ("slug");
CREATE INDEX        IF NOT EXISTS "NewsPost_status_publishedAt_idx"   ON "NewsPost" ("status", "publishedAt" DESC);
CREATE INDEX        IF NOT EXISTS "NewsPost_category_publishedAt_idx" ON "NewsPost" ("category", "publishedAt" DESC);
CREATE INDEX        IF NOT EXISTS "NewsPost_authorId_idx"             ON "NewsPost" ("authorId");

DO $$ BEGIN
  ALTER TABLE "NewsPost"
    ADD CONSTRAINT "NewsPost_authorId_fkey"
    FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "NewsPost"
    ADD CONSTRAINT "NewsPost_approvedBy_fkey"
    FOREIGN KEY ("approvedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
