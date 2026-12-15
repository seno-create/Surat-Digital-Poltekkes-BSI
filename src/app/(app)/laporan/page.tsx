import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { inputDate, label, tglJam } from "@/lib/format";
import { JENIS, PRESET, STATUS_PER_JENIS, bacaFilter, buatLaporan, filterKeQuery, rentangPreset, type Tabel } from "@/lib/laporan";
import { Empty, Logo } from "@/components/ui";
import { PrintButton } from "@/components/client";
import { PeriodeFields } from "./periode";
import { ALAMAT_INSTANSI, NAMA_INSTANSI } from "@/lib/instansi";

type SP = Record<string, string | undefined>;

function TabelLaporan({ t }: { t: Tabel }) {
  const lebar = t.kolom.length > 4;
  const kosong = t.rows.length === 0 || (t.adaTotal && t.rows.length === 1 && Number(t.rows[0][1]) === 0);
  return (
    <section className={`card break-inside-avoid p-0 ${lebar ? "lg:col-span-2" : ""}`}>
      <h2 className="border-b border-slate-100 px-4 py-3 font-semibold sm:px-5">
        {t.judul}
        {lebar && !t.adaTotal && <span className="ml-2 text-sm font-normal text-slate-500">({t.rows.length})</span>}
      </h2>
      {kosong ? (
        <Empty text="Tidak ada data pada periode ini." />
      ) : (
        <div className={lebar ? "overflow-x-auto" : ""}>
          <table className={`tbl ${lebar ? "tbl-cards" : ""}`}>
            <thead>
              <tr>
                {t.kolom.map((k, i) => (
                  <th key={k} className={i > 0 && typeof t.rows[0]?.[i] === "number" ? "text-right" : ""}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.rows.map((r, ri) => {
                const total = t.adaTotal && ri === t.rows.length - 1;
                return (
                  <tr key={ri} className={total ? "bg-slate-50 font-semibold" : ""}>
                    {r.map((v, ci) => {
                      const judul = ci === t.kolomJudul;
                      const angka = typeof v === "number" && ci > 0;
                      if (lebar && t.kolom[ci] === "No") return <td key={ci} data-label="No" className="td-hide-mobile">{v}</td>;
                      return (
                        <td
                          key={ci}
                          {...(lebar && !judul ? { "data-label": t.kolom[ci] } : {})}
                          className={`${judul && lebar ? "td-title font-medium" : ""} ${angka ? "text-right tabular-nums" : ""}`}
                        >
                          {v === "" ? null : v}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const f = bacaFilter(await searchParams);
  const [lap, klasifikasi] = await Promise.all([
    buatLaporan(user, f),
    prisma.klasifikasi.findMany({ orderBy: { kode: "asc" } }),
  ]);
  const qs = filterKeQuery(f);
  const opsiPeriode = PRESET.map((p) => {
    const r = rentangPreset(p.id);
    return { ...p, dari: inputDate(r.dari), sampai: inputDate(r.sampai) };
  });
  const tabQs = (jenis: string) => {
    const q = new URLSearchParams(qs);
    q.set("jenis", jenis);
    ["status", "sifat", "klasifikasiId"].forEach((k) => q.delete(k));
    return q.toString();
  };
  const bolehSifat = f.jenis === "masuk" || f.jenis === "keluar";
  const kecil = lap.tabel.filter((t) => t.kolom.length <= 4);
  const besar = lap.tabel.filter((t) => t.kolom.length > 4);

  return (
    <>
      {/* Kop untuk cetak */}
      <div className="mb-4 hidden items-center gap-4 border-b-4 border-double border-black pb-2 print:flex">
        <Logo size={72} />
        <div className="flex-1 text-center">
          <p className="text-lg font-bold uppercase">{NAMA_INSTANSI}</p>
          <p className="text-sm">{ALAMAT_INSTANSI}</p>
        </div>
        <div className="w-[72px]" />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0 print:w-full">
          <h1 className="page-title print:text-center print:text-lg">{lap.judul}</h1>
          <p className="text-sm text-slate-500 print:text-center print:text-black">
            Periode {lap.periodeTeks}
            {lap.filterTeks.length > 0 && <> · {lap.filterTeks.join(" · ")}</>}
          </p>
        </div>
        <div className="no-print grid grid-cols-3 gap-2 sm:flex">
          <PrintButton label="Cetak" />
          <a href={`/api/laporan/excel?${qs}`} className="btn-secondary">Excel</a>
          <a href={`/api/laporan/pdf?${qs}`} className="btn-secondary" target="_blank">PDF</a>
        </div>
      </div>

      {/* Tab jenis laporan, bisa digeser di HP */}
      <nav className="no-print -mx-3 mb-4 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-1 rounded-xl bg-slate-200/70 p-1 sm:w-auto">
          {JENIS.map((j) => (
            <Link
              key={j.id}
              href={`/laporan?${tabQs(j.id)}`}
              className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium ${
                f.jenis === j.id ? "bg-white text-brand-700 shadow-sm" : "text-slate-600 hover:text-slate-800"
              }`}
            >
              {j.label}
            </Link>
          ))}
        </div>
      </nav>

      <form className="card no-print mb-5 grid grid-cols-2 items-end gap-3 lg:grid-cols-6">
        <input type="hidden" name="jenis" value={f.jenis} />
        <PeriodeFields opsi={opsiPeriode} preset={f.preset} dari={inputDate(f.dari)} sampai={inputDate(f.sampai)} />
        {bolehSifat && (
          <div>
            <label className="lbl">Sifat</label>
            <select name="sifat" defaultValue={f.sifat ?? ""} className="input">
              <option value="">Semua</option>
              {["BIASA", "PENTING", "SEGERA", "RAHASIA"].map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
          </div>
        )}
        {f.jenis !== "ringkasan" && (
          <div>
            <label className="lbl">Status</label>
            <select name="status" defaultValue={f.status ?? ""} className="input">
              <option value="">Semua</option>
              {STATUS_PER_JENIS[f.jenis].map((s) => <option key={s} value={s}>{s === "TERLAMBAT" ? "Lewat batas waktu" : label(s)}</option>)}
            </select>
          </div>
        )}
        {bolehSifat && (
          <div className="col-span-2 lg:col-span-1">
            <label className="lbl">Klasifikasi</label>
            <select name="klasifikasiId" defaultValue={f.klasifikasiId ?? ""} className="input">
              <option value="">Semua</option>
              {klasifikasi.map((k) => <option key={k.id} value={k.id}>{k.kode} – {k.nama}</option>)}
            </select>
          </div>
        )}
        <div className="col-span-2 flex gap-2 lg:col-span-6 [&>*]:flex-1 sm:[&>*]:flex-none">
          <button className="btn-primary">Tampilkan</button>
          <Link href={`/laporan?jenis=${f.jenis}`} className="btn-secondary">Reset</Link>
        </div>
      </form>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 print:grid-cols-4">
        {lap.kpi.map((k) => (
          <div key={k.label} className={`card print:border-black print:shadow-none ${k.warn ? "border-red-300 bg-red-50" : ""}`}>
            <p className="text-xs leading-snug text-slate-500 sm:text-sm">{k.label}</p>
            <p className={`mt-1 text-2xl font-bold sm:text-3xl ${k.warn ? "text-red-600" : "text-brand-700"}`}>{k.nilai}</p>
            {k.sub && <p className="mt-0.5 text-xs text-slate-500">{k.sub}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2 print:block print:space-y-4">
        {besar.filter((t) => t.adaTotal).map((t) => <TabelLaporan key={t.judul} t={t} />)}
        {kecil.map((t) => <TabelLaporan key={t.judul} t={t} />)}
        {besar.filter((t) => !t.adaTotal).map((t) => <TabelLaporan key={t.judul} t={t} />)}
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Dicetak oleh {user.name} pada {tglJam(new Date())}. Data mengikuti hak akses akun Anda.
      </p>
    </>
  );
}
