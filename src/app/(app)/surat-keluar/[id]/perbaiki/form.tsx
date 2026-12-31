"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/client";
import { formatNomorSurat, penghitungSetelah } from "@/lib/nomor";
import { perbaikiSurat } from "./actions";

type Data = {
  id: string; versi: string; mintaNomor: boolean; nomorSurat: string | null; noUrut: number | null; tahun: number | null; tanggal: string;
  jenisSuratId: string | null; unitId: string; tujuan: string; perihal: string; isi: string; sifat: string; lampiran: string | null; penandatangan: string | null; adaFile: boolean;
};

export function PerbaikiForm({ data: d, jenis, unit, penghitung }: { data: Data; jenis: { id: string; kode: string; label: string }[]; unit: { id: string; label: string }[]; penghitung: Record<string, number> }) {
  const [urut, setUrut] = useState(String(d.noUrut ?? ""));
  const [tanggal, setTanggal] = useState(d.tanggal);
  const [jenisId, setJenisId] = useState(d.jenisSuratId ?? "");

  const n = Number(urut);
  const kode = jenis.find((j) => j.id === jenisId)?.kode;
  const tahun = Number(tanggal.slice(0, 4));
  const sama = n === d.noUrut && jenisId === (d.jenisSuratId ?? "") && tanggal.slice(0, 7) === d.tanggal.slice(0, 7);
  const lengkap = /^\d{1,5}$/.test(urut) && n > 0 && !!kode && /^\d{4}-\d{2}-\d{2}$/.test(tanggal);
  const baru = sama ? d.nomorSurat : lengkap ? formatNomorSurat({ urut: n, jenis: kode!, tanggal: new Date(`${tanggal}T00:00:00Z`) }) : null;
  const berikut = penghitungSetelah(penghitung[tahun] ?? 0, tahun === d.tahun ? d.noUrut : null, n || null) + 1;

  return (
    <ActionForm action={perbaikiSurat} className="card max-w-2xl">
      <input type="hidden" name="id" value={d.id} />
      <input type="hidden" name="versi" value={d.versi} />
      <div className="grid gap-4 sm:grid-cols-2">
        {d.nomorSurat && (
          <>
            <div className="rounded-xl border border-slate-200 bg-white/80 p-3 sm:col-span-2" aria-live="polite">
              <p className="text-sm text-slate-600">{sama ? "Nomor sekarang" : "Nomor menjadi"}</p>
              <p className="mt-0.5 font-mono text-lg font-bold break-all text-slate-900">{baru ?? "Lengkapi nomor, jenis, dan tanggal"}</p>
              {!sama && baru && (
                <p className="mt-1 text-sm text-slate-600">
                  Sebelumnya <span className="inline-block font-mono text-xs break-all line-through">{d.nomorSurat}</span><br />Nomor berikutnya tahun {tahun}: {String(berikut).padStart(3, "0")}.
                </p>
              )}
            </div>
            <div>
              <label className="lbl" htmlFor="noUrut">Nomor urut *</label>
              <input id="noUrut" name="noUrut" inputMode="numeric" pattern="[0-9]{1,5}" className="input" value={urut} onChange={(e) => setUrut(e.target.value)} required />
            </div>
            <div>
              <label className="lbl" htmlFor="tanggalSurat">Tanggal surat *</label>
              <input id="tanggalSurat" type="date" name="tanggalSurat" className="input" value={tanggal} onChange={(e) => setTanggal(e.target.value)} required />
            </div>
          </>
        )}
        <div>
          <label className="lbl" htmlFor="jenisSuratId">Jenis surat{d.jenisSuratId && " *"}</label>
          <select id="jenisSuratId" name="jenisSuratId" className="input" value={jenisId} onChange={(e) => setJenisId(e.target.value)} required={!!d.jenisSuratId}>
            <option value="">Pilih jenis surat</option>
            {jenis.map((j) => <option key={j.id} value={j.id}>{j.label}</option>)}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="unitId">Unit *</label>
          <select id="unitId" name="unitId" className="input" defaultValue={d.unitId} required>
            {unit.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="lbl" htmlFor="tujuan">Tujuan surat *</label>
          <input id="tujuan" name="tujuan" className="input" defaultValue={d.tujuan} required />
        </div>
        <div className="sm:col-span-2">
          <label className="lbl" htmlFor="perihal">Perihal *</label>
          <textarea id="perihal" name="perihal" rows={2} className="input" defaultValue={d.perihal} required />
        </div>
        {!d.mintaNomor && (
          <>
            <div>
              <label className="lbl" htmlFor="sifat">Sifat</label>
              <select id="sifat" name="sifat" className="input" defaultValue={d.sifat}>
                <option value="BIASA">Biasa</option>
                <option value="PENTING">Penting</option>
                <option value="SEGERA">Segera</option>
                <option value="RAHASIA">Rahasia</option>
              </select>
            </div>
            <div>
              <label className="lbl" htmlFor="lampiran">Lampiran</label>
              <input id="lampiran" name="lampiran" className="input" defaultValue={d.lampiran ?? ""} />
            </div>
            <div className="sm:col-span-2">
              <label className="lbl" htmlFor="penandatangan">Penandatangan</label>
              <input id="penandatangan" name="penandatangan" className="input" defaultValue={d.penandatangan ?? ""} />
            </div>
            <div className="sm:col-span-2">
              <label className="lbl" htmlFor="isi">Isi surat *</label>
              <textarea id="isi" name="isi" rows={10} className="input font-serif leading-relaxed" defaultValue={d.isi} required />
            </div>
          </>
        )}
        <div className="sm:col-span-2">
          <label className="lbl" htmlFor="alasan">Alasan perbaikan *</label>
          <input id="alasan" name="alasan" className="input" placeholder="mis. salah pilih jenis surat" required />
        </div>
      </div>
      {!sama && d.adaFile && <p className="mt-4 text-sm text-orange-800">Scan di arsip masih memuat nomor lama. Unggah scan yang baru setelah surat diperbaiki.</p>}
      <SubmitButton className="btn-primary mt-5 w-full sm:w-auto" confirm={sama ? undefined : `Ubah nomor menjadi ${baru ?? ""}?`}>Simpan perbaikan</SubmitButton>
    </ActionForm>
  );
}
