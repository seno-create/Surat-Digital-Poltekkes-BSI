import type { Prisma, Sifat, StatusDisposisi, StatusSuratKeluar, StatusSuratMasuk } from "@prisma/client";
import type { SessionUser } from "./auth";
import { prisma } from "./prisma";
import { suratKeluarScope, suratMasukScope } from "./akses";
import { STATUS_TERBIT } from "./nomor";
import { BULAN, label, parseDate, tgl, todayJakarta } from "./format";

export type Jenis = "ringkasan" | "masuk" | "keluar" | "disposisi";
export const JENIS: { id: Jenis; label: string }[] = [
  { id: "ringkasan", label: "Ringkasan" },
  { id: "masuk", label: "Surat Masuk" },
  { id: "keluar", label: "Surat Keluar" },
  { id: "disposisi", label: "Disposisi" },
];

export const STATUS_PER_JENIS: Record<Exclude<Jenis, "ringkasan">, string[]> = {
  masuk: ["BARU", "DIDISPOSISI", "SELESAI", "DIARSIPKAN"],
  keluar: ["DRAFT", "MENUNGGU_VERIFIKASI", "REVISI", "DISETUJUI", "DITOLAK", "TERKIRIM", "MENUNGGU_NOMOR", "NOMOR_TERBIT", "SELESAI", "BATAL"],
  disposisi: ["BELUM_DIBACA", "DIBACA", "DIPROSES", "SELESAI", "TERLAMBAT"],
};

export type Filter = {
  jenis: Jenis;
  dari: Date;
  sampai: Date;
  preset: string;
  sifat?: string;
  status?: string;
  klasifikasiId?: string;
};

const DAY = 86400000;

/** Rentang tanggal cepat. Semua tanggal UTC tengah malam (sesuai kolom @db.Date). */
export function rentangPreset(preset: string, today = todayJakarta()) {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  const d = (yy: number, mm: number, dd: number) => new Date(Date.UTC(yy, mm, dd));
  switch (preset) {
    case "bulan-lalu":
      return { dari: d(y, m - 1, 1), sampai: d(y, m, 0) };
    case "triwulan": {
      const q = Math.floor(m / 3) * 3;
      return { dari: d(y, q, 1), sampai: d(y, q + 3, 0) };
    }
    case "semester": {
      const s = m < 6 ? 0 : 6;
      return { dari: d(y, s, 1), sampai: d(y, s + 6, 0) };
    }
    case "tahun":
      return { dari: d(y, 0, 1), sampai: d(y, 11, 31) };
    case "tahun-lalu":
      return { dari: d(y - 1, 0, 1), sampai: d(y - 1, 11, 31) };
    default:
      return { dari: d(y, m, 1), sampai: d(y, m + 1, 0) };
  }
}

export const PRESET = [
  { id: "bulan", label: "Bulan ini" },
  { id: "bulan-lalu", label: "Bulan lalu" },
  { id: "triwulan", label: "Triwulan ini" },
  { id: "semester", label: "Semester ini" },
  { id: "tahun", label: "Tahun ini" },
  { id: "tahun-lalu", label: "Tahun lalu" },
];

type RawSP = Record<string, string | null | undefined>;

export function bacaFilter(sp: RawSP): Filter {
  const jenis = (JENIS.find((j) => j.id === sp.jenis)?.id ?? "ringkasan") as Jenis;
  const dariIn = parseDate(sp.dari ?? null);
  const sampaiIn = parseDate(sp.sampai ?? null);
  let preset = sp.preset || (dariIn || sampaiIn ? "kustom" : "bulan");
  if (preset !== "kustom" && !PRESET.some((p) => p.id === preset)) preset = "bulan";
  let { dari, sampai } = rentangPreset(preset);
  if (preset === "kustom") {
    dari = dariIn ?? dari;
    sampai = sampaiIn ?? sampai;
  }
  if (dari > sampai) [dari, sampai] = [sampai, dari];
  const opsi = (v?: string | null) => (v && v.trim() ? v.trim() : undefined);
  const status = opsi(sp.status);
  return {
    jenis,
    dari,
    sampai,
    preset,
    sifat: jenis === "masuk" || jenis === "keluar" ? opsi(sp.sifat) : undefined,
    status: jenis !== "ringkasan" && status && STATUS_PER_JENIS[jenis].includes(status) ? status : undefined,
    klasifikasiId: jenis === "masuk" || jenis === "keluar" ? opsi(sp.klasifikasiId) : undefined,
  };
}

