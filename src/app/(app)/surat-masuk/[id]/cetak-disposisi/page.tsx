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
    <div className="mx-auto max-w-[210mm] bg-white p-4 [overflow-wrap:anywhere] text-[15px] leading-relaxed text-black shadow sm:p-8 sm:text-[16px] print:p-0 print:text-[16px] print:shadow-none">
      <Kop />
      <h1 className="my-4 text-center text-xl font-bold underline">LEMBAR DISPOSISI</h1>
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
      <table className="mt-3 w-full border-collapse border border-black [&_td]:border [&_td]:border-black [&_td]:p-1.5">
        <tbody>
          <tr>
            <td>
              <p className="font-semibold">Diteruskan kepada {NAMA_YAYASAN}</p>
              {s.yayasanDari && <p className="text-[14px] sm:text-[15px] print:text-[15px]">dari {s.yayasanDari}{s.yayasanAt && ` · ${tgl(s.yayasanAt)}`}</p>}
              <div className="mt-1 flex flex-wrap gap-x-6 gap-y-0.5">
                {UNTUK_YAYASAN.map((u, i) => (
                  <span key={u}>{untukYayasan.has(u) ? "☑" : "☐"} {i + 1}. {u}</span>
                ))}
              </div>
              <p className="mt-1"><b>Catatan:</b> {s.yayasanCatatan || (s.yayasanUntuk ? "-" : "")}</p>
            </td>
          </tr>
        </tbody>
      </table>
      <div className="mt-3 min-h-24 border border-black p-1.5">
        <p className="font-semibold">Catatan / Tanggapan:</p>
        {s.disposisi.filter((d) => d.tanggapan).map((d) => (
          <p key={d.id}>- {d.kepada.nama}: {d.tanggapan}</p>
        ))}
      </div>
    </div>
    </>
  );
}
