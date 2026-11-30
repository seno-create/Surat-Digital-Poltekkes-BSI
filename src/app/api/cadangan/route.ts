import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { userDariSession } from "../laporan/_user";

export const runtime = "nodejs";

/** Cadangan (JSON) kolom yang dienkripsi, dalam bentuk terbaca. Hanya admin. */
export async function GET() {
  const user = await userDariSession();
  if (!user || user.role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  const [users, suratMasuk, disposisi, suratKeluar] = await Promise.all([
    prisma.user.findMany({ select: { id: true, username: true, nama: true, noHp: true } }),
    prisma.suratMasuk.findMany({ select: { id: true, nomorAgenda: true, ringkasan: true } }),
    prisma.disposisi.findMany({ select: { id: true, suratMasukId: true, catatan: true, tanggapan: true } }),
    prisma.suratKeluar.findMany({ select: { id: true, nomorSurat: true, perihal: true, isi: true, catatanVerifikasi: true } }),
  ]);
  await audit(user.id, "UNDUH_CADANGAN", "Sistem", null);
  const tgl = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify({ dibuat: new Date().toISOString(), users, suratMasuk, disposisi, suratKeluar }, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="cadangan-data-rahasia-${tgl}.json"` },
  });
}
