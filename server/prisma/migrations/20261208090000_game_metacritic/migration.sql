ALTER TABLE "games" ADD COLUMN "metacritic_score" INTEGER;
ALTER TABLE "games" ADD CONSTRAINT "Game_metacritic_score_check" CHECK ("metacritic_score" BETWEEN 0 AND 100);