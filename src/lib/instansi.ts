/** Identitas instansi untuk kop, login, dan laporan. Env INSTANSI_NAMA / INSTANSI_ALAMAT tetap bisa menimpa. */
export const KAMPUS = [
  "Kampus 1: Jl. Janti / Gedongkuning Selatan No. 336, Rejowinangun, Yogyakarta",
  "Kampus 2: Jl. Purwanggan / Pakualaman No. 35, Yogyakarta",
];
export const NAMA_INSTANSI = process.env.INSTANSI_NAMA || "Politeknik Kesehatan Bhakti Setya Indonesia";
export const ALAMAT_INSTANSI = process.env.INSTANSI_ALAMAT || KAMPUS.join(" · ");
/** Baris alamat di kop: env bila diisi, selain itu dua baris kampus. */
export const BARIS_ALAMAT = process.env.INSTANSI_ALAMAT ? [process.env.INSTANSI_ALAMAT] : KAMPUS;
