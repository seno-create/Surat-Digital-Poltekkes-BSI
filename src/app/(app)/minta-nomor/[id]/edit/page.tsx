import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { inputDate } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { PermintaanForm } from "../../form";
import { opsiNomor } from "../../data";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await prisma.suratKeluar.findUnique({ where: { id } });
  if (!s?.mintaNomor) notFound();
  if ((s.createdById !== user.id && user.role !== "ADMIN") || !["MENUNGGU_NOMOR", "REVISI"].includes(s.status)) redirect(`/minta-nomor/${id}`);
  const opsi = await opsiNomor();
  return (
    <>
      <PageHeader title="Perbaiki Permintaan Nomor" />
      {s.status === "REVISI" && s.catatanVerifikasi && (
        <div className="mb-4 max-w-2xl rounded-md border border-orange-200 bg-orange-50 px-3 py-2 text-sm break-words text-orange-800">Catatan TU: {s.catatanVerifikasi}</div>
      )}
      <PermintaanForm jenis={opsi.jenis} unit={opsi.unit} tanggal={inputDate(s.tanggalSurat)} data={{ id: s.id, tujuan: s.tujuan, perihal: s.perihal, jenisSuratId: s.jenisSuratId, unitId: s.unitId }} />
    </>
  );
}
