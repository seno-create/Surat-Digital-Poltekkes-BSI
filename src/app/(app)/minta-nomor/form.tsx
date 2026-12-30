"use client";

import { ActionForm, SubmitButton } from "@/components/client";
import { simpanPermintaan } from "./actions";

type Opt = { id: string; label: string };
type Data = { id: string; tujuan: string; perihal: string; klasifikasiId: string; unitId: string };

export function PilihNomor({ klasifikasi, unit, tanggal, klasifikasiId, unitId }: { klasifikasi: Opt[]; unit: Opt[]; tanggal: string; klasifikasiId?: string; unitId?: string | null }) {
  return (
    <>
      <div>
        <label className="lbl" htmlFor="tanggalSurat">Tanggal surat *</label>
        <input id="tanggalSurat" type="date" name="tanggalSurat" className="input" defaultValue={tanggal} required />
      </div>
      <div>
        <label className="lbl" htmlFor="klasifikasiId">Klasifikasi *</label>
        <select id="klasifikasiId" name="klasifikasiId" className="input" defaultValue={klasifikasiId ?? ""} required>
          <option value="">Pilih klasifikasi</option>
          {klasifikasi.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </div>
      <div>
        <label className="lbl" htmlFor="unitId">Unit *</label>
        <select id="unitId" name="unitId" className="input" defaultValue={unitId ?? ""} required>
          <option value="">Pilih unit</option>
          {unit.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
        </select>
      </div>
    </>
  );
}

export function PermintaanForm({ klasifikasi, unit, tanggal, defaultUnitId, data }: { klasifikasi: Opt[]; unit: Opt[]; tanggal: string; defaultUnitId?: string | null; data?: Data }) {
  return (
    <ActionForm action={simpanPermintaan} className="card max-w-2xl">
      {data && <input type="hidden" name="id" value={data.id} />}
      <div className="grid gap-4">
        <div>
          <label className="lbl" htmlFor="tujuan">Tujuan surat *</label>
          <input id="tujuan" name="tujuan" className="input" defaultValue={data?.tujuan} placeholder="mis. Kepala Dinas Kesehatan DIY" required />
        </div>
        <div>
          <label className="lbl" htmlFor="perihal">Perihal *</label>
          <textarea id="perihal" name="perihal" rows={2} className="input" defaultValue={data?.perihal} placeholder="mis. Permohonan izin praktik lapangan" required />
        </div>
        <PilihNomor klasifikasi={klasifikasi} unit={unit} tanggal={tanggal} klasifikasiId={data?.klasifikasiId} unitId={data?.unitId ?? defaultUnitId} />
      </div>
      <SubmitButton className="btn-primary mt-5 w-full sm:w-auto">{data ? "Kirim ulang ke TU" : "Minta nomor"}</SubmitButton>
    </ActionForm>
  );
}
