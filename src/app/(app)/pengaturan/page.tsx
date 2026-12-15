import { requireUser } from "@/lib/auth";
import { driveConfigured, testDrive } from "@/lib/drive";
import { randomBytes } from "crypto";
import { PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/client";
import { enkripsiAktif } from "@/lib/enkripsi";
import { enkripsiDataLama, statusEnkripsi } from "./enkripsi";

export default async function Page({ searchParams }: { searchParams: Promise<{ tes?: string }> }) {
  await requireUser(["ADMIN"]);
  const { tes } = await searchParams;
  let hasil: { ok: boolean; pesan: string } | null = null;
  if (tes) {
    try {
      const d = await testDrive();
      hasil = { ok: true, pesan: `Berhasil terhubung ke folder/Shared Drive "${d.name}"${d.driveId ? " (Shared Drive)" : ""}.` };
    } catch (e) {
      hasil = { ok: false, pesan: e instanceof Error ? e.message : String(e) };
    }
  }
  const env = [
    ["DATABASE_URL", !!process.env.DATABASE_URL],
    ["NEXTAUTH_SECRET", !!process.env.NEXTAUTH_SECRET],
    ["NEXTAUTH_URL", !!process.env.NEXTAUTH_URL],
    ["GOOGLE_SERVICE_ACCOUNT_EMAIL", !!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL],
    ["GOOGLE_PRIVATE_KEY", !!process.env.GOOGLE_PRIVATE_KEY],
    ["GOOGLE_DRIVE_ROOT_ID", !!process.env.GOOGLE_DRIVE_ROOT_ID],
    ["INSTANSI_NAMA", !!process.env.INSTANSI_NAMA],
    ["DATA_ENCRYPTION_KEY", !!process.env.DATA_ENCRYPTION_KEY],
  ] as const;
  let aktif = false;
  let kunciError = "";
  try {
    aktif = enkripsiAktif();
  } catch (e) {
    kunciError = e instanceof Error ? e.message : String(e);
  }
  const status = await statusEnkripsi();
  const sisaBiasa = status.reduce((n, s) => n + s.biasa, 0);
  const sudahAdaEnc = status.some((s) => s.terenkripsi > 0);
  const NAMA_KOLOM: Record<string, string> = {
    "user.noHp": "Nomor WhatsApp pegawai",
    "suratMasuk.ringkasan": "Ringkasan surat masuk",
    "suratMasuk.yayasanCatatan": "Catatan disposisi ke Yayasan",
    "disposisi.catatan": "Catatan disposisi",
    "disposisi.tanggapan": "Tanggapan disposisi",
    "suratKeluar.isi": "Isi surat keluar",
    "suratKeluar.catatanVerifikasi": "Catatan verifikasi",
  };
  return (
    <>
      <PageHeader title="Pengaturan Sistem" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 font-semibold">Variabel Lingkungan</h2>
          <ul className="space-y-1 text-sm">
            {env.map(([k, ok]) => (
              <li key={k} className="flex justify-between gap-3"><span className="min-w-0 break-all font-mono text-xs sm:text-sm">{k}</span><span className={ok ? "text-emerald-600" : "text-red-600"}>{ok ? "terisi" : "kosong"}</span></li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">Format nomor surat keluar: <span className="break-all font-mono">{process.env.FORMAT_NOMOR_SURAT || "{urut}/{klasifikasi}/{unit}/{bulan_romawi}/{tahun}"}</span></p>
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Google Drive</h2>
          <p className="mb-3 text-sm text-slate-600">
            File scan disimpan di Shared Drive dengan struktur folder otomatis: <span className="font-mono">Surat Masuk/2026/11 - November</span>.
          </p>
          {!driveConfigured() && <p className="mb-3 text-sm text-red-600">Google Drive belum dikonfigurasi.</p>}
          <a href="?tes=1" className="btn-secondary">Tes Koneksi Google Drive</a>
          {hasil && <p className={`mt-3 text-sm ${hasil.ok ? "text-emerald-700" : "text-red-600"}`}>{hasil.pesan}</p>}
        </div>
        <div className="card lg:col-span-2">
          <h2 className="mb-1 font-semibold">Enkripsi Data</h2>
          <p className="mb-3 text-sm text-slate-600">
            Data sensitif dienkripsi AES-256 di tingkat aplikasi sebelum disimpan ke database. Tanpa kunci, isi kolom di database tidak terbaca.
          </p>
          {kunciError && <p className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{kunciError}</p>}
          <p className={`mb-3 text-sm font-medium ${aktif ? "text-emerald-700" : "text-amber-700"}`}>
            {aktif ? "✓ Enkripsi aktif. Data baru otomatis terenkripsi." : "Enkripsi belum aktif: kunci DATA_ENCRYPTION_KEY belum dipasang."}
          </p>
          <div className="mb-4 overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Data</th><th className="text-right">Terenkripsi</th><th className="text-right">Belum</th></tr></thead>
              <tbody>
                {status.map((s) => (
                  <tr key={s.model + s.kolom}>
                    <td>{NAMA_KOLOM[`${s.model}.${s.kolom}`]}</td>
                    <td className="text-right tabular-nums text-emerald-700">{s.terenkripsi}</td>
                    <td className={`text-right tabular-nums ${s.biasa ? "text-amber-700" : "text-slate-400"}`}>{s.biasa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!aktif && sudahAdaEnc && (
            <p className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              Sebagian data sudah terenkripsi dengan kunci sebelumnya. Pasang kembali kunci lama di Vercel (DATA_ENCRYPTION_KEY) lalu Redeploy. Jangan membuat kunci baru, karena data lama tidak akan bisa dibuka.
            </p>
          )}
          {!aktif && !kunciError && !sudahAdaEnc && (
            <div className="mb-4 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
              <p className="mb-1 font-medium">Cara mengaktifkan:</p>
              <ol className="list-decimal space-y-1 pl-5 text-slate-700">
                <li>Salin kunci acak di bawah ini (dibuat baru setiap halaman dibuka, tidak disimpan di mana pun).</li>
                <li><b>Simpan kunci di tempat aman</b> (mis. pengelola password atau dokumen rahasia). Jika kunci hilang, data terenkripsi tidak bisa dibuka lagi.</li>
                <li>Di Vercel: Project → Settings → Environment Variables → tambah <span className="font-mono">DATA_ENCRYPTION_KEY</span> dengan nilai kunci tersebut, centang <i>Sensitive</i>, lalu Redeploy.</li>
                <li>Kembali ke halaman ini dan klik <b>Enkripsi data lama</b>.</li>
              </ol>
              <p className="mt-2 break-all rounded border border-slate-300 bg-white p-2 font-mono text-xs select-all">{randomBytes(32).toString("base64")}</p>
            </div>
          )}
          {aktif && (
            <ActionForm action={enkripsiDataLama} className="space-y-3">
              {sisaBiasa === 0 ? (
                <p className="text-sm text-emerald-700">✓ Semua data sudah terenkripsi.</p>
              ) : (
                <>
                  <p className="text-sm text-slate-600">
                    Ada {sisaBiasa} data lama yang belum terenkripsi. Sebelum melanjutkan, Anda bisa{" "}
                    <a href="/api/cadangan" className="font-medium text-brand-700 underline">mengunduh cadangan</a> (simpan di tempat aman lalu hapus setelah selesai).
                  </p>
                  <label className="flex items-start gap-3 text-sm">
                    <input type="checkbox" name="yakin" className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600 sm:h-4 sm:w-4" />
                    Saya sudah menyimpan kunci DATA_ENCRYPTION_KEY di tempat aman.
                  </label>
                  <SubmitButton className="btn-primary w-full sm:w-auto" confirm="Enkripsi semua data lama sekarang?">Enkripsi data lama</SubmitButton>
                </>
              )}
            </ActionForm>
          )}
          
        </div>
      </div>
    </>
  );
}
