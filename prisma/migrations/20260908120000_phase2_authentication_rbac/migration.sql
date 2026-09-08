-- AlterTable
ALTER TABLE "users" ADD COLUMN "password_hash" VARCHAR(255);

-- Existing rows (if any) receive a non-usable placeholder hash marker until re-seeded.
UPDATE "users" SET "password_hash" = '!' WHERE "password_hash" IS NULL;

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "password_hash" SET NOT NULL;
