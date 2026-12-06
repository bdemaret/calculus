-- AlterTable
ALTER TABLE "user" ADD COLUMN     "dailyWins" INTEGER NOT NULL DEFAULT 0;

-- Rattrapage : victoires déjà désignées par settleDailyChallenges
UPDATE "user" u
SET "dailyWins" = w.n
FROM (
  SELECT "userId", COUNT(*)::INTEGER AS n
  FROM "daily_run"
  WHERE "won" = true AND "userId" IS NOT NULL
  GROUP BY "userId"
) w
WHERE w."userId" = u."id";
