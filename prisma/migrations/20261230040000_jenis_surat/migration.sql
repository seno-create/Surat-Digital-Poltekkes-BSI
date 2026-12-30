-- Jenis surat: kodenya dipakai di nomor surat keluar (nomor/jenis/POL-BSI/bulan/tahun)
CREATE TABLE "JenisSurat" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JenisSurat_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "JenisSurat_kode_key" ON "JenisSurat"("kode");

INSERT INTO "JenisSurat" ("id", "kode", "nama") VALUES
('jenis-sk', 'SK', 'Surat Keputusan'),
('jenis-st', 'ST', 'Surat Tugas'),
('jenis-und', 'UND', 'Surat Undangan'),
('jenis-se', 'SE', 'Surat Edaran'),
('jenis-ket', 'KET', 'Surat Keterangan'),
('jenis-pmh', 'PMH', 'Surat Permohonan'),
('jenis-pbt', 'PBT', 'Surat Pemberitahuan'),
('jenis-png', 'PNG', 'Surat Pengantar'),
('jenis-ku', 'KU', 'Surat Kuasa'),
('jenis-ba', 'BA', 'Berita Acara'),
('jenis-pks', 'PKS', 'Perjanjian Kerja Sama'),
('jenis-sd', 'SD', 'Surat Dinas (lainnya)');

-- Klasifikasi arsip menjadi pilihan; data lama tetap
ALTER TABLE "SuratKeluar" ADD COLUMN "jenisSuratId" TEXT;
ALTER TABLE "SuratKeluar" ALTER COLUMN "klasifikasiId" DROP NOT NULL;
ALTER TABLE "SuratKeluar" ADD CONSTRAINT "SuratKeluar_jenisSuratId_fkey" FOREIGN KEY ("jenisSuratId") REFERENCES "JenisSurat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
