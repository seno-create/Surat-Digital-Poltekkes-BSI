import { requireUser } from "@/lib/auth";
import { inputDate, todayJakarta } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { PermintaanForm } from "../form";
import { opsiNomor } from "../data";

export default async function Page() {
  const user = await requireUser();
  const opsi = await opsiNomor();
  return (
    <>
      <PageHeader title="Minta Nomor Surat" />
      <p className="mb-4 max-w-2xl text-sm text-slate-600">Untuk surat yang sudah Anda buat sendiri. Isi suratnya tidak perlu diketik ulang. Nomor terbit setelah diperiksa Admin/TU.</p>
      <PermintaanForm jenis={opsi.jenis} unit={opsi.unit} tanggal={inputDate(todayJakarta())} defaultUnitId={user.unitId} />
    </>
  );
}
