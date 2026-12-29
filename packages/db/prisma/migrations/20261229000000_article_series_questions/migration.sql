-- Additive only: three new nullable columns and one new table.
-- No existing column or row is changed or removed.
ALTER TABLE "KnowledgeArticle"
  ADD COLUMN IF NOT EXISTS "series" TEXT,
  ADD COLUMN IF NOT EXISTS "seriesPart" INTEGER,
  ADD COLUMN IF NOT EXISTS "contentUpdatedAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "ArticleQuestion" (
  "id"         TEXT NOT NULL,
  "articleId"  TEXT NOT NULL,
  "name"       TEXT,
  "question"   TEXT NOT NULL,
  "answer"     TEXT,
  "status"     TEXT NOT NULL DEFAULT 'pending',
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "answeredAt" TIMESTAMP(3),
  CONSTRAINT "ArticleQuestion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ArticleQuestion_articleId_fkey" FOREIGN KEY ("articleId")
    REFERENCES "KnowledgeArticle"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "ArticleQuestion_articleId_status_idx" ON "ArticleQuestion"("articleId", "status");
CREATE INDEX IF NOT EXISTS "ArticleQuestion_status_createdAt_idx" ON "ArticleQuestion"("status", "createdAt");
