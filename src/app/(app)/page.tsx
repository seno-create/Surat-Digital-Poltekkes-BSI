import Link from "next/link";
import { requireUser, ROLE_LABEL } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { menungguDisposisiWhere, perluTindakanNomorWhere, suratKeluarScope, suratMasukScope } from "@/lib/akses";
import { BULAN, tgl, todayJakarta } from "@/lib/format";
import { Badge } from "@/components/ui";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;
  const today = todayJakarta();
  const tahun = today.getUTCFullYear();
  const awalBulan = new Date(Date.UTC(tahun, today.getUTCMonth(), 1));
  const awalTahun = new Date(Date.UTC(tahun, 0, 1));
  const smScope = suratMasukScope(user);
  const skScope = suratKeluarScope(user);

  const [smBulan, smTahun, skBulan, dispBelum, dispTelat, menungguVerif, perBulanSM, perBulanSK, disposisiSaya] = await Promise.all([
    prisma.suratMasuk.count({ where: { ...smScope, tanggalTerima: { gte: awalBulan } } }),
    prisma.suratMasuk.count({ where: { ...smScope, tanggalTerima: { gte: awalTahun } } }),
    prisma.suratKeluar.count({ where: { ...skScope, createdAt: { gte: awalBulan } } }),
    prisma.disposisi.count({ where: { kepadaId: user.id, status: { not: "SELESAI" } } }),
    prisma.disposisi.count({
      where: {
        status: { not: "SELESAI" },
        batasWaktu: { lt: today },
        ...(user.role === "ADMIN" || user.role === "PIMPINAN" ? {} : { kepadaId: user.id }),
      },
    }),
    prisma.suratKeluar.count({
      where: { status: "MENUNGGU_VERIFIKASI", ...(user.role === "ADMIN" || user.role === "PIMPINAN" ? {} : { verifikatorId: user.id }) },
    }),
    prisma.suratMasuk.groupBy({ by: ["tanggalTerima"], where: { ...smScope, tanggalTerima: { gte: awalTahun } }, _count: true }),
    prisma.suratKeluar.groupBy({ by: ["tanggalSurat"], where: { ...skScope, tanggalSurat: { gte: awalTahun } }, _count: true }),
    prisma.disposisi.findMany({
      where: { kepadaId: user.id, status: { not: "SELESAI" } },
      include: { suratMasuk: true, dari: true },
      orderBy: [{ batasWaktu: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
      take: 8,
    }),
  ]);

  const menungguWhere = menungguDisposisiWhere(user);
  const [menunggu, jmlMenunggu] = menungguWhere
    ? await Promise.all([
        prisma.suratMasuk.findMany({ where: { AND: [smScope, menungguWhere] }, orderBy: [{ tanggalTerima: "desc" }, { noUrut: "desc" }], take: 6 }),
        prisma.suratMasuk.count({ where: { AND: [smScope, menungguWhere] } }),
      ])
    : [[], 0];
  // Minta nomor: TU melihat yang menunggu nomor, lainnya melihat miliknya yang belum tuntas
  const nomorWhere: Prisma.SuratKeluarWhereInput =
    user.role === "ADMIN" ? perluTindakanNomorWhere(user) : { mintaNomor: true, createdById: user.id, status: { in: ["REVISI", "NOMOR_TERBIT"] } };
  const [nomorList, jmlNomor] = await Promise.all([
    prisma.suratKeluar.findMany({ where: nomorWhere, include: { unit: true }, orderBy: { createdAt: "asc" }, take: 5 }),
    prisma.suratKeluar.count({ where: nomorWhere }),
  ]);
  const judulMenunggu = user.role === "ADMIN" ? "Surat baru belum diteruskan ke pimpinan" : "Surat menunggu disposisi Anda";

  const bulanSM = Array(12).fill(0);
  perBulanSM.forEach((r) => (bulanSM[r.tanggalTerima.getUTCMonth()] += r._count));
  const bulanSK = Array(12).fill(0);
  perBulanSK.forEach((r) => r.tanggalSurat && (bulanSK[r.tanggalSurat.getUTCMonth()] += r._count));
  const max = Math.max(1, ...bulanSM, ...bulanSK);

  const stat: { label: string; value: number; href: string; ikon: keyof typeof IKON; tint: string; warn?: boolean }[] = [
    { label: "Surat masuk bulan ini", value: smBulan, href: "/surat-masuk", ikon: "masuk", tint: "from-brand-600 to-teal-500" },
    { label: `Surat masuk ${tahun}`, value: smTahun, href: "/surat-masuk", ikon: "arsip", tint: "from-teal-600 to-cyan-500" },
    { label: "Surat keluar bulan ini", value: skBulan, href: "/surat-keluar", ikon: "keluar", tint: "from-amber-500 to-orange-400" },
    { label: "Disposisi belum selesai (saya)", value: dispBelum, href: "/disposisi", ikon: "disposisi", tint: "from-sky-600 to-indigo-500" },
    { label: "Disposisi lewat batas waktu", value: dispTelat, href: "/disposisi", ikon: "jam", tint: "from-rose-600 to-red-500", warn: dispTelat > 0 },
    { label: "Surat keluar menunggu verifikasi", value: menungguVerif, href: "/surat-keluar?status=MENUNGGU_VERIFIKASI", ikon: "cek", tint: "from-violet-600 to-fuchsia-500" },
  ];
  const totalSM = bulanSM.reduce((a, b) => a + b, 0);
  const totalSK = bulanSK.reduce((a, b) => a + b, 0);
  const bulanIni = today.getUTCMonth();

  return (
    <>
      {/* Hero */}
      <section className="card relative mb-4 overflow-hidden sm:mb-5">
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-gradient-to-br from-brand-600/25 to-teal-400/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-amber-300/25 blur-2xl" />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-brand-700">{tgl(today)}</p>
            <h1 className="mt-0.5 break-words text-xl font-bold leading-tight text-slate-800 sm:text-2xl">Selamat datang, {user.name}</h1>
            <span className="mt-2 inline-block rounded-full border border-white/80 bg-white/60 px-2.5 py-0.5 text-xs font-medium text-slate-700">{ROLE_LABEL[user.role]}</span>
          </div>
          <div className={`grid shrink-0 gap-2 sm:flex ${user.role === "ADMIN" ? "grid-cols-2 max-sm:[&>*:first-child]:col-span-2" : "grid-cols-2"}`}>
            {user.role === "ADMIN" && <Link href="/surat-masuk/baru" className="btn-primary">+ Surat masuk</Link>}
            <Link href="/minta-nomor/baru" className={user.role === "ADMIN" ? "btn-glass" : "btn-primary"}>Minta nomor</Link>
            <Link href="/surat-keluar/baru" className="btn-glass">+ Surat keluar</Link>
          </div>
        </div>
      </section>

      {error === "akses" && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50/90 px-3 py-2 text-sm text-red-700">Anda tidak memiliki akses ke halaman tersebut.</div>
      )}

      {menungguWhere && (
        <section className={`card mb-4 sm:mb-5 ${jmlMenunggu > 0 ? "!border-amber-200 !bg-amber-50/75" : ""}`}>
          <div className="mb-2 flex items-start justify-between gap-3">
            <h2 className="font-semibold text-slate-800">
              {judulMenunggu}
              <span className={`ml-2 rounded-full px-2 py-0.5 text-sm ${jmlMenunggu > 0 ? "bg-red-500 text-white" : "bg-slate-200 text-slate-600"}`}>{jmlMenunggu}</span>
            </h2>
            {jmlMenunggu > 0 && <Link href="/surat-masuk?menunggu=1" className="shrink-0 text-sm font-medium text-brand-700 hover:underline">Lihat semua ›</Link>}
          </div>
          {menunggu.length === 0 ? (
            <p className="text-sm text-slate-600">Tidak ada surat yang menunggu. 👍</p>
          ) : (
            <ul className="-mx-2 space-y-1">
              {menunggu.map((m) => (
                <li key={m.id}>
                  <Link href={`/surat-masuk/${m.id}${user.role === "PIMPINAN" ? "#disposisi" : ""}`} className="flex items-start justify-between gap-3 rounded-xl px-2 py-2.5 transition hover:bg-white/60 active:bg-white/80">
                    <span className="min-w-0">
                      <span className="block font-medium text-brand-700">{m.perihal}</span>
                      <span className="block text-xs text-slate-600">{m.nomorAgenda} · {m.pengirim} · diterima {tgl(m.tanggalTerima)}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <Badge value={m.sifat} />
                      <span className="text-xs font-medium text-brand-700">{user.role === "PIMPINAN" ? "Disposisi ›" : "Teruskan ›"}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {jmlNomor > 0 && (
        <section className="card mb-4 !border-amber-200 !bg-amber-50/75 sm:mb-5">
          <div className="mb-2 flex items-start justify-between gap-3">
            <h2 className="font-semibold text-slate-800">
              {user.role === "ADMIN" ? "Permintaan nomor surat" : "Nomor surat perlu ditindaklanjuti"}
              <span className="ml-2 rounded-full bg-red-500 px-2 py-0.5 text-sm text-white">{jmlNomor}</span>
            </h2>
            <Link href={user.role === "ADMIN" ? "/minta-nomor?tampil=menunggu" : "/minta-nomor"} className="shrink-0 text-sm font-medium text-brand-700 hover:underline">Lihat semua ›</Link>
          </div>
          <ul className="-mx-2 space-y-1">
            {nomorList.map((n) => (
              <li key={n.id}>
                <Link href={`/minta-nomor/${n.id}`} className="flex items-start justify-between gap-3 rounded-xl px-2 py-2.5 transition hover:bg-white/60 active:bg-white/80">
                  <span className="min-w-0">
                    <span className="block font-medium break-words text-brand-700">{n.perihal}</span>
                    <span className="block text-xs text-slate-600">{n.nomorSurat ?? n.unit.nama}{n.batasArsip && (n.batasArsip < today ? <span className="font-medium text-red-600"> · scan lewat batas {tgl(n.batasArsip)}</span> : ` · unggah scan paling lambat ${tgl(n.batasArsip)}`)}</span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-brand-700">{user.role === "ADMIN" ? "Beri nomor ›" : n.status === "REVISI" ? "Perbaiki ›" : "Unggah ›"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Statistik */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:mb-5 sm:gap-4 xl:grid-cols-3">
        {stat.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className={`card group flex flex-col gap-2 !p-3.5 transition hover:-translate-y-0.5 hover:!bg-white/80 sm:flex-row sm:items-center sm:gap-4 sm:!p-5 ${s.warn ? "!border-red-200 !bg-red-50/80" : ""}`}
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md shadow-black/10 sm:h-12 sm:w-12 ${s.tint}`}>
              <Ikon k={s.ikon} />
            </span>
            <span className="min-w-0">
              <span className={`block text-2xl font-bold leading-none tabular-nums sm:text-3xl ${s.warn ? "text-red-600" : "text-slate-800"}`}>{s.value}</span>
              <span className="mt-1 block text-xs leading-snug text-slate-600 sm:text-sm">{s.label}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-5 lg:items-start">
        <section className="card flex flex-col lg:col-span-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-800">Volume Surat {tahun}</h2>
              <p className="text-xs text-slate-600">{totalSM} masuk · {totalSK} keluar</p>
            </div>
            <div className="flex gap-3 text-xs text-slate-700">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-gradient-to-b from-teal-500 to-brand-700" /> Masuk</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-gradient-to-b from-amber-300 to-orange-400" /> Keluar</span>
            </div>
          </div>
          <div className="flex h-48 gap-0.5 sm:h-60 sm:gap-1.5">
            {BULAN.map((b, i) => (
              <div key={b} className="flex flex-1 flex-col items-center gap-1">
                <div className={`relative w-full flex-1 rounded-lg ${i === bulanIni ? "bg-white/55" : ""}`}>
                  <div className="absolute inset-x-0.5 bottom-0 top-1 flex items-end justify-center gap-0.5">
                    <div className="w-1/2 max-w-4 rounded-t-md bg-gradient-to-b from-teal-500 to-brand-700" style={{ height: `${(bulanSM[i] / max) * 100}%` }} title={`Masuk ${b}: ${bulanSM[i]}`} />
                    <div className="w-1/2 max-w-4 rounded-t-md bg-gradient-to-b from-amber-300 to-orange-400" style={{ height: `${(bulanSK[i] / max) * 100}%` }} title={`Keluar ${b}: ${bulanSK[i]}`} />
                  </div>
                </div>
                <span className={`text-[9px] sm:text-[10px] ${i === bulanIni ? "font-semibold text-brand-700" : "text-slate-600"}`}>{b.slice(0, 3)}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="card lg:col-span-2">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-800">Disposisi untuk Saya</h2>
            {disposisiSaya.length > 0 && <Link href="/disposisi" className="shrink-0 text-sm font-medium text-brand-700 hover:underline">Semua ›</Link>}
          </div>
          {disposisiSaya.length === 0 ? (
            <p className="text-sm text-slate-600">Tidak ada disposisi yang perlu ditindaklanjuti.</p>
          ) : (
            <ul className="-mx-2 space-y-1">
              {disposisiSaya.map((d) => (
                <li key={d.id}>
                  <Link href={`/surat-masuk/${d.suratMasukId}`} className="block rounded-xl px-2 py-2 text-sm transition hover:bg-white/60 active:bg-white/80">
                    <span className="block font-medium text-brand-700">{d.suratMasuk.perihal}</span>
                    <span className="mt-0.5 flex items-center justify-between gap-2 text-xs text-slate-600">
                      <span>dari {d.dari.nama}{d.batasWaktu && ` · batas ${tgl(d.batasWaktu)}`}</span>
                      <Badge value={d.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

const IKON = {
  masuk: <path d="M3 7l9 6 9-6M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />,
  arsip: <path d="M3 5h18v4H3zM5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4" />,
  keluar: <path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" />,
  disposisi: <path d="M9 5h10M9 12h10M9 19h10M4 5h.01M4 12h.01M4 19h.01" />,
  jam: <path d="M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />,
  cek: <path d="m9 12 2 2 4-4M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />,
};

function Ikon({ k }: { k: keyof typeof IKON }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {IKON[k]}
    </svg>
  );
}
