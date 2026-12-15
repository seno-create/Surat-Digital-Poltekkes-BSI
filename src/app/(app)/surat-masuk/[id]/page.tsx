import Link from "next/link";
import { notFound } from "next/navigation";
import type { Disposisi, SuratMasuk, User } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canViewSuratMasuk, kandidatTujuanDisposisi } from "@/lib/akses";
import { tgl, tglJam } from "@/lib/format";
import { Badge, Field, PageHeader, WaButton } from "@/components/ui";
import { normalisasiNomor, pesanDisposisi, pesanSelesai, pesanSuratBaru, pesanYayasan, waLink } from "@/lib/wa";
import { daftarUntukYayasan, NAMA_YAYASAN } from "@/lib/yayasan";
import { baseUrl } from "@/lib/url";
import { linkMasuk } from "@/lib/tautan";
import { SubmitButton } from "@/components/client";
import { DisposisiForm } from "../../disposisi/form";
import { TanggapanForm } from "../../disposisi/tanggapan-form";
import { hapusSuratMasuk, ubahStatusSuratMasuk } from "../actions";
import { tarikDisposisi } from "../../disposisi/actions";

type Node = Disposisi & { dari: User; kepada: User; children: Node[] };

function buildTree(list: (Disposisi & { dari: User; kepada: User })[]): Node[] {
  const map = new Map<string, Node>();
  list.forEach((d) => map.set(d.id, { ...d, children: [] }));
  const roots: Node[] = [];
  map.forEach((n) => {
    if (n.parentId && map.has(n.parentId)) map.get(n.parentId)!.children.push(n);
    else roots.push(n);
  });
  return roots;
}

type Ctx = { userId: string; admin: boolean; surat: SuratMasuk; url: string; userName: string; base: string };

