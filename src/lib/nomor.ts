import type { Prisma, StatusSuratKeluar } from "@prisma/client";

const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** Naikkan counter secara atomik di dalam transaksi dan kembalikan nilai baru. */
export async function nextCounter(tx: Pick<Prisma.TransactionClient, "$queryRaw">, key: string): Promise<number> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "Counter" ("key", "value") VALUES (${key}, 1)
    ON CONFLICT ("key") DO UPDATE SET "value" = "Counter"."value" + 1
    RETURNING "value"`;
  return Number(rows[0].value);
}

export function formatNomorAgenda(urut: number, tahun: number) {
  return `${String(urut).padStart(4, "0")}/SM/${tahun}`;
}

/**
 * Susunan nomor surat keluar kampus: nomor/jenis surat/POL-BSI/bulan/tahun.
 * Sengaja tetap di kode (env FORMAT_NOMOR_SURAT tidak lagi dibaca) agar nilai lama di Vercel tidak menimpanya.
 */
export const FORMAT_NOMOR_SURAT = "{urut}/{jenis}/POL-BSI/{bulan_romawi}/{tahun}";

export function formatNomorSurat(opts: {
  urut: number;
  /** Kode jenis surat, mis. SK */
  jenis: string;
  tanggal: Date;
}) {
  const bulan = opts.tanggal.getUTCMonth();
  return FORMAT_NOMOR_SURAT
    .replace("{urut}", String(opts.urut).padStart(3, "0"))
    .replace("{jenis}", opts.jenis)
    .replace("{bulan_romawi}", ROMAWI[bulan])
    .replace("{bulan}", String(bulan + 1).padStart(2, "0"))
    .replace("{tahun}", String(opts.tanggal.getUTCFullYear()));
}

/** Status surat keluar yang nomornya sudah terbit dan berlaku (tidak termasuk BATAL). */
export const STATUS_TERBIT: StatusSuratKeluar[] = ["DISETUJUI", "TERKIRIM", "NOMOR_TERBIT", "SELESAI"];

/** Batas unggah scan bertanda tangan, dihitung dari hari nomor terbit. */
export const BATAS_ARSIP_HARI_KERJA = 3;

/** Tambah hari kerja (Senin–Jumat). Libur nasional tidak dihitung. Tanggal UTC tengah malam. */
export function tambahHariKerja(d: Date, n: number) {
  const x = new Date(d);
  while (n > 0) {
    x.setUTCDate(x.getUTCDate() + 1);
    if (x.getUTCDay() !== 0 && x.getUTCDay() !== 6) n--;
  }
  return x;
}

/**
 * Nilai penghitung satu tahun setelah sebuah surat berganti nomor urut.
 * - Bila nomor yang dilepas adalah nomor terakhir, nomor itu bisa dipakai lagi (turun satu).
 * - Penghitung tidak pernah di bawah nomor yang baru dipakai, sehingga nomor berikutnya tidak kembar.
 */
export function penghitungSetelah(nilai: number, dilepas: number | null, dipakai: number | null) {
  const n = dilepas !== null && dilepas === nilai && dilepas !== dipakai ? nilai - 1 : nilai;
  return Math.max(n, dipakai ?? 0);
}
