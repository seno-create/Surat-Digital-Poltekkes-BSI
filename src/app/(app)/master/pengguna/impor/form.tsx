"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { KOLOM_PETA, type Peta } from "@/lib/impor-peta";
import { formatNomor } from "@/lib/wa";
import { prosesImpor, type HasilImpor } from "./actions";

const WARNA = { perbarui: "bg-sky-100 text-sky-800", baru: "bg-emerald-100 text-emerald-800", lewati: "bg-slate-100 text-slate-600" } as const;
const ROLE = { PIMPINAN: "Pimpinan", KEPALA_UNIT: "Kepala Unit", STAF: "Staf" } as const;
const LABEL = { perbarui: "Perbarui", baru: "Pengguna baru", lewati: "Lewati" } as const;

export function FormImpor() {
  const [file, setFile] = useState<File | null>(null);
  const [peta, setPeta] = useState<Peta | null>(null);
  const [buatBaru, setBuatBaru] = useState(false);
  const [lewatiNonaktif, setLewatiNonaktif] = useState(true);
  const [password, setPassword] = useState("");
  const [hasil, setHasil] = useState<HasilImpor | null>(null);
  const [tampil, setTampil] = useState<"semua" | "proses" | "lewati">("semua");
  const [pending, start] = useTransition();

  function jalankan(aksi: "pratinjau" | "impor", over?: { file?: File; peta?: Peta | null; buatBaru?: boolean; lewatiNonaktif?: boolean }) {
    const f = over?.file ?? file;
    if (!f) return;
    const fd = new FormData();
    fd.set("file", f);
    fd.set("aksi", aksi);
    const p = over && "peta" in over ? over.peta : peta;
    if (p) Object.entries(p).forEach(([k, v]) => fd.set(`peta_${k}`, String(v)));
    if (over?.buatBaru ?? buatBaru) fd.set("buatBaru", "on");
    fd.set("lewatiNonaktif", (over?.lewatiNonaktif ?? lewatiNonaktif) ? "on" : "off");
    fd.set("passwordAwal", password);
    start(async () => {
      const r = await prosesImpor(fd);
      setHasil(r);
      if (r.peta) setPeta(r.peta);
    });
  }

  const baris = hasil?.baris ?? [];
  const jml = { perbarui: baris.filter((b) => b.aksi === "perbarui").length, baru: baris.filter((b) => b.aksi === "baru").length, lewati: baris.filter((b) => b.aksi === "lewati").length };
  const terlihat = baris.filter((b) => tampil === "semua" || (tampil === "lewati" ? b.aksi === "lewati" : b.aksi !== "lewati"));

  if (hasil?.selesai) {
    const s = hasil.selesai;
    return (
      <div className="card space-y-4">
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Impor selesai: <b>{s.diperbarui}</b> pengguna diperbarui, <b>{s.dibuat}</b> pengguna baru, {s.dilewati} baris dilewati.
        </div>
        {s.akunBaru.length > 0 && (
          <div>
            <h2 className="mb-1 font-semibold">Akun baru</h2>
            <p className="mb-2 text-sm text-slate-600">Login memakai username di bawah dan password awal yang Anda isi. Minta tiap pegawai segera mengganti password di menu Profil. Role ditebak dari jabatan (Direktur/WD → Pimpinan, Kabag/Kaprodi/Ketua/Kepala → Kepala Unit, lainnya Staf). Periksa dan sesuaikan role serta unit di halaman Pengguna.</p>
            <div className="max-h-96 overflow-y-auto rounded-md border border-slate-200">
              <table className="tbl">
                <thead><tr><th>Nama</th><th>Username</th><th>Role</th></tr></thead>
                <tbody>{s.akunBaru.map((a) => <tr key={a.username}><td>{a.nama}</td><td className="font-mono text-xs">{a.username}</td><td>{ROLE[a.role]}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
        )}
        <div className="actions">
          <Link href="/master/pengguna" className="btn-primary">Lihat daftar pengguna</Link>
          <button type="button" className="btn-secondary" onClick={() => { setHasil(null); setFile(null); setPeta(null); }}>Impor file lain</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <div>
          <label className="lbl" htmlFor="file">1. Pilih file</label>
          <input
            id="file"
            type="file"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="input py-1.5"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              setPeta(null);
              setHasil(null);
              if (f) jalankan("pratinjau", { file: f, peta: null });
            }}
          />
        </div>

        {hasil?.header && peta && (
          <div>
            <p className="lbl">2. Cocokkan kolom</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {KOLOM_PETA.map((k) => (
                <div key={k.key}>
                  <label className="mb-0.5 block text-xs text-slate-500">{k.label}{k.wajib && " *"}</label>
                  <select
                    className="input"
                    value={peta[k.key]}
                    onChange={(e) => {
                      const p = { ...peta, [k.key]: Number(e.target.value) };
                      setPeta(p);
                      jalankan("pratinjau", { peta: p });
                    }}
                  >
                    <option value={-1}>— Tidak dipakai —</option>
                    {hasil.header?.map((h, i) => <option key={i} value={i}>{h}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {hasil?.header && (
          <div className="space-y-2">
            <p className="lbl">3. Pilihan</p>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600 sm:h-4 sm:w-4" checked={lewatiNonaktif} onChange={(e) => { setLewatiNonaktif(e.target.checked); jalankan("pratinjau", { lewatiNonaktif: e.target.checked }); }} />
              Lewati pegawai yang statusnya bukan &quot;Aktif&quot;
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600 sm:h-4 sm:w-4" checked={buatBaru} onChange={(e) => { setBuatBaru(e.target.checked); jalankan("pratinjau", { buatBaru: e.target.checked }); }} />
              Buat akun baru untuk pegawai yang belum ada di aplikasi
            </label>
            {buatBaru && (
              <div className="sm:max-w-xs sm:pl-7">
                <label className="mb-0.5 block text-xs text-slate-500" htmlFor="pw">Password awal untuk akun baru (min. 8 karakter)</label>
                <input id="pw" type="text" autoComplete="off" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            )}
          </div>
        )}
        {pending && <p className="text-sm text-slate-500">Membaca file…</p>}
        {hasil?.error && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{hasil.error}</div>}
      </div>

      {baris.length > 0 && (
        <div className="card p-0">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <h2 className="font-semibold">4. Pratinjau ({baris.length} baris)</h2>
              <p className="text-sm text-slate-600">
                <span className="badge bg-sky-100 text-sky-800">{jml.perbarui} diperbarui</span>{" "}
                <span className="badge bg-emerald-100 text-emerald-800">{jml.baru} baru</span>{" "}
                <span className="badge bg-slate-100 text-slate-600">{jml.lewati} dilewati</span>
              </p>
            </div>
            <select className="input sm:w-48" value={tampil} onChange={(e) => setTampil(e.target.value as typeof tampil)}>
              <option value="semua">Tampilkan semua</option>
              <option value="proses">Yang akan disimpan</option>
              <option value="lewati">Yang dilewati</option>
            </select>
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            <table className="tbl tbl-cards">
              <thead><tr><th>Baris</th><th>Nama</th><th>NIY</th><th>No. WA</th><th>Jabatan</th><th>Role (akun baru)</th><th>Cocok dengan</th><th>Aksi</th></tr></thead>
              <tbody>
                {terlihat.map((b) => (
                  <tr key={b.baris} className={b.aksi === "lewati" ? "text-slate-500" : ""}>
                    <td data-label="Baris" className="td-hide-mobile">{b.baris}</td>
                    <td className="td-title font-medium">{b.nama || "-"}</td>
                    <td data-label="NIY" className="font-mono text-xs">{b.niy || "-"}</td>
                    <td data-label="No. WA" className="whitespace-nowrap">{b.noHp ? formatNomor(b.noHp) : <span className="text-red-600">{b.noHpAsli || "kosong"}</span>}</td>
                    <td data-label="Jabatan">{b.jabatan || "-"}</td>
                    <td data-label="Role">{b.aksi === "baru" ? ROLE[b.role] : "-"}</td>
                    <td data-label="Cocok dengan">{b.cocokNama ? <>{b.cocokNama} <span className="text-xs text-slate-500">({b.cocokVia})</span></> : "-"}</td>
                    <td data-label="Aksi">
                      <span className={`badge ${WARNA[b.aksi]}`}>{LABEL[b.aksi]}</span>
                      {b.alasan && <div className="mt-0.5 text-xs text-slate-500">{b.alasan}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sticky bottom-16 border-t border-slate-100 bg-white p-4 sm:p-5 lg:bottom-0">
            <button
              type="button"
              className="btn-primary w-full sm:w-auto"
              disabled={pending || jml.perbarui + jml.baru === 0}
              onClick={() => {
                if (window.confirm(`Simpan ${jml.perbarui} pembaruan dan ${jml.baru} pengguna baru?`)) jalankan("impor");
              }}
            >
              {pending ? "Memproses…" : `Impor sekarang (${jml.perbarui} diperbarui, ${jml.baru} baru)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