function Tree({ nodes, ctx }: { nodes: Node[]; ctx: Ctx }) {
  return (
    <ul className="space-y-3 border-l-2 border-brand-100 pl-2.5 sm:pl-4">
      {nodes.map((n) => {
        const telat = n.batasWaktu && n.status !== "SELESAI" && n.batasWaktu < new Date();
        return (
          <li key={n.id}>
            <div className="break-words rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <b>{n.dari.nama}</b> → <b>{n.kepada.nama}</b>
                </span>
                <span className="flex items-center gap-2">
                  {telat && <span className="badge bg-red-600 text-white">Lewat batas waktu</span>}
                  <Badge value={n.status} />
                </span>
              </div>
              <p className="mt-1">{n.instruksi}</p>
              {n.catatan && (
                <p className="mt-1.5 whitespace-pre-wrap rounded border-l-4 border-amber-400 bg-amber-50 px-2 py-1 text-slate-700">
                  <span className="text-xs font-semibold text-amber-800">Catatan {n.dari.nama}: </span>
                  {n.catatan}
                </p>
              )}
              <p className="mt-1 text-xs text-slate-500">
                Dikirim {tglJam(n.createdAt)}
                {n.batasWaktu && ` · Batas waktu ${tgl(n.batasWaktu)}`}
                {n.dibacaAt && ` · Dibaca ${tglJam(n.dibacaAt)}`}
                {n.selesaiAt && ` · Selesai ${tglJam(n.selesaiAt)}`}
              </p>
              {n.tanggapan && (
                <p className="mt-2 rounded bg-white p-2 text-slate-700">
                  <span className="text-xs font-semibold text-slate-500">Tanggapan: </span>
                  {n.tanggapan}
                </p>
              )}
              {(n.dariId === ctx.userId || (ctx.admin && n.status !== "SELESAI")) && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <WaButton
                    small
                    adaNomor={!!normalisasiNomor(n.kepada.noHp)}
                    href={waLink(n.kepada.noHp, pesanDisposisi({ kepada: n.kepada.nama, dari: n.dari.nama, surat: ctx.surat, d: n, url: ctx.url, username: n.kepada.username, linkMasuk: linkMasuk(ctx.base, n.kepada, `/surat-masuk/${ctx.surat.id}`, `d:${n.id}`) }))}
                  >
                    {n.status === "SELESAI" ? "WA" : "Kirim WA"} ke {n.kepada.nama}
                    {!normalisasiNomor(n.kepada.noHp) && <span className="font-normal opacity-90">(pilih kontak)</span>}
                  </WaButton>
                  {n.children.length === 0 && (n.status === "BELUM_DIBACA" || n.status === "DIBACA") && (
                    <form action={tarikDisposisi}>
                      <input type="hidden" name="id" value={n.id} />
                      <SubmitButton className="btn-secondary btn-sm" confirm={`Tarik disposisi untuk ${n.kepada.nama}? Disposisi ini akan dihapus dari riwayat. Anda bisa membuat disposisi baru sebagai revisi.`}>
                        Tarik
                      </SubmitButton>
                    </form>
                  )}
                </div>
              )}
              {n.kepadaId === ctx.userId && n.status === "SELESAI" && (
                <div className="mt-2">
                  <WaButton
                    small
                    adaNomor={!!normalisasiNomor(n.dari.noHp)}
                    href={waLink(n.dari.noHp, pesanSelesai({ kepada: n.dari.nama, dari: ctx.userName, surat: ctx.surat, d: n, url: ctx.url }))}
                  >
                    Laporkan selesai ke {n.dari.nama}
                  </WaButton>
                </div>
              )}
            </div>
            {n.children.length > 0 && (
              <div className="mt-3">
                <Tree nodes={n.children} ctx={ctx} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string; baru?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { msg, baru } = await searchParams;
  if (!(await canViewSuratMasuk(user, id))) notFound();

  // Tandai disposisi untuk user ini sebagai dibaca
  await prisma.disposisi.updateMany({
    where: { suratMasukId: id, kepadaId: user.id, status: "BELUM_DIBACA" },
    data: { status: "DIBACA", dibacaAt: new Date() },
  });

  const s = await prisma.suratMasuk.findUnique({
    where: { id },
    include: {
      klasifikasi: true,
      createdBy: true,
      disposisi: { include: { dari: true, kepada: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!s) notFound();

  const untukSaya = s.disposisi.filter((d) => d.kepadaId === user.id);
  const kandidat = await kandidatTujuanDisposisi(user);
  const base = await baseUrl();
  const url = `${base}/surat-masuk/${id}`;
  const pimpinan =
    user.role === "ADMIN"
      ? await prisma.user.findMany({ where: { role: "PIMPINAN", aktif: true }, include: { jabatan: true }, orderBy: { nama: "asc" } })
      : [];
  const sudahKirim = s.disposisi.some((d) => d.dariId === user.id);
  const bolehDisposisi =
    kandidat.length > 0 && (user.role === "ADMIN" || user.role === "PIMPINAN" || untukSaya.length > 0);

  return (
    <>
      <PageHeader title={`Surat Masuk ${s.nomorAgenda}`}>
        <Link href={`/surat-masuk/${s.id}/cetak-disposisi`} className="btn-secondary" target="_blank">
          Cetak Lembar Disposisi
        </Link>
        {user.role === "ADMIN" && (
          <>
            <Link href={`/surat-masuk/${s.id}/edit`} className="btn-secondary">Edit</Link>
            <form action={hapusSuratMasuk}>
              <input type="hidden" name="id" value={s.id} />
              <SubmitButton className="btn-danger" confirm="Hapus surat ini beserta seluruh disposisinya?">Hapus</SubmitButton>
            </form>
          </>
        )}
      </PageHeader>

      {msg && <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>}

      {user.role === "ADMIN" && pimpinan.length > 0 && (s.status === "BARU" || baru) && (
        <div className={`card mb-5 ${baru ? "border-[#25D366] bg-emerald-50/50 ring-2 ring-[#25D366]/30" : ""}`}>
          <h2 className="font-semibold">Beritahu Pimpinan lewat WhatsApp</h2>
          <p className="mb-3 text-sm text-slate-600">
            Kirim pemberitahuan bahwa surat ini siap didisposisi. Pesan berisi data surat dan tautan langsung ke form disposisi.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {pimpinan.map((p) => (
              <WaButton
                key={p.id}
                adaNomor={!!normalisasiNomor(p.noHp)}
                href={waLink(p.noHp, pesanSuratBaru({ kepada: p.jabatan?.nama ? `${p.jabatan.nama} (${p.nama})` : p.nama, dari: user.name, surat: s, url: `${url}#disposisi`, username: p.username, linkMasuk: linkMasuk(base, p, `/surat-masuk/${s.id}#disposisi`, `sm:${s.id}`) }))}
              >
                Kirim WA ke {p.nama}{p.jabatan ? ` (${p.jabatan.nama})` : ""}
                {!normalisasiNomor(p.noHp) && <span className="font-normal opacity-90">(pilih kontak)</span>}
              </WaButton>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <dl className="grid grid-cols-2 gap-x-3 gap-y-4">
            <Field label="Nomor Agenda"><span className="font-mono">{s.nomorAgenda}</span></Field>
            <Field label="Nomor Surat">{s.nomorSurat}</Field>
            <Field label="Pengirim">{s.pengirim}</Field>
            <Field label="Tanggal Surat">{tgl(s.tanggalSurat)}</Field>
            <Field label="Tanggal Diterima">{tgl(s.tanggalTerima)}</Field>
            <Field label="Klasifikasi">{s.klasifikasi ? `${s.klasifikasi.kode} – ${s.klasifikasi.nama}` : "-"}</Field>
            <Field label="Sifat"><Badge value={s.sifat} /></Field>
            <Field label="Status"><Badge value={s.status} /></Field>
            <div className="col-span-2"><Field label="Perihal">{s.perihal}</Field></div>
            <Field label="Lampiran">{s.lampiran || "-"}</Field>
            <Field label="Dicatat oleh">{s.createdBy.nama} · {tglJam(s.createdAt)}</Field>
            <div className="col-span-2"><Field label="Ringkasan">{s.ringkasan || "-"}</Field></div>
          </dl>
        </div>
        <div className="space-y-5">
          <div className="card">
            <h2 className="mb-2 font-semibold">Scan Surat</h2>
            {s.fileId ? (
              <div className="flex flex-col gap-2 text-sm">
                <span className="truncate text-slate-600">{s.fileName}</span>
                <a className="btn-primary" href={`/api/files/${s.fileId}`} target="_blank">Lihat File</a>
                {s.fileUrl && <a className="btn-secondary" href={s.fileUrl} target="_blank">Buka di Google Drive</a>}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Belum ada file scan.</p>
            )}
          </div>
          {(user.role === "ADMIN" || user.role === "PIMPINAN") && (
            <form action={ubahStatusSuratMasuk} className="card space-y-2" key={s.status}>
              <h2 className="font-semibold">Ubah Status</h2>
              <input type="hidden" name="id" value={s.id} />
              <select name="status" defaultValue={s.status} className="input">
                <option value="BARU">Baru</option>
                <option value="DIDISPOSISI">Didisposisi</option>
                <option value="SELESAI">Selesai</option>
                <option value="DIARSIPKAN">Diarsipkan</option>
              </select>
              <SubmitButton className="btn-secondary w-full">Simpan Status</SubmitButton>
            </form>
          )}
        </div>
      </div>

      {untukSaya.map((d) => (
        <div key={d.id} className="card mt-5 border-amber-300 bg-amber-50/40">
          <h2 className="mb-1 font-semibold">Disposisi untuk Anda dari {d.dari.nama}</h2>
          <p className="mb-3 text-sm">
            {d.instruksi}
            {d.batasWaktu && <span className="text-slate-600"> · Batas waktu {tgl(d.batasWaktu)}</span>}
          </p>
          <TanggapanForm d={d} />
          {bolehDisposisi && (
            <a href="#disposisi" className="btn-secondary mt-3 w-full sm:w-auto">Teruskan ke bagian / pegawai lain ›</a>
          )}
        </div>
      ))}

      <div className="card mt-5">
        <h2 className="mb-3 font-semibold">Riwayat Disposisi</h2>
        {s.yayasanUntuk && (
          <div className="mb-3 break-words rounded-md border border-brand-600/30 bg-brand-50/60 p-3 text-sm">
            <p>
              <b>{s.yayasanDari ?? "Pimpinan"}</b> → <b>{NAMA_YAYASAN}</b>
            </p>
            <p className="mt-1">Untuk: {daftarUntukYayasan(s.yayasanUntuk).join(", ")}</p>
            {s.yayasanCatatan && (
              <p className="mt-1.5 whitespace-pre-wrap rounded border-l-4 border-amber-400 bg-amber-50 px-2 py-1 text-slate-700">
                <span className="text-xs font-semibold text-amber-800">Catatan untuk Yayasan: </span>
                {s.yayasanCatatan}
              </p>
            )}
            {s.yayasanAt && <p className="mt-1 text-xs text-slate-500">Dikirim {tglJam(s.yayasanAt)}</p>}
            {(user.role === "PIMPINAN" || user.role === "ADMIN") && (
              <div className="mt-2">
                <WaButton
                  small
                  adaNomor={false}
                  href={waLink(null, pesanYayasan({ dari: s.yayasanDari ?? user.name, surat: s, untuk: daftarUntukYayasan(s.yayasanUntuk), catatan: s.yayasanCatatan }))}
                >
                  WA ke Yayasan <span className="font-normal opacity-90">(pilih kontak)</span>
                </WaButton>
              </div>
            )}
          </div>
        )}
        {s.disposisi.length ? <Tree nodes={buildTree(s.disposisi)} ctx={{ userId: user.id, admin: user.role === "ADMIN", surat: s, url, userName: user.name, base }} /> : !s.yayasanUntuk && <p className="text-sm text-slate-500">Belum ada disposisi.</p>}
      </div>

      {bolehDisposisi && (
        <div id="disposisi" className="card mt-5 scroll-mt-20">
          <h2 className="font-semibold">
            {sudahKirim ? "Tambah Disposisi" : user.role === "ADMIN" ? "Teruskan ke Pimpinan / Bagian" : untukSaya.length ? "Teruskan Disposisi" : "Buat Disposisi"}
          </h2>
          <p className="mb-3 text-sm text-slate-500">
            {sudahKirim
              ? "Surat ini sudah Anda disposisikan. Disposisi baru akan ditambahkan, dan disposisi sebelumnya tetap tercatat di riwayat. Untuk merevisi, tarik dulu disposisi yang belum dibaca lalu kirim yang baru."
              : untukSaya.length
                ? "Teruskan disposisi yang Anda terima ke bagian atau pegawai lain. Riwayat berantainya tercatat otomatis."
                : "Pilih penerima, instruksi, dan catatan."}
          </p>
          <DisposisiForm suratMasukId={s.id} kandidat={kandidat} pimpinan={user.role === "PIMPINAN"} yayasan={user.role === "PIMPINAN" || user.role === "ADMIN"} />
        </div>
      )}
    </>
  );
}
