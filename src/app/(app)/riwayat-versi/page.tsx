import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { CHANGELOG, VERSI_APLIKASI, type JenisPerubahan } from "@/lib/changelog";
import { tgl } from "@/lib/format";

export const metadata: Metadata = { title: "Riwayat Versi" };

const JENIS: Record<JenisPerubahan, { label: string; warna: string }> = {
  baru: { label: "Baru", warna: "bg-emerald-100 text-emerald-800" },
  peningkatan: { label: "Peningkatan", warna: "bg-sky-100 text-sky-800" },
  perbaikan: { label: "Perbaikan", warna: "bg-amber-100 text-amber-800" },
};

export default function Page() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Riwayat Versi" />
      <ol className="space-y-3 sm:space-y-4">
        {CHANGELOG.map((r) => (
          <li key={r.versi} className="card">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <span className="font-semibold text-brand-700">Versi {r.versi}</span>
              {r.versi === VERSI_APLIKASI && <span className="badge bg-brand-600 text-white">Versi saat ini</span>}
              <time dateTime={r.tanggal} className="ml-auto text-slate-600">{tgl(r.tanggal)}</time>
            </div>
            <h2 className="mt-1 text-base font-semibold text-slate-800">{r.judul}</h2>
            <ul className="mt-3 space-y-3 sm:space-y-2">
              {r.perubahan.map((p) => (
                <li key={p.teks} className="text-[15px] leading-relaxed text-slate-700 sm:flex sm:items-start sm:gap-3 sm:text-sm">
                  <span className="mb-1 block shrink-0 sm:mb-0 sm:w-24">
                    <span className={`badge ${JENIS[p.jenis].warna}`}>{JENIS[p.jenis].label}</span>
                  </span>
                  <span className="min-w-0 break-words">{p.teks}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
