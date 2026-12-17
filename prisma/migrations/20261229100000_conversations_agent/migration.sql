-- CreateTable
CREATE TABLE "conversations_agent" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "etat" JSONB NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "majLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversations_agent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "conversations_agent_userId_majLe_idx" ON "conversations_agent"("userId", "majLe");

-- AddForeignKey
ALTER TABLE "conversations_agent" ADD CONSTRAINT "conversations_agent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
