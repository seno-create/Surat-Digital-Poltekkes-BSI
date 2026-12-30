-- Minta nomor surat: surat dibuat sendiri oleh unit, aplikasi hanya memberi nomor dan menyimpan arsipnya
ALTER TYPE "StatusSuratKeluar" ADD VALUE 'MENUNGGU_NOMOR';
ALTER TYPE "StatusSuratKeluar" ADD VALUE 'NOMOR_TERBIT';
ALTER TYPE "StatusSuratKeluar" ADD VALUE 'SELESAI';
ALTER TYPE "StatusSuratKeluar" ADD VALUE 'BATAL';

ALTER TABLE "SuratKeluar" ADD COLUMN "mintaNomor" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "batasArsip" DATE;
