-- CreateTable
CREATE TABLE "user_category_rules" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "keyword" VARCHAR(100) NOT NULL,
    "categoryId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_category_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_category_rules_userId_idx" ON "user_category_rules"("userId");

-- CreateIndex
CREATE INDEX "user_category_rules_categoryId_idx" ON "user_category_rules"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "user_category_rules_userId_keyword_key" ON "user_category_rules"("userId", "keyword");

-- AddForeignKey
ALTER TABLE "user_category_rules" ADD CONSTRAINT "user_category_rules_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_category_rules" ADD CONSTRAINT "user_category_rules_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
