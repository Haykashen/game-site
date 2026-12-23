ALTER TABLE "copies" ADD COLUMN "localization_id" UUID;
CREATE INDEX "copies_localization_id_idx" ON "copies"("localization_id");
ALTER TABLE "copies" ADD CONSTRAINT "copies_localization_id_fkey" FOREIGN KEY ("localization_id") REFERENCES "localizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
