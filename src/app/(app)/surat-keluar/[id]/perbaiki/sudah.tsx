import type { SuratKeluar, Unit, User } from "@prisma/client";
import type { SessionUser } from "@/lib/auth";
import { normalisasiNomor, pesanSuratDiperbaiki, waLink } from "@/lib/wa";
import { WaButton } from "@/components/ui";

type Surat = Pick<SuratKeluar, "nomorSurat" | "tujuan" | "perihal" | "createdById"> & {
  unit: Pick<Unit, "nama">;
  createdBy: Pick<User, "nama" | "noHp">;
  logs: { catatan: string | null }[];
};

/** Pesan setelah Admin/TU menyimpan perbaikan, dengan tombol untuk mengabari pembuat surat. */
export function SudahDiperbaiki({ user, s, url }: { user: SessionUser; s: Surat; url: string }) {
  const catatan = s.logs.findLast((l) => l.catatan?.startsWith("Diperbaiki Admin/TU."))?.catatan;
  if (user.role !== "ADMIN" || !catatan) return null;
  return (
    <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
      <p className="font-semibold">Perbaikan tersimpan</p>
      {s.createdById !== user.id && (
        <>
          <p className="mt-1">Kabari {s.createdBy.nama} supaya surat yang dipegangnya ikut disesuaikan.</p>
          <div className="actions mt-3">
            <WaButton adaNomor={!!normalisasiNomor(s.createdBy.noHp)} href={waLink(s.createdBy.noHp, pesanSuratDiperbaiki({ kepada: s.createdBy.nama, dari: user.name, nomor: s.nomorSurat, surat: { tujuan: s.tujuan, perihal: s.perihal, unit: s.unit.nama }, catatan, url }))}>
              Kabari lewat WhatsApp
            </WaButton>
          </div>
        </>
      )}
    </div>
  );
}
