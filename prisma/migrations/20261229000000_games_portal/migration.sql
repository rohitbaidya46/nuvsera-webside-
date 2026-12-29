-- CreateEnum
CREATE TYPE "GameSource" AS ENUM ('ORIGINAL', 'GAMEDISTRIBUTION', 'GAMEPIX', 'GAMEMONETIZE', 'SAMPLE');

-- CreateEnum
CREATE TYPE "GameStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "GameOrientation" AS ENUM ('ANY', 'LANDSCAPE', 'PORTRAIT');

-- CreateEnum
CREATE TYPE "GameReportReason" AS ENUM ('BROKEN', 'INAPPROPRIATE', 'ADS', 'COPYRIGHT', 'OTHER');

-- CreateEnum
CREATE TYPE "GameReportStatus" AS ENUM ('OPEN', 'RESOLVED', 'DISMISSED');

-- CreateTable
CREATE TABLE "GameCategory" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'gamepad',
    "description" TEXT,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "kids" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Game" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "instructions" TEXT,
    "controls" JSONB,
    "developer" TEXT,
    "source" "GameSource" NOT NULL,
    "externalId" TEXT,
    "embedUrl" TEXT,
    "playUrl" TEXT,
    "thumbnailUrl" TEXT,
    "previewVideoUrl" TEXT,
    "mobile" BOOLEAN NOT NULL DEFAULT true,
    "orientation" "GameOrientation" NOT NULL DEFAULT 'ANY',
    "width" INTEGER,
    "height" INTEGER,
    "releasedAt" TIMESTAMP(3),
    "status" "GameStatus" NOT NULL DEFAULT 'DRAFT',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "featuredRank" INTEGER NOT NULL DEFAULT 0,
    "trending" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "playCount" INTEGER NOT NULL DEFAULT 0,
    "likeCount" INTEGER NOT NULL DEFAULT 0,
    "dislikeCount" INTEGER NOT NULL DEFAULT 0,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "faqs" JSONB,
    "primaryCategoryId" TEXT,
    "feedPayload" JSONB,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Game_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameCategoryLink" (
    "gameId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,

    CONSTRAINT "GameCategoryLink_pkey" PRIMARY KEY ("gameId","categoryId")
);

-- CreateTable
CREATE TABLE "GameStatDaily" (
    "gameId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "plays" INTEGER NOT NULL DEFAULT 0,
    "seconds" INTEGER NOT NULL DEFAULT 0,
    "adRevenue" DECIMAL(12,2) NOT NULL DEFAULT 0,

    CONSTRAINT "GameStatDaily_pkey" PRIMARY KEY ("gameId","day")
);

-- CreateTable
CREATE TABLE "GameVote" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "voterHash" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameVote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameReport" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "reason" "GameReportReason" NOT NULL,
    "message" TEXT,
    "email" TEXT,
    "reporterHash" TEXT,
    "status" "GameReportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "GameReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameFeedSync" (
    "id" TEXT NOT NULL,
    "source" "GameSource" NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "ok" BOOLEAN NOT NULL DEFAULT false,
    "added" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "hidden" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,

    CONSTRAINT "GameFeedSync_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Player" (
    "id" TEXT NOT NULL,
    "googleSub" TEXT NOT NULL,
    "email" TEXT,
    "name" TEXT,
    "avatarUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerFavorite" (
    "playerId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerFavorite_pkey" PRIMARY KEY ("playerId","gameId")
);

-- CreateTable
CREATE TABLE "PlayerGameHistory" (
    "playerId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "plays" INTEGER NOT NULL DEFAULT 1,
    "lastPlayedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerGameHistory_pkey" PRIMARY KEY ("playerId","gameId")
);

-- CreateTable
CREATE TABLE "PlayerAchievement" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "gameSlug" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerAchievement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameCategory_slug_key" ON "GameCategory"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Game_slug_key" ON "Game"("slug");

-- CreateIndex
CREATE INDEX "Game_status_featured_featuredRank_idx" ON "Game"("status", "featured", "featuredRank");

-- CreateIndex
CREATE INDEX "Game_status_createdAt_idx" ON "Game"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Game_status_playCount_idx" ON "Game"("status", "playCount");

-- CreateIndex
CREATE UNIQUE INDEX "Game_source_externalId_key" ON "Game"("source", "externalId");

-- CreateIndex
CREATE INDEX "GameCategoryLink_categoryId_idx" ON "GameCategoryLink"("categoryId");

-- CreateIndex
CREATE INDEX "GameStatDaily_day_idx" ON "GameStatDaily"("day");

-- CreateIndex
CREATE UNIQUE INDEX "GameVote_gameId_voterHash_key" ON "GameVote"("gameId", "voterHash");

-- CreateIndex
CREATE INDEX "GameReport_status_createdAt_idx" ON "GameReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "GameFeedSync_source_startedAt_idx" ON "GameFeedSync"("source", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Player_googleSub_key" ON "Player"("googleSub");

-- CreateIndex
CREATE INDEX "PlayerGameHistory_playerId_lastPlayedAt_idx" ON "PlayerGameHistory"("playerId", "lastPlayedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerAchievement_playerId_gameSlug_key_key" ON "PlayerAchievement"("playerId", "gameSlug", "key");

-- AddForeignKey
ALTER TABLE "Game" ADD CONSTRAINT "Game_primaryCategoryId_fkey" FOREIGN KEY ("primaryCategoryId") REFERENCES "GameCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameCategoryLink" ADD CONSTRAINT "GameCategoryLink_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameCategoryLink" ADD CONSTRAINT "GameCategoryLink_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "GameCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameStatDaily" ADD CONSTRAINT "GameStatDaily_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameVote" ADD CONSTRAINT "GameVote_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameReport" ADD CONSTRAINT "GameReport_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerFavorite" ADD CONSTRAINT "PlayerFavorite_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerFavorite" ADD CONSTRAINT "PlayerFavorite_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerGameHistory" ADD CONSTRAINT "PlayerGameHistory_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerGameHistory" ADD CONSTRAINT "PlayerGameHistory_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerAchievement" ADD CONSTRAINT "PlayerAchievement_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

