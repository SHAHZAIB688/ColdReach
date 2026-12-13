-- Persist optional country shortcuts on each personal application account.
ALTER TABLE "User"
ADD COLUMN "savedCountries" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TYPE "DiscoveryJobStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');
CREATE TYPE "DiscoveryReviewStatus" AS ENUM ('NEW', 'REVIEWED', 'IGNORED');

CREATE TABLE "DiscoveryJob" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "DiscoveryJobStatus" NOT NULL DEFAULT 'PENDING',
    "configuration" JSONB NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "currentLocation" TEXT,
    "totalCountries" INTEGER NOT NULL,
    "completedCountries" INTEGER NOT NULL DEFAULT 0,
    "businessesFound" INTEGER NOT NULL DEFAULT 0,
    "newLeadsSaved" INTEGER NOT NULL DEFAULT 0,
    "duplicatesSkipped" INTEGER NOT NULL DEFAULT 0,
    "publicContactDetailsFound" INTEGER NOT NULL DEFAULT 0,
    "enrichmentSuccesses" INTEGER NOT NULL DEFAULT 0,
    "verificationResults" INTEGER NOT NULL DEFAULT 0,
    "failedRequests" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "completedAt" TIMESTAMPTZ(3),
    CONSTRAINT "DiscoveryJob_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DiscoveryResult" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobId" TEXT,
    "source" TEXT NOT NULL DEFAULT 'openstreetmap',
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "countryName" TEXT NOT NULL,
    "region" TEXT,
    "city" TEXT,
    "postalCode" TEXT,
    "address" TEXT,
    "category" TEXT NOT NULL,
    "website" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "score" INTEGER NOT NULL DEFAULT 0,
    "reviewStatus" "DiscoveryReviewStatus" NOT NULL DEFAULT 'NEW',
    "leadId" TEXT,
    "firstFoundAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastFoundAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "DiscoveryResult_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DiscoveryResult_userId_source_sourceId_key"
ON "DiscoveryResult"("userId", "source", "sourceId");
CREATE INDEX "DiscoveryJob_userId_createdAt_idx" ON "DiscoveryJob"("userId", "createdAt");
CREATE INDEX "DiscoveryJob_status_createdAt_idx" ON "DiscoveryJob"("status", "createdAt");
CREATE INDEX "DiscoveryResult_userId_countryCode_city_idx"
ON "DiscoveryResult"("userId", "countryCode", "city");
CREATE INDEX "DiscoveryResult_userId_category_score_idx"
ON "DiscoveryResult"("userId", "category", "score");
CREATE INDEX "DiscoveryResult_jobId_idx" ON "DiscoveryResult"("jobId");
CREATE INDEX "DiscoveryResult_leadId_idx" ON "DiscoveryResult"("leadId");

ALTER TABLE "DiscoveryJob"
ADD CONSTRAINT "DiscoveryJob_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DiscoveryResult"
ADD CONSTRAINT "DiscoveryResult_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DiscoveryResult"
ADD CONSTRAINT "DiscoveryResult_jobId_fkey"
FOREIGN KEY ("jobId") REFERENCES "DiscoveryJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DiscoveryResult"
ADD CONSTRAINT "DiscoveryResult_leadId_fkey"
FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
