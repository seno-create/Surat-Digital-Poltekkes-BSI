-- Link masuk otomatis sekali pakai dari pesan WhatsApp
CREATE TABLE "TautanTerpakai" (
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dipakaiAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TautanTerpakai_pkey" PRIMARY KEY ("tokenHash")
);
CREATE INDEX "TautanTerpakai_userId_idx" ON "TautanTerpakai"("userId");
ALTER TABLE "TautanTerpakai" ADD CONSTRAINT "TautanTerpakai_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
