CREATE TABLE "billets_evenements" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "public" BOOLEAN NOT NULL DEFAULT false,
    "nom" TEXT NOT NULL,
    "prix" INTEGER NOT NULL DEFAULT 0,
    "places" INTEGER,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "billets_evenements_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "billets_evenements_eventId_idx" ON "billets_evenements"("eventId");
ALTER TABLE "billets_evenements" ADD CONSTRAINT "billets_evenements_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "attendees" ADD COLUMN "billetId" TEXT;
ALTER TABLE "attendees" ADD COLUMN "billetNom" TEXT;
ALTER TABLE "attendees" ADD CONSTRAINT "attendees_billetId_fkey" FOREIGN KEY ("billetId") REFERENCES "billets_evenements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "billets_evenements" ("id", "eventId", "public", "nom", "prix", "ordre")
SELECT 'bm' || substr(md5(random()::text || "id"), 1, 23), "id", false, 'Standard', CASE WHEN "payant" THEN "prix" ELSE 0 END, 0 FROM "events";
INSERT INTO "billets_evenements" ("id", "eventId", "public", "nom", "prix", "ordre")
SELECT 'bp' || substr(md5(random()::text || "id"), 1, 23), "id", true, 'Standard', "prixPublic", 0 FROM "events" WHERE "public";

ALTER TABLE "attendees" DROP COLUMN "supplements";
DROP TABLE "supplements_evenements";
