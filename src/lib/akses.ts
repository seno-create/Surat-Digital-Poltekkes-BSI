import type { Prisma, Role } from "@prisma/client";
import type { SessionUser } from "./auth";
import { prisma } from "./prisma";
import { todayJakarta } from "./format";

/** Filter surat masuk yang boleh dilihat user. Admin & pimpinan: semua; lainnya: yang pernah didisposisikan kepadanya. */
export function suratMasukScope(user: SessionUser): Prisma.SuratMasukWhereInput {
  if (user.role === "ADMIN" || user.role === "PIMPINAN") return {};
  return { disposisi: { some: { OR: [{ kepadaId: user.id }, { dariId: user.id }] } } };
}

export async function canViewSuratMasuk(user: SessionUser, id: string) {
  const n = await prisma.suratMasuk.count({ where: { id, ...suratMasukScope(user) } });
  return n > 0;
}

/**
 * Role tujuan yang boleh menerima disposisi dari role tertentu.
 * TU dan pimpinan dapat mendisposisikan ke semua bagian dan pegawai aktif;
 * kepala unit ke kepala unit lain dan staf; staf tidak meneruskan.
 */
export const TUJUAN_DISPOSISI: Record<Role, Role[]> = {
  ADMIN: ["PIMPINAN", "KEPALA_UNIT", "STAF"],
  PIMPINAN: ["PIMPINAN", "KEPALA_UNIT", "STAF"],
  KEPALA_UNIT: ["KEPALA_UNIT", "STAF"],
  STAF: [],
};

export async function kandidatTujuanDisposisi(user: SessionUser) {
  const roles = TUJUAN_DISPOSISI[user.role];
  if (!roles.length) return [];
  return prisma.user.findMany({
    where: {
      aktif: true,
      role: { in: roles },
      id: { not: user.id },
    },
    include: { jabatan: true, unit: true },
    orderBy: [{ role: "asc" }, { nama: "asc" }],
  });
}

export function suratKeluarScope(user: SessionUser): Prisma.SuratKeluarWhereInput {
  if (user.role === "ADMIN" || user.role === "PIMPINAN") return {};
  if (user.role === "KEPALA_UNIT")
    return {
      OR: [
        { createdById: user.id },
        { verifikatorId: user.id },
        ...(user.unitId ? [{ unitId: user.unitId }] : []),
      ],
    };
  return { createdById: user.id };
}

/**
 * Surat masuk yang menunggu tindakan user:
 * - Pimpinan: surat baru yang belum didisposisi, atau disposisi untuknya yang belum diteruskan/diselesaikan.
 * - Admin/TU: surat baru yang belum diteruskan ke pimpinan.
 * Role lain: null (pakai menu Disposisi Saya).
 */
export function menungguDisposisiWhere(user: SessionUser): Prisma.SuratMasukWhereInput | null {
  if (user.role === "PIMPINAN")
    return {
      OR: [
        { status: "BARU", disposisi: { none: {} } },
        { disposisi: { some: { kepadaId: user.id, status: { not: "SELESAI" }, turunan: { none: {} } } } },
      ],
    };
  if (user.role === "ADMIN") return { status: "BARU", disposisi: { none: {} } };
  return null;
}

/**
 * Permintaan nomor yang menunggu tindakan user:
 * - Admin/TU: permintaan yang belum diberi nomor.
 * - Lainnya: miliknya yang dikembalikan TU, atau sudah bernomor tetapi scan lewat batas.
 */
export function perluTindakanNomorWhere(user: SessionUser): Prisma.SuratKeluarWhereInput {
  if (user.role === "ADMIN") return { mintaNomor: true, status: "MENUNGGU_NOMOR" };
  return { mintaNomor: true, createdById: user.id, OR: [{ status: "REVISI" }, { status: "NOMOR_TERBIT", batasArsip: { lt: todayJakarta() } }] };
}
