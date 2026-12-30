import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { suratKeluarScope } from "@/lib/akses";
import { tgl, todayJakarta } from "@/lib/format";
import { Badge, Empty, PageHeader, Pagination } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/client";
import { aturNomorTerakhir } from "./actions";
import { lewatBatas } from "./data";

const PER_PAGE = 20;
type SP = { q?: string; tampil?: string; page?: string };

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const today = todayJakarta();
  const tahun = today.getUTCFullYear();

  const dasar: Prisma.SuratKeluarWhereInput = { AND: [suratKeluarScope(user), { mintaNomor: true }] };
  const TAB: { id: string; label: string; where: Prisma.SuratKeluarWhereInput; merah?: boolean }[] = [
    { id: "", label: "Semua", where: {} },
    { id: "menunggu", label: "Menunggu nomor", where: { status: { in: ["MENUNGGU_NOMOR", "REVISI"] } } },
    { id: "belum-arsip", label: "Belum diarsip", where: { status: "NOMOR_TERBIT" } },
    { id: "terlambat", label: "Lewat batas", where: { status: "NOMOR_TERBIT", batasArsip: { lt: today } }, merah: true },
    { id: "selesai", label: "Selesai", where: { status: "SELESAI" } },
    { id: "batal", label: "Batal", where: { status: "BATAL" } },
  ];
  const tab = TAB.find((t) => t.id === (sp.tampil ?? "")) ?? TAB[0];
  const where: Prisma.SuratKeluarWhereInput = {
    AND: [
      dasar,
      tab.where,
      sp.q
        ? { OR: [{ perihal: { contains: sp.q, mode: "insensitive" } }, { tujuan: { contains: sp.q, mode: "insensitive" } }, { nomorSurat: { contains: sp.q, mode: "insensitive" } }] }
        : {},
    ],
  };
  const [rows, total, jumlah, counters] = await Promise.all([
    prisma.suratKeluar.findMany({ where, include: { unit: true, createdBy: true }, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    prisma.suratKeluar.count({ where }),
    Promise.all(TAB.map((t) => prisma.suratKeluar.count({ where: { AND: [dasar, t.where] } }))),
    user.role === "ADMIN" ? prisma.counter.findMany({ where: { key: { in: [`SK-${tahun}`, `SK-${tahun + 1}`] } } }) : Promise.resolve([]),
  ]);
  const nilai = (t: number) => counters.find((c) => c.key === `SK-${t}`)?.value ?? 0;

  return (
    <>
      <PageHeader title="Minta Nomor Surat">
        <Link href="/minta-nomor/baru" className="btn-primary">+ Minta nomor</Link>
      </PageHeader>

      <div className="-mx-3 mb-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {TAB.map((t, i) => (
          <Link
            key={t.id}
            href={`/minta-nomor${t.id ? `?tampil=${t.id}` : ""}`}
            aria-current={t.id === tab.id ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm sm:min-h-9 ${t.id === tab.id ? "border-brand-600 bg-brand-600 font-medium text-white" : "border-white/80 bg-white/70 text-slate-700"}`}
          >
            {t.label}
            <span className={`tabular-nums ${t.id === tab.id ? "" : t.merah && jumlah[i] ? "font-semibold text-red-600" : "text-slate-500"}`}>{jumlah[i]}</span>
          </Link>
        ))}
      </div>

      <form className="mb-4 flex gap-2">
        {tab.id && <input type="hidden" name="tampil" value={tab.id} />}
        <input name="q" defaultValue={sp.q} placeholder="Cari nomor, perihal, tujuan" aria-label="Cari" className="input min-w-0 sm:max-w-sm" />
        <button className="btn-secondary shrink-0">Cari</button>
      </form>

      <div className="card overflow-x-auto p-0">
        {rows.length === 0 ? <Empty text={tab.id || sp.q ? "Tidak ada yang cocok." : "Belum ada permintaan nomor."} /> : (
          <table className="tbl tbl-cards">
            <thead><tr><th>Nomor</th><th>Tanggal surat</th><th>Perihal</th><th>Unit</th><th>Peminta</th><th>Status</th><th>Batas arsip</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const telat = lewatBatas(r);
                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td data-label="Nomor" className="font-mono text-xs"><span className={r.status === "BATAL" ? "line-through" : ""}>{r.nomorSurat ?? "-"}</span></td>
                    <td data-label="Tanggal surat" className="whitespace-nowrap">{tgl(r.tanggalSurat)}</td>
                    <td className="td-title">
                      <Link href={`/minta-nomor/${r.id}`} className="font-medium text-brand-700 hover:underline">{r.perihal}</Link>
                      <div className="text-xs text-slate-500">Kepada: {r.tujuan}</div>
                    </td>
                    <td data-label="Unit">{r.unit.kode}</td>
                    <td data-label="Peminta">{r.createdBy.nama}</td>
                    <td data-label="Status"><Badge value={r.status} /></td>
                    <td data-label="Batas arsip" className="whitespace-nowrap">
                      {r.status === "NOMOR_TERBIT" ? <span className={telat ? "font-medium text-red-600" : ""}>{tgl(r.batasArsip)}{telat && " (lewat)"}</span> : "-"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Pagination page={page} total={total} perPage={PER_PAGE} params={sp} />

      {user.role === "ADMIN" && (
        <details className="card mt-4">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-medium text-slate-700 sm:min-h-0">
            Atur nomor terakhir (nomor berikutnya {tahun}: {String(nilai(tahun) + 1).padStart(3, "0")})
            <span aria-hidden>▾</span>
          </summary>
          <p className="mt-3 max-w-2xl text-sm text-slate-600">Bila sebagian nomor sudah dipakai di buku agenda, isi nomor urut terakhirnya di sini. Aplikasi melanjutkan dari angka itu. Urutan ini juga dipakai surat keluar yang dibuat di aplikasi.</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {[tahun, tahun + 1].map((t) => (
              <ActionForm key={`${t}-${nilai(t)}`} action={aturNomorTerakhir}>
                <input type="hidden" name="tahun" value={t} />
                <label className="lbl" htmlFor={`n${t}`}>Nomor terakhir tahun {t}</label>
                <div className="flex gap-2">
                  <input id={`n${t}`} name="nilai" inputMode="numeric" pattern="[0-9]{1,5}" className="input min-w-0" defaultValue={nilai(t)} required />
                  <SubmitButton className="btn-secondary shrink-0" confirm={`Ubah nomor terakhir tahun ${t}?`}>Simpan</SubmitButton>
                </div>
              </ActionForm>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
