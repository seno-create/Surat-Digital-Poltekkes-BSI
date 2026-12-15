import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canViewSuratMasuk } from "@/lib/akses";
import { tgl } from "@/lib/format";
import { PrintButton } from "@/components/client";
import { Kop } from "@/components/ui";
import { INSTRUKSI } from "../../../disposisi/form";
import { daftarUntukYayasan, NAMA_YAYASAN, UNTUK_YAYASAN } from "@/lib/yayasan";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!(await canViewSuratMasuk(user, id))) notFound();
  const s = await prisma.suratMasuk.findUnique({
    where: { id },
    include: {
      disposisi: {
        include: { dari: { include: { jabatan: true } }, kepada: { include: { jabatan: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!s) notFound();
  const dipakai = new Set(s.disposisi.flatMap((d) => d.instruksi.split("; ")));
  const untukYayasan = new Set(daftarUntukYayasan(s.yayasanUntuk));

  return (
    <>
    <div className="no-print mx-auto mb-3 flex max-w-[210mm] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-slate-500">Pratinjau lembar disposisi. Di HP, gunakan tombol cetak lalu pilih &quot;Simpan sebagai PDF&quot;.</p>
      <PrintButton />
    </div>
    <div className="mx-auto max-w-[210mm] bg-white p-4 [overflow-wrap:anywhere] text-[15px] leading-relaxed print:leading-snug text-black shadow sm:p-8 sm:text-[16px] print:p-0 print:text-[16px] print:shadow-none">
      <Kop />
      <h1 className="my-4 print:my-2 text-center text-xl font-bold underline">LEMBAR DISPOSISI</h1>
      {/* HP: dua kolom (label | isi) agar tulisan besar tidak terpotong; layar lebar & cetak: empat kolom */}
      <table className="w-full border-collapse border border-black sm:hidden print:hidden [&_td]:border [&_td]:border-black [&_td]:p-1.5 [&_td:first-child]:w-[38%]">
        <tbody>
          <tr><td>Nomor Agenda</td><td>{s.nomorAgenda}</td></tr>
          <tr><td>Sifat</td><td>{s.sifat}</td></tr>
          <tr><td>Asal Surat</td><td>{s.pengirim}</td></tr>
          <tr><td>Nomor Surat</td><td>{s.nomorSurat}</td></tr>
          <tr><td>Tgl. Surat</td><td>{tgl(s.tanggalSurat)}</td></tr>
          <tr><td>Diterima Tgl.</td><td>{tgl(s.tanggalTerima)}</td></tr>
          <tr><td>Lampiran</td><td>{s.lampiran || "-"}</td></tr>
          <tr><td>Perihal</td><td>{s.perihal}</td></tr>
        </tbody>
      </table>
      <table className="hidden w-full border-collapse border border-black sm:table print:table [&_td]:border [&_td]:border-black [&_td]:p-1.5">
        <tbody>
          <tr><td className="w-1/4">Nomor Agenda</td><td>{s.nomorAgenda}</td><td className="w-1/5">Sifat</td><td>{s.sifat}</td></tr>
          <tr><td>Asal Surat</td><td colSpan={3}>{s.pengirim}</td></tr>
          <tr><td>Nomor Surat</td><td>{s.nomorSurat}</td><td>Tgl. Surat</td><td>{tgl(s.tanggalSurat)}</td></tr>
          <tr><td>Diterima Tgl.</td><td>{tgl(s.tanggalTerima)}</td><td>Lampiran</td><td>{s.lampiran || "-"}</td></tr>
          <tr><td>Perihal</td><td colSpan={3}>{s.perihal}</td></tr>
        </tbody>
      </table>

      <table className="mt-3 w-full border-collapse border border-black [&_td]:border [&_td]:border-black [&_td]:p-1.5 [&_th]:border [&_th]:border-black [&_th]:p-1.5">
        <thead>
          <tr><th className="w-1/2">Instruksi</th><th>Diteruskan Kepada</th></tr>
        </thead>
        <tbody>
          <tr>
            <td className="align-top">
              {INSTRUKSI.map((i) => (
                <div key={i}>{dipakai.has(i) ? "☑" : "☐"} {i}</div>
              ))}
            </td>
            <td className="align-top">
              {s.disposisi.length === 0 && <div className="h-32" />}
              {s.disposisi.map((d) => (
                <div key={d.id} className="mb-2">
                  <b>{d.kepada.jabatan?.nama ?? d.kepada.nama}</b> ({d.kepada.nama})
                  <div className="text-[14px] sm:text-[15px] print:text-[15px]">dari {d.dari.jabatan?.nama ?? d.dari.nama} · {tgl(d.createdAt)}{d.batasWaktu && ` · batas ${tgl(d.batasWaktu)}`}</div>
                  <div className="text-[14px] sm:text-[15px] print:text-[15px] italic">{d.instruksi}</div>
                  {d.catatan && <div className="text-[14px] sm:text-[15px] print:text-[15px]"><b>Catatan:</b> {d.catatan}</div>}
                </div>
              ))}
            </td>
          </tr>
        </tbody>
      </table>
      {/* Bagian Yayasan: dibuat menonjol, warna ikut tercetak */}
      <section className="mt-4 print:mt-3 overflow-hidden rounded-lg border-2 border-brand-700 [-webkit-print-color-adjust:exact] [print-color-adjust:exact] [break-inside:avoid]">
        <div className="flex items-center gap-3 bg-brand-700 px-3 py-2.5 text-white sm:px-4 print:py-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-10 w-10 shrink-0 rounded-full bg-white p-0.5 print:h-8 print:w-8" />
          <div className="min-w-0">
            <p className="text-[12px] font-semibold uppercase tracking-[0.15em] text-amber-200">Disposisi kepada</p>
            <p className="text-[17px] font-bold uppercase leading-tight sm:text-[18px]">{NAMA_YAYASAN}</p>
          </div>
        </div>
        <div className="h-1 bg-amber-400" />
        <div className="space-y-3 bg-brand-50 p-3 sm:p-4 print:space-y-2 print:p-3">
          <p className="text-[14px] text-slate-700 sm:text-[15px]">
            {s.yayasanDari ? <>Dari <b className="text-black">{s.yayasanDari}</b>{s.yayasanAt && <> · {tgl(s.yayasanAt)}</>}</> : <>Dari Direktur / Plt. Direktur · Tgl. ....................</>}
          </p>
          <p className="text-[13px] font-semibold uppercase tracking-wider text-brand-800">Mohon untuk</p>
          <div className="grid gap-2 sm:grid-cols-3 print:grid-cols-3">
            {UNTUK_YAYASAN.map((u, i) => {
              const aktif = untukYayasan.has(u);
              return (
                <div
                  key={u}
                  className={`flex items-center gap-2.5 rounded-md border-2 px-3 py-2 print:py-1 ${aktif ? "border-brand-700 bg-white font-bold text-brand-800 shadow-sm" : "border-slate-300 bg-white/70 text-slate-600"}`}
                >
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border-2 text-[15px] leading-none ${aktif ? "border-brand-700 bg-brand-700 text-white" : "border-slate-400 bg-white"}`}>
                    {aktif ? "✓" : ""}
                  </span>
                  <span>{i + 1}. {u}</span>
                </div>
              );
            })}
          </div>
          <div className="rounded-md border-l-4 border-amber-400 bg-white px-3 py-2">
            <p className="text-[13px] font-semibold uppercase tracking-wider text-amber-700">Catatan untuk Yayasan</p>
            {s.yayasanCatatan ? (
              <p className="mt-0.5 whitespace-pre-wrap">{s.yayasanCatatan}</p>
            ) : (
              <div className="mt-3 space-y-5 pb-1 print:mt-2 print:space-y-4">
                <div className="border-b border-dotted border-slate-400" />
                <div className="border-b border-dotted border-slate-400" />
              </div>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] print:grid-cols-[1fr_auto]">
            <div className="rounded-md border border-slate-300 bg-white px-3 py-2">
              <p className="text-[13px] font-semibold uppercase tracking-wider text-slate-600">Tanggapan Yayasan</p>
              <div className="mt-3 space-y-5 pb-1 print:mt-2 print:space-y-4">
                <div className="border-b border-dotted border-slate-400" />
                <div className="border-b border-dotted border-slate-400" />
              </div>
            </div>
            <div className="rounded-md border border-slate-300 bg-white px-3 py-2 sm:w-44 print:w-44">
              <p className="text-[13px] font-semibold uppercase tracking-wider text-slate-600">Paraf &amp; Tgl.</p>
              <div className="h-14 print:h-9" />
            </div>
          </div>
        </div>
      </section>
      <div className="mt-3 min-h-24 border border-black p-1.5 print:min-h-16">
        <p className="font-semibold">Catatan / Tanggapan:</p>
        {s.disposisi.filter((d) => d.tanggapan).map((d) => (
          <p key={d.id}>- {d.kepada.nama}: {d.tanggapan}</p>
        ))}
      </div>
    </div>
    </>
  );
}
