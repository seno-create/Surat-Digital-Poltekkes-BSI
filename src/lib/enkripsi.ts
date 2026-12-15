/**
 * Enkripsi tingkat aplikasi (AES-256-GCM) untuk kolom sensitif.
 *
 * Kunci: env DATA_ENCRYPTION_KEY = 32 byte acak dalam base64
 * (buat di halaman Pengaturan, atau `openssl rand -base64 32`).
 * Nilai terenkripsi disimpan sebagai "enc:v1:<iv>:<tag>:<data>" (base64), sehingga
 * data lama (teks biasa) dan data terenkripsi bisa hidup berdampingan.
 *
 * PENTING: bila kunci hilang, data terenkripsi TIDAK dapat dibuka kembali.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

const AWALAN = "enc:v1:";
export const TERKUNCI = "🔒 (terenkripsi, kunci tidak tersedia)";

let cache: { raw: string; key: Buffer | null } | null = null;
export function kunci(): Buffer | null {
  const raw = process.env.DATA_ENCRYPTION_KEY?.trim() ?? "";
  if (cache?.raw === raw) return cache.key;
  let key: Buffer | null = null;
  if (raw) {
    const b = Buffer.from(raw, "base64");
    if (b.length !== 32) throw new Error("DATA_ENCRYPTION_KEY harus 32 byte (base64 dari 32 byte acak).");
    key = b;
  }
  cache = { raw, key };
  return key;
}

export const enkripsiAktif = () => !!kunci();
export const terenkripsi = (v: unknown): boolean => typeof v === "string" && v.startsWith(AWALAN);

export function enkripsi<T extends string | null | undefined>(v: T): T {
  const key = kunci();
  if (!key || typeof v !== "string" || v === "" || v.startsWith(AWALAN)) return v;
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([c.update(v, "utf8"), c.final()]);
  return `${AWALAN}${iv.toString("base64")}:${c.getAuthTag().toString("base64")}:${data.toString("base64")}` as T;
}

export function dekripsi<T extends string | null | undefined>(v: T): T {
  if (typeof v !== "string" || !v.startsWith(AWALAN)) return v;
  const key = kunci();
  if (!key) return TERKUNCI as T;
  try {
    const [iv, tag, data] = v.slice(AWALAN.length).split(":");
    const d = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8") as T;
  } catch {
    return "🔒 (gagal dibuka: kunci tidak cocok)" as T;
  }
}

/** Kolom yang dienkripsi, per model Prisma. */
export const KOLOM_RAHASIA = {
  user: ["noHp"],
  suratMasuk: ["ringkasan", "yayasanCatatan"],
  disposisi: ["catatan", "tanggapan"],
  suratKeluar: ["isi", "catatanVerifikasi"],
} as const;