export function filterKeQuery(f: Filter) {
  const q = new URLSearchParams({ jenis: f.jenis });
  q.set("preset", f.preset);
  if (f.preset === "kustom") {
    q.set("dari", f.dari.toISOString().slice(0, 10));
    q.set("sampai", f.sampai.toISOString().slice(0, 10));
  }
  if (f.sifat) q.set("sifat", f.sifat);
  if (f.status) q.set("status", f.status);
  if (f.klasifikasiId) q.set("klasifikasiId", f.klasifikasiId);
  return q.toString();
}

// ---------- Struktur laporan (dipakai halaman, Excel, dan PDF) ----------

export type Tabel = {
  judul: string;
  kolom: string[];
  /** Lebar relatif kolom (untuk PDF/Excel). */
  lebar: number[];
  rows: (string | number)[][];
  /** Index kolom judul untuk tampilan kartu di HP. */
  kolomJudul?: number;
  /** Baris terakhir adalah baris total. */
  adaTotal?: boolean;
  catatan?: string;
};

export type Kpi = { label: string; nilai: string | number; warn?: boolean; sub?: string };

export type Laporan = {
  jenis: Jenis;
  judul: string;
  periodeTeks: string;
  filterTeks: string[];
  kpi: Kpi[];
  tabel: Tabel[];
};

/** Disposisi yang boleh dilihat user dalam laporan. */
function disposisiScope(user: SessionUser): Prisma.DisposisiWhereInput {
  if (user.role === "ADMIN" || user.role === "PIMPINAN") return {};
  const ors: Prisma.DisposisiWhereInput[] = [{ kepadaId: user.id }, { dariId: user.id }];
  if (user.role === "KEPALA_UNIT" && user.unitId) ors.push({ kepada: { unitId: user.unitId } });
  return { OR: ors };
}

