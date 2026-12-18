-- AlterTable
ALTER TABLE "events" ADD COLUMN "placesPubliques" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "attendees" ADD COLUMN "fonction" TEXT;
