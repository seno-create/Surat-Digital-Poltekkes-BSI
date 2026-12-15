/**
 * Link masuk otomatis untuk pesan WhatsApp.
 *
 * Token = payload (user, halaman tujuan, kedaluwarsa, penanda) + tanda tangan HMAC
 * dengan NEXTAUTH_SECRET dan hash password penerima. Akibatnya link:
 * - hanya untuk satu orang dan satu halaman tujuan,
 * - kedaluwarsa (±7 hari),
 * - otomatis batal bila password diganti atau akun dinonaktifkan,
 * - hanya bisa dipakai SEKALI (dicatat di tabel TautanTerpakai saat login).
 * Membuka link (GET, termasuk pratinjau WhatsApp) tidak memakai token; token baru
 * terpakai saat halaman /login/tautan menjalankan login.
 */
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { prisma } from "./prisma";

const HARI = 24 * 60 * 60 * 1000;
const b64 = (s: string) => Buffer.from(s).toString("base64url");

type Payload = { u: string; t: string; e: number; n: string };
type UserKunci = { id: string; passwordHash: string };

function tanda(payload: string, passwordHash: string) {
  const rahasia = process.env.NEXTAUTH_SECRET ?? "";
  return createHmac("sha256", rahasia).update(`${payload}.${passwordHash}`).digest("base64url");
}

/** Buat link masuk otomatis. `tujuan` = path relatif (mis. /surat-masuk/abc), `penanda` = id disposisi/surat. */
export function linkMasuk(base: string, user: UserKunci, tujuan: string, penanda: string) {
  // Kedaluwarsa dibulatkan per hari agar link sama di setiap tampilan halaman pada hari itu
  const e = Math.floor(Date.now() / HARI) * HARI + 8 * HARI;
  const payload = b64(JSON.stringify({ u: user.id, t: tujuan, e, n: penanda } satisfies Payload));
  return `${base}/login/tautan?k=${payload}.${tanda(payload, user.passwordHash)}`;
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Periksa token tanpa memakainya. Mengembalikan user & tujuan, atau pesan galat. */
export async function periksaToken(token: string | null | undefined) {
  const [payload, sig] = (token ?? "").split(".");
  if (!payload || !sig) return { error: "Link tidak valid." } as const;
  let data: Payload;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return { error: "Link tidak valid." } as const;
  }
  if (!data?.u || typeof data.t !== "string" || !data.t.startsWith("/") || data.t.startsWith("//")) return { error: "Link tidak valid." } as const;
  const user = await prisma.user.findUnique({ where: { id: data.u } });
  if (!user || !user.aktif) return { error: "Akun tidak ditemukan atau nonaktif." } as const;
  const harus = Buffer.from(tanda(payload, user.passwordHash));
  const ada = Buffer.from(sig);
  if (harus.length !== ada.length || !timingSafeEqual(harus, ada)) return { error: "Link tidak valid atau password akun sudah diganti." } as const;
  if (Date.now() > data.e) return { error: "Link sudah kedaluwarsa." } as const;
  const terpakai = await prisma.tautanTerpakai.findUnique({ where: { tokenHash: hashToken(token!) } });
  if (terpakai) return { error: "Link ini sudah pernah dipakai. Silakan masuk dengan username dan password.", pemilik: user.id, tujuan: data.t } as const;
  return { user, tujuan: data.t } as const;
}

/** Pakai token (sekali saja). Mengembalikan user bila berhasil. */
export async function pakaiToken(token: string) {
  const cek = await periksaToken(token);
  if ("error" in cek) return null;
  try {
    await prisma.tautanTerpakai.create({ data: { tokenHash: hashToken(token), userId: cek.user.id } });
  } catch {
    return null; // dipakai bersamaan
  }
  return cek.user;
}
