import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/client";
import { simpanMaster } from "../actions";
import { BatalLink, EditLink, HapusButton } from "../shared";

export default async function Page({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireUser(["ADMIN"]);
  const { edit } = await searchParams;
  const rows = await prisma.jenisSurat.findMany({ orderBy: { kode: "asc" }, include: { _count: { select: { suratKeluar: true } } } });
  const e = rows.find((r) => r.id === edit);
  return (
    <>
      <PageHeader title="Jenis Surat" />
      <p className="mb-4 max-w-2xl text-sm text-slate-600">Kode ini menjadi bagian kedua nomor surat, mis. 126/<b>SK</b>/POL-BSI/XII/2026. Perubahan kode tidak mengubah nomor yang sudah terbit. Jenis yang sudah dipakai tidak bisa dihapus, tetapi bisa dinonaktifkan.</p>
      <div className="grid gap-5 lg:grid-cols-3">
        <ActionForm action={simpanMaster} className="card space-y-3" key={e?.id ?? "baru"}>
          <h2 className="font-semibold">{e ? "Edit Jenis Surat" : "Tambah Jenis Surat"}</h2>
          <input type="hidden" name="entitas" value="jenis-surat" />
          {e && <input type="hidden" name="id" value={e.id} />}
          <div><label className="lbl">Kode (dipakai di nomor surat)</label><input name="kode" className="input" defaultValue={e?.kode} placeholder="mis. SK, ST, UND" required /></div>
          <div><label className="lbl">Nama jenis surat</label><input name="nama" className="input" defaultValue={e?.nama} required /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={e?.aktif ?? true} /> Aktif</label>
          <div className="flex gap-2"><SubmitButton>Simpan</SubmitButton>{e && <BatalLink />}</div>
        </ActionForm>
        <div className="card overflow-x-auto p-0 lg:col-span-2">
          <table className="tbl tbl-cards">
            <thead><tr><th>Kode</th><th>Nama</th><th>Surat</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td data-label="Kode" className="font-mono">{r.kode}</td><td className="td-title font-medium lg:font-normal">{r.nama}</td><td data-label="Surat">{r._count.suratKeluar}</td>
                  <td data-label="Status">{r.aktif ? "Aktif" : "Nonaktif"}</td>
                  <td className="td-actions flex justify-end gap-1"><EditLink id={r.id} /><HapusButton entitas="jenis-surat" id={r.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
