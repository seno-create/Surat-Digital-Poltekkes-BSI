-- Disposisi pimpinan ke Yayasan Bhakti Setya Indonesia
ALTER TABLE "SuratMasuk" ADD COLUMN "yayasanUntuk" TEXT;
ALTER TABLE "SuratMasuk" ADD COLUMN "yayasanCatatan" TEXT;
ALTER TABLE "SuratMasuk" ADD COLUMN "yayasanDari" TEXT;
ALTER TABLE "SuratMasuk" ADD COLUMN "yayasanAt" TIMESTAMP(3);
