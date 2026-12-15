/** Disposisi pimpinan (Direktur / Plt. Direktur) ke Yayasan Bhakti Setya Indonesia. */
export const NAMA_YAYASAN = "Yayasan Bhakti Setya Indonesia";

export const UNTUK_YAYASAN = ["Persetujuan", "Pertimbangan", "Diketahui"] as const;

/** "Persetujuan; Diketahui" -> ["Persetujuan", "Diketahui"] */
export const daftarUntukYayasan = (v: string | null | undefined) => (v ? v.split("; ").filter(Boolean) : []);