function rekap<T>(rows: T[], key: (r: T) => string): [string, number][] {
  const m = new Map<string, number>();
  rows.forEach((r) => {
    const k = key(r);
    m.set(k, (m.get(k) ?? 0) + 1);
  });
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function tabelRekap(judul: string, data: [string, number][], kolom = "Kategori"): Tabel {
  const total = data.reduce((n, [, v]) => n + v, 0);
  return {
    judul,
    kolom: [kolom, "Jumlah", "Persen"],
    lebar: [3, 1, 1],
    rows: [
      ...data.map(([k, v]) => [k, v, total ? `${Math.round((v / total) * 100)}%` : "-"]),
      ["Total", total, total ? "100%" : "-"],
    ],
    kolomJudul: 0,
    adaTotal: true,
  };
}

function bulanDalam(dari: Date, sampai: Date) {
  const list: { key: string; label: string }[] = [];
  let y = dari.getUTCFullYear();
  let m = dari.getUTCMonth();
  while (y < sampai.getUTCFullYear() || (y === sampai.getUTCFullYear() && m <= sampai.getUTCMonth())) {
    list.push({ key: `${y}-${m}`, label: `${BULAN[m]} ${y}` });
    m++;
    if (m > 11) {
      m = 0;
      y++;
    }
    if (list.length > 60) break;
  }
  return list;
}
const kunciBulan = (d: Date) => `${d.getUTCFullYear()}-${d.getUTCMonth()}`;

const hari = (a: Date, b: Date) => Math.max(0, (b.getTime() - a.getTime()) / DAY);
const satuDesimal = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

async function ambilData(user: SessionUser, f: Filter) {
  const { dari, sampai } = f;
  const akhir = new Date(sampai.getTime() + DAY); // eksklusif, untuk kolom DateTime
  const smWhere: Prisma.SuratMasukWhereInput = {
    AND: [
      suratMasukScope(user),
      { tanggalTerima: { gte: dari, lte: sampai } },
      f.sifat ? { sifat: f.sifat as Sifat } : {},
      f.jenis === "masuk" && f.status ? { status: f.status as StatusSuratMasuk } : {},
      f.klasifikasiId ? { klasifikasiId: f.klasifikasiId } : {},
    ],
  };
  const skWhere: Prisma.SuratKeluarWhereInput = {
    AND: [
      suratKeluarScope(user),
      { OR: [{ tanggalSurat: { gte: dari, lte: sampai } }, { tanggalSurat: null, createdAt: { gte: dari, lt: akhir } }] },
      f.sifat ? { sifat: f.sifat as Sifat } : {},
      f.jenis === "keluar" && f.status ? { status: f.status as StatusSuratKeluar } : {},
      f.klasifikasiId ? { klasifikasiId: f.klasifikasiId } : {},
    ],
  };
  const today = todayJakarta();
  const dispStatus: Prisma.DisposisiWhereInput =
    f.jenis !== "disposisi" || !f.status
      ? {}
      : f.status === "TERLAMBAT"
        ? { status: { not: "SELESAI" }, batasWaktu: { lt: today } }
        : { status: f.status as StatusDisposisi };
  const dpWhere: Prisma.DisposisiWhereInput = {
    AND: [disposisiScope(user), { createdAt: { gte: dari, lt: akhir } }, dispStatus],
  };
  return { smWhere, skWhere, dpWhere, today };
}

export async function buatLaporan(user: SessionUser, f: Filter): Promise<Laporan> {
  const { smWhere, skWhere, dpWhere, today } = await ambilData(user, f);
  const periodeTeks = `${tgl(f.dari)} s.d. ${tgl(f.sampai)}`;
  const filterTeks: string[] = [];
  if (f.sifat) filterTeks.push(`Sifat: ${label(f.sifat)}`);
  if (f.status) filterTeks.push(`Status: ${label(f.status)}`);
  if (f.klasifikasiId) {
    const k = await prisma.klasifikasi.findUnique({ where: { id: f.klasifikasiId } });
    if (k) filterTeks.push(`Klasifikasi: ${k.kode} – ${k.nama}`);
  }
  const base = { jenis: f.jenis, periodeTeks, filterTeks };

  if (f.jenis === "masuk") {
    const rows = await prisma.suratMasuk.findMany({
      where: smWhere,
      include: { klasifikasi: true, _count: { select: { disposisi: true } } },
      orderBy: [{ tanggalTerima: "asc" }, { noUrut: "asc" }],
    });
    const selesai = rows.filter((r) => r.status === "SELESAI" || r.status === "DIARSIPKAN").length;
    return {
      ...base,
      judul: "Laporan Surat Masuk",
      kpi: [
        { label: "Total surat masuk", nilai: rows.length },
        { label: "Sudah didisposisi", nilai: rows.filter((r) => r._count.disposisi > 0).length },
        { label: "Selesai / diarsipkan", nilai: selesai },
        { label: "Belum didisposisi", nilai: rows.filter((r) => r._count.disposisi === 0).length, warn: rows.some((r) => r._count.disposisi === 0) },
      ],
      tabel: [
        tabelRekap("Per Sifat", rekap(rows, (r) => label(r.sifat)), "Sifat"),
        tabelRekap("Per Status", rekap(rows, (r) => label(r.status)), "Status"),
        tabelRekap("Per Klasifikasi", rekap(rows, (r) => (r.klasifikasi ? `${r.klasifikasi.kode} – ${r.klasifikasi.nama}` : "Tanpa klasifikasi")), "Klasifikasi"),
        tabelRekap("Pengirim Terbanyak", rekap(rows, (r) => r.pengirim).slice(0, 10), "Pengirim"),
        {
          judul: "Daftar Surat Masuk",
          kolom: ["No", "No. Agenda", "Diterima", "Nomor Surat", "Pengirim", "Perihal", "Klas.", "Sifat", "Status", "Disposisi"],
          lebar: [0.6, 1.6, 1.5, 1.8, 2.2, 3.6, 0.8, 0.9, 1.1, 0.8],
          rows: rows.map((r, i) => [i + 1, r.nomorAgenda, tgl(r.tanggalTerima), r.nomorSurat, r.pengirim, r.perihal, r.klasifikasi?.kode ?? "-", label(r.sifat), label(r.status), r._count.disposisi]),
          kolomJudul: 5,
        },
      ],
    };
  }

  if (f.jenis === "keluar") {
    const rows = await prisma.suratKeluar.findMany({
      where: skWhere,
      include: { jenisSurat: true, klasifikasi: true, unit: true, createdBy: true },
      orderBy: [{ tanggalSurat: "asc" }, { noUrut: "asc" }, { createdAt: "asc" }],
    });
    const terbit = rows.filter((r) => STATUS_TERBIT.includes(r.status)).length;
    const menunggu = rows.filter((r) => r.status === "MENUNGGU_VERIFIKASI" || r.status === "MENUNGGU_NOMOR").length;
    return {
      ...base,
      judul: "Laporan Surat Keluar",
      kpi: [
        { label: "Total surat keluar", nilai: rows.length },
        { label: "Sudah bernomor", nilai: terbit },
        { label: "Menunggu verifikasi/nomor", nilai: menunggu, warn: menunggu > 0 },
        { label: "Revisi / ditolak", nilai: rows.filter((r) => r.status === "REVISI" || r.status === "DITOLAK").length },
      ],
      tabel: [
        tabelRekap("Per Status", rekap(rows, (r) => label(r.status)), "Status"),
        tabelRekap("Per Unit Pengolah", rekap(rows, (r) => `${r.unit.kode} – ${r.unit.nama}`), "Unit"),
        tabelRekap("Per Jenis Surat", rekap(rows, (r) => (r.jenisSurat ? `${r.jenisSurat.kode} – ${r.jenisSurat.nama}` : "Tanpa jenis surat")), "Jenis surat"),
        tabelRekap("Per Klasifikasi", rekap(rows, (r) => (r.klasifikasi ? `${r.klasifikasi.kode} – ${r.klasifikasi.nama}` : "Tanpa klasifikasi")), "Klasifikasi"),
        tabelRekap("Per Sifat", rekap(rows, (r) => label(r.sifat)), "Sifat"),
        {
          judul: "Daftar Surat Keluar",
          kolom: ["No", "Nomor Surat", "Tanggal", "Tujuan", "Perihal", "Unit", "Jenis", "Pembuat", "Status"],
          lebar: [0.6, 2, 1.5, 2.2, 3.6, 0.8, 0.8, 1.6, 1.4],
          rows: rows.map((r, i) => [i + 1, r.nomorSurat ?? "(belum bernomor)", tgl(r.tanggalSurat), r.tujuan, r.perihal, r.unit.kode, r.jenisSurat?.kode ?? "-", r.createdBy.nama, label(r.status)]),
          kolomJudul: 4,
        },
      ],
    };
  }

  if (f.jenis === "disposisi") {
    const rows = await prisma.disposisi.findMany({
      where: dpWhere,
      include: { suratMasuk: true, dari: true, kepada: { include: { unit: true } } },
      orderBy: { createdAt: "asc" },
    });
    const telat = (d: (typeof rows)[number]) =>
      !!d.batasWaktu && (d.status !== "SELESAI" ? d.batasWaktu < today : !!d.selesaiAt && d.selesaiAt.getTime() >= d.batasWaktu.getTime() + DAY);
    const selesai = rows.filter((d) => d.status === "SELESAI");
    const durasi = selesai.filter((d) => d.selesaiAt).map((d) => hari(d.createdAt, d.selesaiAt!));
    const rata = durasi.length ? durasi.reduce((a, b) => a + b, 0) / durasi.length : null;
    const tepat = selesai.filter((d) => d.batasWaktu && !telat(d)).length;
    const berbatas = selesai.filter((d) => d.batasWaktu).length;

    const perOrang = new Map<string, { nama: string; unit: string; total: number; selesai: number; proses: number; belum: number; telat: number; durasi: number[] }>();
    rows.forEach((d) => {
      const o = perOrang.get(d.kepadaId) ?? { nama: d.kepada.nama, unit: d.kepada.unit?.kode ?? "-", total: 0, selesai: 0, proses: 0, belum: 0, telat: 0, durasi: [] };
      o.total++;
      if (d.status === "SELESAI") {
        o.selesai++;
        if (d.selesaiAt) o.durasi.push(hari(d.createdAt, d.selesaiAt));
      } else if (d.status === "DIPROSES") o.proses++;
      else o.belum++;
      if (telat(d) && d.status !== "SELESAI") o.telat++;
      perOrang.set(d.kepadaId, o);
    });
    const kinerja = [...perOrang.values()].sort((a, b) => b.total - a.total);

    return {
      ...base,
      judul: "Laporan Disposisi",
      kpi: [
        { label: "Total disposisi", nilai: rows.length },
        { label: "Selesai", nilai: selesai.length, sub: rows.length ? `${Math.round((selesai.length / rows.length) * 100)}% dari total` : undefined },
        { label: "Belum selesai lewat batas", nilai: rows.filter((d) => d.status !== "SELESAI" && telat(d)).length, warn: rows.some((d) => d.status !== "SELESAI" && telat(d)) },
        { label: "Rata-rata waktu selesai", nilai: rata === null ? "-" : `${satuDesimal(rata)} hari`, sub: berbatas ? `${Math.round((tepat / berbatas) * 100)}% tepat waktu` : undefined },
      ],
      tabel: [
        {
          judul: "Kinerja Tindak Lanjut per Penerima",
          kolom: ["Penerima", "Unit", "Total", "Selesai", "Diproses", "Belum", "Lewat batas", "Rata-rata selesai"],
          lebar: [3, 1, 1, 1, 1, 1, 1.2, 1.6],
          rows: [
            ...kinerja.map((o) => [o.nama, o.unit, o.total, o.selesai, o.proses, o.belum, o.telat, o.durasi.length ? `${satuDesimal(o.durasi.reduce((a, b) => a + b, 0) / o.durasi.length)} hari` : "-"]),
            ["Total", "", rows.length, selesai.length, rows.filter((d) => d.status === "DIPROSES").length, rows.filter((d) => d.status === "BELUM_DIBACA" || d.status === "DIBACA").length, rows.filter((d) => d.status !== "SELESAI" && telat(d)).length, rata === null ? "-" : `${satuDesimal(rata)} hari`],
          ],
          kolomJudul: 0,
          adaTotal: true,
        },
        tabelRekap("Per Status", rekap(rows, (d) => label(d.status)), "Status"),
        tabelRekap("Instruksi Terbanyak", rekap(rows.flatMap((d) => d.instruksi.split("; ").map((i) => ({ i }))), (x) => x.i).slice(0, 10), "Instruksi"),
        {
          judul: "Daftar Disposisi",
          kolom: ["No", "Tanggal", "Surat (No. Agenda)", "Perihal", "Dari", "Kepada", "Instruksi", "Batas Waktu", "Status", "Selesai"],
          lebar: [0.6, 1.4, 1.5, 3, 1.6, 1.6, 2.6, 1.3, 1.2, 1.3],
          rows: rows.map((d, i) => [
            i + 1,
            tgl(d.createdAt),
            d.suratMasuk.nomorAgenda,
            d.suratMasuk.perihal,
            d.dari.nama,
            d.kepada.nama,
            d.instruksi,
            d.batasWaktu ? tgl(d.batasWaktu) + (telat(d) ? " (lewat)" : "") : "-",
            label(d.status),
            d.selesaiAt ? tgl(d.selesaiAt) : "-",
          ]),
          kolomJudul: 3,
        },
      ],
    };
  }

  // ---------- Ringkasan ----------
  const [sm, sk, dp] = await Promise.all([
    prisma.suratMasuk.findMany({ where: smWhere, select: { tanggalTerima: true, status: true, sifat: true } }),
    prisma.suratKeluar.findMany({ where: skWhere, select: { tanggalSurat: true, createdAt: true, status: true } }),
    prisma.disposisi.findMany({ where: dpWhere, select: { createdAt: true, status: true, batasWaktu: true, selesaiAt: true } }),
  ]);
  const bulan = bulanDalam(f.dari, f.sampai);
  const hitung = (dates: Date[]) => {
    const m = new Map<string, number>();
    dates.forEach((d) => m.set(kunciBulan(d), (m.get(kunciBulan(d)) ?? 0) + 1));
    return m;
  };
  const mSm = hitung(sm.map((r) => r.tanggalTerima));
  const mSk = hitung(sk.map((r) => r.tanggalSurat ?? r.createdAt));
  const mDp = hitung(dp.map((r) => r.createdAt));
  const mDpSelesai = hitung(dp.filter((r) => r.status === "SELESAI").map((r) => r.createdAt));
  const dpSelesai = dp.filter((d) => d.status === "SELESAI").length;
  const dpTelat = dp.filter((d) => d.status !== "SELESAI" && d.batasWaktu && d.batasWaktu < today).length;
  const skTerbit = sk.filter((r) => STATUS_TERBIT.includes(r.status)).length;

  return {
    ...base,
    judul: "Ringkasan Persuratan",
    kpi: [
      { label: "Surat masuk", nilai: sm.length, sub: `${sm.filter((r) => r.sifat === "SEGERA" || r.sifat === "PENTING").length} penting/segera` },
      { label: "Surat keluar", nilai: sk.length, sub: `${skTerbit} terbit` },
      { label: "Disposisi", nilai: dp.length, sub: dp.length ? `${Math.round((dpSelesai / dp.length) * 100)}% selesai` : undefined },
      { label: "Disposisi lewat batas", nilai: dpTelat, warn: dpTelat > 0 },
    ],
    tabel: [
      {
        judul: "Rekap per Bulan",
        kolom: ["Bulan", "Surat Masuk", "Surat Keluar", "Disposisi", "Disposisi Selesai"],
        lebar: [2, 1, 1, 1, 1.2],
        rows: [
          ...bulan.map((b) => [b.label, mSm.get(b.key) ?? 0, mSk.get(b.key) ?? 0, mDp.get(b.key) ?? 0, mDpSelesai.get(b.key) ?? 0]),
          ["Total", sm.length, sk.length, dp.length, dpSelesai],
        ],
        kolomJudul: 0,
        adaTotal: true,
      },
      tabelRekap("Status Surat Masuk", rekap(sm, (r) => label(r.status)), "Status"),
      tabelRekap("Status Surat Keluar", rekap(sk, (r) => label(r.status)), "Status"),
      tabelRekap("Status Disposisi", rekap(dp, (r) => label(r.status)), "Status"),
    ],
  };
}
