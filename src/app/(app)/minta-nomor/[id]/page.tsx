import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { suratKeluarScope } from "@/lib/akses";
import { inputDate, tgl, tglJam } from "@/lib/format";
import { baseUrl } from "@/lib/url";
import { ADMIN_TU_NAMA, ADMIN_TU_WA, normalisasiNomor, pesanMintaNomor, pesanNomorTerbit, waLink } from "@/lib/wa";
import { Badge, Field, PageHeader, WaButton } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/client";
import { FileScanInput } from "@/components/file-scan";
import { arsipkan, periksaPermintaan } from "../actions";
import { BatalkanNomor } from "../batalkan";
import { bisaArsipkan, lewatBatas, opsiNomor } from "../data";
import { PilihNomor } from "../form";
import { KabariAdmin } from "../kabari";
import { bisaDiperbaiki } from "../../surat-keluar/data";
import { SudahDiperbaiki } from "../../surat-keluar/[id]/perbaiki/sudah";
import { SalinNomor } from "../salin";

const LANGKAH = ["Diminta", "Nomor terbit", "Diarsipkan"];

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kabari?: string; diperbaiki?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const { kabari, diperbaiki } = await searchParams;
  const s = await prisma.suratKeluar.findFirst({
    where: { AND: [{ id }, suratKeluarScope(user)] },
    include: { jenisSurat: true, klasifikasi: true, unit: true, createdBy: true, logs: { include: { user: true }, orderBy: { createdAt: "asc" } } },
  });
  if (!s) notFound();
  if (!s.mintaNomor) redirect(`/surat-keluar/${id}`);

  const admin = user.role === "ADMIN";
  const pemilik = s.createdById === user.id;
  const belumTerbit = s.status === "MENUNGGU_NOMOR" || s.status === "REVISI";
  const bisaPeriksa = admin && s.status === "MENUNGGU_NOMOR";
  const bisaArsip = (s.status === "NOMOR_TERBIT" || s.status === "SELESAI") && bisaArsipkan(user, s);
  const bisaBatal = belumTerbit ? admin || pemilik : admin && s.status !== "BATAL";
  const telat = lewatBatas(s);
  const opsi = bisaPeriksa ? await opsiNomor() : null;
  const url = `${await baseUrl()}/minta-nomor/${s.id}`;
  const ringkas = { tujuan: s.tujuan, perihal: s.perihal, unit: s.unit.nama, tanggal: s.tanggalSurat };
  const waAdmin = waLink(ADMIN_TU_WA, pesanMintaNomor({ dari: user.name, surat: { ...ringkas, jenis: s.jenisSurat?.nama ?? "-" }, url }));
  const tahap = belumTerbit ? 1 : s.status === "NOMOR_TERBIT" ? 2 : 3;

  return (
    <>
      {kabari && !admin && s.status === "MENUNGGU_NOMOR" && <KabariAdmin nama={ADMIN_TU_NAMA.split(",")[0]} href={waAdmin} />}
      <PageHeader title="Permintaan Nomor Surat">
        {(s.status === "MENUNGGU_NOMOR" ? pemilik || admin : s.status === "REVISI" && admin && !pemilik) && <Link href={`/minta-nomor/${s.id}/edit`} className="btn-secondary">{s.status === "REVISI" ? "Perbaiki" : "Ubah"}</Link>}
        {bisaDiperbaiki(user, s) && <Link href={`/surat-keluar/${s.id}/perbaiki`} className="btn-secondary">Perbaiki nomor atau data</Link>}
      </PageHeader>

      {diperbaiki && <SudahDiperbaiki user={user} s={s} url={url} />}

      {s.status !== "BATAL" && (
        <ol className="mb-4 grid grid-cols-3 gap-2 text-xs sm:text-sm">
          {LANGKAH.map((l, i) => (
            <li key={l} className={`border-t-4 pt-1.5 ${i < tahap ? "border-brand-600 font-medium text-brand-700" : "border-slate-300 text-slate-500"}`}>{l}</li>
          ))}
        </ol>
      )}

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-3 lg:items-start">
        <div className="space-y-4 sm:space-y-5 lg:col-span-2">
          {s.nomorSurat && (
            <section className="card">
              <p className="text-sm text-slate-600">{s.status === "BATAL" ? "Nomor dibatalkan" : "Nomor surat"}</p>
              <p className={`mt-1 font-mono text-xl font-bold break-all select-all sm:text-2xl ${s.status === "BATAL" ? "text-slate-500 line-through" : "text-slate-900"}`}>{s.nomorSurat}</p>
              {s.status !== "BATAL" && (
                <div className="actions mt-3">
                  <SalinNomor nomor={s.nomorSurat} />
                  {admin && !pemilik && !diperbaiki && s.status === "NOMOR_TERBIT" && (
                    <WaButton adaNomor={!!normalisasiNomor(s.createdBy.noHp)} href={waLink(s.createdBy.noHp, pesanNomorTerbit({ kepada: s.createdBy.nama, dari: user.name, nomor: s.nomorSurat, batas: s.batasArsip, surat: ringkas, url }))}>
                      Kabari peminta
                    </WaButton>
                  )}
                </div>
              )}
              {s.status === "NOMOR_TERBIT" && (
                <p className={`mt-3 text-sm ${telat ? "font-medium text-red-700" : "text-slate-600"}`}>
                  {telat
                    ? `Scan surat belum diunggah. Batasnya ${tgl(s.batasArsip)} sudah lewat.`
                    : `Tulis nomor ini di surat, cetak, tanda tangani, dan stempel. Unggah scannya paling lambat ${tgl(s.batasArsip)}.`}
                </p>
              )}
            </section>
          )}

          {s.status === "REVISI" && (
            <section className="card !border-orange-300">
              <h2 className="font-semibold text-orange-800">Perlu diperbaiki</h2>
              <p className="mt-1 text-sm break-words text-slate-700">{s.catatanVerifikasi}</p>
              {pemilik && <Link href={`/minta-nomor/${s.id}/edit`} className="btn-primary mt-3 w-full sm:w-auto">Perbaiki permintaan</Link>}
            </section>
          )}

          {s.status === "MENUNGGU_NOMOR" && !admin && (
            <section className="card !border-emerald-300 !bg-emerald-50/80">
              <h2 className="font-semibold text-slate-800">Menunggu diperiksa Admin/TU</h2>
              <p className="mt-1 text-sm text-slate-600">Belum mengabari Admin/TU? Kirim lewat WhatsApp supaya cepat diperiksa. Nomor akan tampil di halaman ini setelah terbit.</p>
              <div className="actions mt-3">
                <WaButton href={waAdmin}>Kabari lewat WhatsApp</WaButton>
              </div>
            </section>
          )}

          <section className="card">
            <dl className="grid grid-cols-2 gap-x-3 gap-y-4">
              <Field label="Status"><Badge value={s.status} /></Field>
              <Field label="Tanggal surat">{tgl(s.tanggalSurat)}</Field>
              <div className="col-span-2"><Field label="Tujuan">{s.tujuan}</Field></div>
              <div className="col-span-2"><Field label="Perihal">{s.perihal}</Field></div>
              <Field label="Jenis surat">{s.jenisSurat ? `${s.jenisSurat.nama} (${s.jenisSurat.kode})` : "-"}</Field>
              <Field label="Unit">{s.unit.nama}</Field>
              <Field label="Peminta">{s.createdBy.nama}</Field>
              {s.klasifikasi && <Field label="Klasifikasi arsip">{s.klasifikasi.kode} – {s.klasifikasi.nama}</Field>}
              {s.status !== "REVISI" && s.catatanVerifikasi && (
                <div className="col-span-2"><Field label={s.status === "BATAL" ? "Alasan batal" : "Catatan TU"}>{s.catatanVerifikasi}</Field></div>
              )}
            </dl>
          </section>
        </div>

        <div className="space-y-4 sm:space-y-5">
          {bisaPeriksa && opsi && (
            <section className="card !border-amber-300">
              <h2 className="mb-3 font-semibold">Periksa dan beri nomor</h2>
              <ActionForm action={periksaPermintaan} className="space-y-3">
                <input type="hidden" name="id" value={s.id} />
                <PilihNomor jenis={opsi.jenis} unit={opsi.unit} tanggal={inputDate(s.tanggalSurat)} jenisSuratId={s.jenisSuratId} unitId={s.unitId} />
                <div>
                  <label className="lbl" htmlFor="klasifikasiId">Klasifikasi arsip (opsional)</label>
                  <select id="klasifikasiId" name="klasifikasiId" className="input" defaultValue={s.klasifikasiId ?? ""}>
                    <option value="">Tanpa klasifikasi</option>
                    {opsi.klasifikasi.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="lbl" htmlFor="catatan">Catatan</label>
                  <textarea id="catatan" name="catatan" rows={2} className="input" placeholder="Wajib diisi bila dikembalikan" />
                </div>
                <div className="actions">
                  <SubmitButton name="keputusan" value="terbitkan" confirm="Terbitkan nomor surat?">Terbitkan nomor</SubmitButton>
                  <SubmitButton name="keputusan" value="kembalikan" className="btn-secondary">Kembalikan</SubmitButton>
                </div>
              </ActionForm>
            </section>
          )}

          {s.fileId && (
            <section className="card">
              <h2 className="mb-2 font-semibold">Arsip surat</h2>
              <p className="mb-3 text-sm break-words text-slate-600">{s.fileName}</p>
              <a className="btn-primary w-full" href={`/api/files/${s.fileId}`} target="_blank">Lihat scan</a>
            </section>
          )}

          {bisaArsip && (
            <section className={`card ${telat ? "!border-red-300" : ""}`}>
              <h2 className="mb-3 font-semibold">{s.fileId ? "Ganti scan" : "Unggah surat bertanda tangan"}</h2>
              <ActionForm key={s.fileId ?? "kosong"} action={arsipkan} className="space-y-3">
                <input type="hidden" name="id" value={s.id} />
                <FileScanInput label="Foto atau PDF, maks 4 MB" />
                <SubmitButton className={s.fileId ? "btn-secondary w-full" : "btn-primary w-full"}>{s.fileId ? "Ganti scan" : "Simpan ke arsip"}</SubmitButton>
              </ActionForm>
            </section>
          )}

          <section className="card">
            <h2 className="mb-3 font-semibold">Riwayat</h2>
            <ol className="space-y-3 border-l-2 border-brand-100 pl-4 text-sm">
              {s.logs.map((l) => (
                <li key={l.id}>
                  <Badge value={l.status} />
                  <p className="mt-1 break-words">{l.catatan}</p>
                  <p className="text-xs text-slate-500">{l.user.nama} · {tglJam(l.createdAt)}</p>
                </li>
              ))}
            </ol>
          </section>

          {bisaBatal && <BatalkanNomor id={s.id} sudahTerbit={!belumTerbit} />}
        </div>
      </div>
    </>
  );
}
