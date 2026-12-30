import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { suratKeluarScope } from "@/lib/akses";
import { label, tgl } from "@/lib/format";
import { isiTemplate } from "@/lib/template";
import { PrintButton } from "@/components/client";
import { KakiSurat, KepalaSurat } from "@/components/kop-surat";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await prisma.suratKeluar.findFirst({ where: { id, ...suratKeluarScope(user) } });
  if (!s) notFound();
  const draft = !["DISETUJUI", "TERKIRIM"].includes(s.status);

  return (
    <>
    <div className="no-print mx-auto mb-3 flex max-w-[210mm] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-slate-500">Pratinjau ukuran A4. Di HP, gunakan tombol cetak lalu pilih &quot;Simpan sebagai PDF&quot;.</p>
      <PrintButton />
    </div>
    {/* Kop memenuhi lembar A4 sampai tepi, jadi margin kertas diatur di dalam halaman. */}
    <style>{"@page { size: A4; margin: 0; }"}</style>
    <div className="relative isolate mx-auto flex max-w-[210mm] flex-col overflow-hidden bg-white font-serif text-[11pt] leading-relaxed text-black shadow sm:min-h-[297mm] sm:text-[12pt] print:block print:min-h-0 print:max-w-none print:overflow-visible print:text-[12pt] print:shadow-none">
      {/* print:fixed = watermark dan kaki surat berulang di setiap halaman cetak */}
      <div className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center print:fixed">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/kop/watermark.svg" alt="" className="w-[60%] sm:w-[48%] print:w-[48%]" />
      </div>
      {draft && (
        <div className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center text-[48pt] font-bold text-slate-400/30 [transform:rotate(-30deg)] sm:text-[80pt] print:fixed print:text-[80pt]">
          DRAFT
        </div>
      )}
      {/* Kepala dan kaki tabel hanya menyisakan ruang kosong di tiap halaman cetak bila surat lebih dari satu halaman. */}
      <table className="w-full table-fixed">
        <thead className="hidden print:table-header-group"><tr><td className="h-[14mm] p-0" /></tr></thead>
        <tbody>
          <tr>
            <td className="p-0 align-top">
              <div className="print:-mt-[14mm]"><KepalaSurat /></div>
              <div className="px-4 pb-8 sm:px-[20mm] print:px-[20mm] print:pb-0">
                <table className="mt-4 sm:mt-2 print:mt-2">
                  <tbody>
                    <tr><td className="whitespace-nowrap pr-3 align-top">Nomor</td><td className="[overflow-wrap:anywhere]">: {s.nomorSurat ?? "........"}</td></tr>
                    <tr><td className="pr-3">Sifat</td><td>: {label(s.sifat)}</td></tr>
                    <tr><td className="pr-3">Lampiran</td><td>: {s.lampiran || "-"}</td></tr>
                    <tr><td className="pr-3 align-top">Perihal</td><td>: <b>{s.perihal}</b></td></tr>
                  </tbody>
                </table>
                <p className="mt-2 text-right">{tgl(s.tanggalSurat)}</p>
                <p className="mt-4">Yth. {s.tujuan}</p>
                <div className="mt-4 whitespace-pre-wrap break-words text-left sm:text-justify print:text-justify">{isiTemplate(s.isi, s)}</div>
                {s.penandatangan && (
                  <div className="ml-auto mt-10 w-full max-w-64 text-center [break-inside:avoid]">
                    <div className="h-20" />
                    <p className="whitespace-pre-wrap font-semibold">{s.penandatangan}</p>
                  </div>
                )}
              </div>
            </td>
          </tr>
        </tbody>
        <tfoot className="hidden sm:table-footer-group print:table-footer-group"><tr><td className="h-[32mm] p-0" /></tr></tfoot>
      </table>
      <div className="mt-auto sm:absolute sm:inset-x-0 sm:bottom-0 sm:-z-10 print:fixed print:inset-x-0 print:bottom-0 print:-z-10"><KakiSurat /></div>
    </div>
    </>
  );
}
