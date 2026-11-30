import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { FormImpor } from "./form";

export default async function Page() {
  await requireUser(["ADMIN"]);
  return (
    <>
      <PageHeader title="Impor Data Pegawai">
        <Link href="/master/pengguna" className="btn-secondary">‹ Kembali ke Pengguna</Link>
      </PageHeader>
      <div className="card mb-4 text-sm text-slate-600">
        <p className="mb-2">
          Unggah file Excel (.xlsx) atau CSV berisi <b>Nama</b> dan <b>No. WhatsApp</b> (boleh juga NIY/NIP, Jabatan, dan Status).
          Dari Google Sheets: <b>File → Download → Microsoft Excel (.xlsx)</b>.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Pegawai dicocokkan dengan pengguna yang sudah ada berdasarkan NIY/NIP, lalu nama (tanpa gelar).</li>
          <li>Hanya nama, NIY, nomor WA, dan jabatan yang dibaca. Kolom lain seperti gaji dan rekening diabaikan dan tidak disimpan.</li>
          <li>Anda bisa melihat pratinjau dulu sebelum data disimpan.</li>
        </ul>
      </div>
      <FormImpor />
    </>
  );
}
