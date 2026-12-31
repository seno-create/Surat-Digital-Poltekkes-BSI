import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { inputDate, todayJakarta } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { bisaDiperbaiki } from "../../data";
import { PerbaikiForm } from "./form";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["ADMIN"]);
  const { id } = await params;
  const s = await prisma.suratKeluar.findUnique({ where: { id } });
  if (!s) notFound();
  const kembali = `${s.mintaNomor ? "/minta-nomor" : "/surat-keluar"}/${id}`;
  if (!bisaDiperbaiki(user, s)) redirect(kembali);
  const kini = todayJakarta().getUTCFullYear();
  const [jenis, unit, counters] = await Promise.all([
    prisma.jenisSurat.findMany({ where: { OR: [{ aktif: true }, { id: s.jenisSuratId ?? "" }] }, orderBy: { nama: "asc" } }),
    prisma.unit.findMany({ where: { OR: [{ aktif: true }, { id: s.unitId }] }, orderBy: { nama: "asc" } }),
    prisma.counter.findMany({ where: { key: { in: [kini - 1, kini, kini + 1].map((t) => `SK-${t}`) } } }),
  ]);
  return (
    <>
      <PageHeader title={s.nomorSurat ? "Perbaiki Nomor dan Data Surat" : "Perbaiki Data Surat"}>
        <Link href={kembali} className="btn-secondary">Kembali</Link>
      </PageHeader>
      <PerbaikiForm
        jenis={jenis.map((j) => ({ id: j.id, kode: j.kode, label: `${j.nama} (${j.kode})` }))}
        unit={unit.map((u) => ({ id: u.id, label: `${u.kode} – ${u.nama}` }))}
        penghitung={Object.fromEntries(counters.map((c) => [c.key.slice(3), c.value]))}
        data={{
          id: s.id, versi: s.updatedAt.toISOString(), mintaNomor: s.mintaNomor, nomorSurat: s.nomorSurat, noUrut: s.noUrut, tahun: s.tahun, tanggal: inputDate(s.tanggalSurat),
          jenisSuratId: s.jenisSuratId, unitId: s.unitId, tujuan: s.tujuan, perihal: s.perihal, isi: s.isi, sifat: s.sifat, lampiran: s.lampiran, penandatangan: s.penandatangan, adaFile: !!s.fileId,
        }}
      />
    </>
  );
}
