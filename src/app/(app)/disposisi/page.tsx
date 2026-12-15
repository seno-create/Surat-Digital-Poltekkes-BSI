import Link from "next/link";
import type { StatusDisposisi } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { tgl, tglJam } from "@/lib/format";
import { Badge, Empty, PageHeader, WaButton } from "@/components/ui";
import { normalisasiNomor, pesanDisposisi, pesanSelesai, waLink } from "@/lib/wa";
import { linkMasuk } from "@/lib/tautan";
import { baseUrl } from "@/lib/url";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; tab?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const terkirim = sp.tab === "terkirim";
  const rows = await prisma.disposisi.findMany({
    where: {
      ...(terkirim ? { dariId: user.id } : { kepadaId: user.id }),
      ...(sp.status ? { status: sp.status as StatusDisposisi } : {}),
    },
    include: { suratMasuk: true, dari: true, kepada: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const now = new Date();
  const url = await baseUrl();

  return (
    <>
      <PageHeader title="Disposisi" />
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="grid grid-cols-2 gap-2 md:flex">
        <Link href="/disposisi" className={!terkirim ? "btn-primary" : "btn-secondary"}>Masuk ke Saya</Link>
        <Link href="/disposisi?tab=terkirim" className={terkirim ? "btn-primary" : "btn-secondary"}>Yang Saya Kirim</Link>
        </div>
        <form className="flex gap-2 md:ml-auto">
          {terkirim && <input type="hidden" name="tab" value="terkirim" />}
          <select name="status" defaultValue={sp.status ?? ""} className="input">
            <option value="">Semua status</option>
            <option value="BELUM_DIBACA">Belum dibaca</option>
            <option value="DIBACA">Dibaca</option>
            <option value="DIPROSES">Diproses</option>
            <option value="SELESAI">Selesai</option>
          </select>
          <button className="btn-secondary shrink-0">Filter</button>
        </form>
      </div>
      <div className="card overflow-x-auto p-0">
        {rows.length === 0 ? (
          <Empty text="Tidak ada disposisi." />
        ) : (
          <table className="tbl tbl-cards">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>{terkirim ? "Kepada" : "Dari"}</th>
                <th>Surat</th>
                <th>Instruksi</th>
                <th>Batas Waktu</th>
                <th>Status</th>
                <th>WhatsApp</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const telat = d.batasWaktu && d.status !== "SELESAI" && d.batasWaktu < now;
                return (
                  <tr key={d.id} className={d.status === "BELUM_DIBACA" && !terkirim ? "bg-amber-50 font-medium" : ""}>
                    <td data-label="Tanggal" className="whitespace-nowrap">{tglJam(d.createdAt)}</td>
                    <td data-label={terkirim ? "Kepada" : "Dari"}>{terkirim ? d.kepada.nama : d.dari.nama}</td>
                    <td className="td-title">
                      <Link href={`/surat-masuk/${d.suratMasukId}`} className="text-brand-700 hover:underline">{d.suratMasuk.perihal}</Link>
                      <div className="text-xs text-slate-500">{d.suratMasuk.nomorAgenda} · {d.suratMasuk.pengirim}</div>
                    </td>
                    <td data-label="Instruksi" className="max-w-xs">{d.instruksi}</td>
                    <td data-label="Batas Waktu" className={`whitespace-nowrap ${telat ? "font-semibold text-red-600" : ""}`}>{d.batasWaktu ? tgl(d.batasWaktu) : "-"}</td>
                    <td data-label="Status"><Badge value={d.status} /></td>
                    <td className="td-actions">
                      {terkirim ? (
                        <WaButton small adaNomor={!!normalisasiNomor(d.kepada.noHp)} href={waLink(d.kepada.noHp, pesanDisposisi({ kepada: d.kepada.nama, dari: d.dari.nama, surat: d.suratMasuk, d, url: `${url}/surat-masuk/${d.suratMasukId}`, username: d.kepada.username, linkMasuk: linkMasuk(url, d.kepada, `/surat-masuk/${d.suratMasukId}`, `d:${d.id}`) }))}>
                          Kirim WA
                        </WaButton>
                      ) : d.status === "SELESAI" ? (
                        <WaButton small adaNomor={!!normalisasiNomor(d.dari.noHp)} href={waLink(d.dari.noHp, pesanSelesai({ kepada: d.dari.nama, dari: d.kepada.nama, surat: d.suratMasuk, d, url: `${url}/surat-masuk/${d.suratMasukId}` }))}>
                          Laporkan
                        </WaButton>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
