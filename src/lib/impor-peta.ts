/** Pemetaan kolom impor pegawai (aman dipakai di browser). */
export type Peta = { nama: number; niy: number; noHp: number; jabatan: number; status: number };
export const KOLOM_PETA: { key: keyof Peta; label: string; wajib?: boolean }[] = [
  { key: "nama", label: "Nama", wajib: true },
  { key: "noHp", label: "No. WhatsApp", wajib: true },
  { key: "niy", label: "NIY / NIP" },
  { key: "jabatan", label: "Jabatan" },
  { key: "status", label: "Status (Aktif/Nonaktif)" },
];


export type RoleImpor = "PIMPINAN" | "KEPALA_UNIT" | "STAF";

/** Tebak role dari teks jabatan: Direktur/Wakil Direktur → Pimpinan; Kabag/Kaprodi/Ketua/Kepala → Kepala Unit; lainnya Staf. */
export function tebakRole(jabatan: string): RoleImpor {
  const j = jabatan.toLowerCase();
  if (/asisten|staf/.test(j)) return "STAF";
  if (/(^|\W)(direktur|dir\b|plt\.?\s*dir|wd\s*\d|wadir|wakil direktur)/.test(j)) return "PIMPINAN";
  if (/(^|\W)(kabag|ka\.?\s?bag|kaprodi|ka\.?\s?prodi|ketua|kepala|ka\.?\s?upt|kasubag|ka\.?\s?lab|kalab|koor)/.test(j)) return "KEPALA_UNIT";
  return "STAF";
}
