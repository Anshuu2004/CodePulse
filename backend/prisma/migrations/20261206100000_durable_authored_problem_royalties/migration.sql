ALTER TABLE "xp_transactions" ADD COLUMN "eventKey" TEXT;
CREATE UNIQUE INDEX "xp_transactions_eventKey_key" ON "xp_transactions"("eventKey");
CREATE TABLE "authored_problems" (
  "id" TEXT PRIMARY KEY, "authorId" TEXT NOT NULL, "title" TEXT NOT NULL,
  "description" TEXT NOT NULL, "difficulty" "Difficulty" NOT NULL, "category" TEXT NOT NULL,
  "referenceSolution" TEXT NOT NULL, "testGeneratorScript" TEXT, "validationSchema" JSONB,
  "status" TEXT NOT NULL DEFAULT 'DRAFT', "fuzzingResult" JSONB NOT NULL, "qualityScore" JSONB NOT NULL,
  "publishedChallengeId" TEXT, "usageCount" INTEGER NOT NULL DEFAULT 0,
  "royaltiesAwarded" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "authored_problem_status" CHECK ("status" IN ('DRAFT','VERIFYING','APPROVED','REJECTED','PUBLISHED')),
  CONSTRAINT "authored_problem_counters" CHECK ("usageCount" >= 0 AND "royaltiesAwarded" >= 0),
  FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("publishedChallengeId") REFERENCES "challenges"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "authored_problems_publishedChallengeId_key" ON "authored_problems"("publishedChallengeId");
CREATE INDEX "authored_problems_authorId_createdAt_idx" ON "authored_problems"("authorId","createdAt");
CREATE TABLE "author_royalty_receipts" (
  "id" TEXT PRIMARY KEY, "problemId" TEXT NOT NULL, "battleId" TEXT NOT NULL,
  "amount" INTEGER NOT NULL CHECK ("amount" > 0), "xpEventKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("problemId") REFERENCES "authored_problems"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("battleId") REFERENCES "battles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY ("xpEventKey") REFERENCES "xp_transactions"("eventKey") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "author_royalty_receipts_xpEventKey_key" ON "author_royalty_receipts"("xpEventKey");
CREATE UNIQUE INDEX "author_royalty_receipts_problemId_battleId_key" ON "author_royalty_receipts"("problemId","battleId");
