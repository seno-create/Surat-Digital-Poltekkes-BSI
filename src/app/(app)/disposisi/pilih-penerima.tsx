"use client";

import { useMemo, useState } from "react";

export type Penerima = { id: string; nama: string; ket: string; grup: string; adaWa: boolean };

/**
 * Pemilih penerima disposisi untuk banyak pegawai: cari, kelompok per bagian,
 * pilih semua per kelompok, dan chip penerima terpilih. Mengirim name="kepadaId".
 */
export function PilihPenerima({ daftar, grupAwal }: { daftar: Penerima[]; grupAwal: string[] }) {
  const [dipilih, setDipilih] = useState<Set<string>>(new Set());
  const [cari, setCari] = useState("");
  const [buka, setBuka] = useState<Set<string>>(new Set(grupAwal));

  const grup = useMemo(() => {
    const m = new Map<string, Penerima[]>();
    daftar.forEach((p) => m.set(p.grup, [...(m.get(p.grup) ?? []), p]));
    return [...m.entries()];
  }, [daftar]);

  const q = cari.trim().toLowerCase();
  const cocok = (p: Penerima) => !q || p.nama.toLowerCase().includes(q) || p.ket.toLowerCase().includes(q) || p.grup.toLowerCase().includes(q);
  const ubah = (ids: string[], pilih: boolean) =>
    setDipilih((s) => {
      const n = new Set(s);
      ids.forEach((id) => (pilih ? n.add(id) : n.delete(id)));
      return n;
    });
  const terpilih = daftar.filter((p) => dipilih.has(p.id));

  return (
    <div className="space-y-2">
      {/* Nilai yang dikirim ke server */}
      {terpilih.map((p) => <input key={p.id} type="hidden" name="kepadaId" value={p.id} />)}

      <div className="flex flex-wrap items-center gap-1.5">
        {terpilih.length === 0 ? (
          <span className="text-sm text-slate-500">Belum ada penerima dipilih.</span>
        ) : (
          <>
            <span className="mr-1 text-sm font-medium text-slate-700">{terpilih.length} penerima:</span>
            {terpilih.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => ubah([p.id], false)}
                className="inline-flex max-w-full items-center gap-1 rounded-full bg-brand-50 py-1 pl-2.5 pr-2 text-xs font-medium text-brand-800 ring-1 ring-brand-100 hover:bg-brand-100"
                title="Hapus dari penerima"
              >
                <span className="truncate">{p.nama.split(",")[0]}</span>
                <span aria-hidden className="text-brand-700">✕</span>
              </button>
            ))}
            <button type="button" onClick={() => setDipilih(new Set())} className="ml-1 text-xs text-slate-500 underline">Hapus semua</button>
          </>
        )}
      </div>

      <input
        type="search"
        className="input"
        placeholder={`Cari nama, jabatan, atau bagian (${daftar.length} pegawai)…`}
        value={cari}
        onChange={(e) => setCari(e.target.value)}
      />

      <div className="max-h-[26rem] divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200">
        {grup.map(([nama, anggota]) => {
          const tampil = anggota.filter(cocok);
          if (!tampil.length) return null;
          const terbuka = !!q || buka.has(nama);
          const jmlPilih = anggota.filter((p) => dipilih.has(p.id)).length;
          const semua = tampil.every((p) => dipilih.has(p.id));
          return (
            <div key={nama}>
              <div className="sticky top-0 z-10 flex items-center gap-2 bg-slate-50 px-2 py-1.5">
                <button
                  type="button"
                  className="flex min-h-9 min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold text-slate-700"
                  onClick={() => setBuka((s) => { const n = new Set(s); if (n.has(nama)) n.delete(nama); else n.add(nama); return n; })}
                  aria-expanded={terbuka}
                >
                  <span className={`inline-block w-3 text-slate-400 transition-transform ${terbuka ? "rotate-90" : ""}`}>›</span>
                  <span className="min-w-0 flex-1 truncate">{nama}</span>
                  <span className="shrink-0 text-xs font-normal text-slate-500">{jmlPilih ? `${jmlPilih}/` : ""}{anggota.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => ubah(tampil.map((p) => p.id), !semua)}
                  className="btn-secondary btn-sm shrink-0"
                >
                  {semua ? "Batal semua" : q ? "Pilih hasil" : "Pilih semua"}
                </button>
              </div>
              {terbuka && (
                <ul className="grid gap-0.5 p-1.5 sm:grid-cols-2">
                  {tampil.map((p) => (
                    <li key={p.id}>
                      <label className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 text-sm hover:bg-slate-50 sm:gap-2 sm:py-1.5">
                        <input
                          type="checkbox"
                          checked={dipilih.has(p.id)}
                          onChange={(e) => ubah([p.id], e.target.checked)}
                          className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600 sm:h-4 sm:w-4"
                        />
                        <span className="min-w-0">
                          {p.nama}
                          <span className="block text-xs text-slate-500">
                            {p.ket}
                            {!p.adaWa && <span className="text-amber-600"> · no. WA belum diisi</span>}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
        {daftar.filter(cocok).length === 0 && <p className="p-4 text-center text-sm text-slate-500">Tidak ada pegawai yang cocok dengan &quot;{cari}&quot;.</p>}
      </div>
    </div>
  );
}
