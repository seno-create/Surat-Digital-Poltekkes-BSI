import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { suratKeluarScope } from "@/lib/akses";
import { label, tgl } from "@/lib/format";
import { isiTemplate } from "@/lib/template";
import { PrintButton } from "@/components/client";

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
    <div className="relative mx-auto max-w-[210mm] overflow-hidden bg-white px-5 py-6 font-serif text-[11pt] leading-relaxed text-black shadow sm:min-h-[297mm] sm:px-[20mm] sm:py-[15mm] sm:text-[12pt] print:min-h-[297mm] print:overflow-visible print:px-[20mm] print:py-[15mm] print:text-[12pt] print:shadow-none">
      {draft && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[48pt] font-bold text-slate-200/70 [transform:rotate(-30deg)] sm:text-[80pt] print:text-[80pt]">
          DRAFT
        </div>
      )}
      <div className="border-b-4 border-double border-black pb-2 text-center">
        <p className="text-[12pt] font-bold uppercase sm:text-[14pt] print:text-[14pt]">{process.env.INSTANSI_NAMA || "Politeknik Kesehatan"}</p>
        <p className="text-[10pt]">{process.env.INSTANSI_ALAMAT || ""}</p>
      </div>
      <table className="mt-5">
        <tbody>
          <tr><td className="whitespace-nowrap pr-3 align-top">Nomor</td><td>: {s.nomorSurat ?? "........"}</td></tr>
          <tr><td className="pr-3">Sifat</td><td>: {label(s.sifat)}</td></tr>
          <tr><td className="pr-3">Lampiran</td><td>: {s.lampiran || "-"}</td></tr>
          <tr><td className="pr-3 align-top">Perihal</td><td>: <b>{s.perihal}</b></td></tr>
        </tbody>
      </table>
      <p className="mt-2 text-right">{tgl(s.tanggalSurat)}</p>
      <p className="mt-4">Yth. {s.tujuan}</p>
      <div className="relative mt-4 whitespace-pre-wrap break-words text-justify">{isiTemplate(s.isi, s)}</div>
      {s.penandatangan && (
        <div className="ml-auto mt-10 w-full max-w-64 text-center">
          <div className="h-20" />
          <p className="whitespace-pre-wrap font-semibold">{s.penandatangan}</p>
        </div>
      )}
    </div>
    </>
  );
}
