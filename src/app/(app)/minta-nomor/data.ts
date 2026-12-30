import type { SuratKeluar } from "@prisma/client";
import type { SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { todayJakarta } from "@/lib/format";

export async function opsiNomor() {
  const [jenis, klasifikasi, unit] = await Promise.all([
    prisma.jenisSurat.findMany({ where: { aktif: true }, orderBy: { nama: "asc" } }),
    prisma.klasifikasi.findMany({ orderBy: { kode: "asc" } }),
    prisma.unit.findMany({ where: { aktif: true }, orderBy: { nama: "asc" } }),
  ]);
  return {
    jenis: jenis.map((j) => ({ id: j.id, label: `${j.nama} (${j.kode})` })),
    klasifikasi: klasifikasi.map((k) => ({ id: k.id, label: `${k.kode} – ${k.nama}` })),
    unit: unit.map((u) => ({ id: u.id, label: `${u.kode} – ${u.nama}` })),
  };
}

/** Yang boleh mengunggah scan: peminta, Admin/TU, dan kepala unit dari unit surat itu. */
export function bisaArsipkan(user: SessionUser, s: Pick<SuratKeluar, "createdById" | "unitId">) {
  return user.role === "ADMIN" || s.createdById === user.id || (user.role === "KEPALA_UNIT" && user.unitId === s.unitId);
}

export function lewatBatas(s: Pick<SuratKeluar, "status" | "batasArsip">) {
  return s.status === "NOMOR_TERBIT" && !!s.batasArsip && s.batasArsip < todayJakarta();
}
