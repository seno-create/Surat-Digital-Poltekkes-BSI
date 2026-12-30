"use client";

import { ActionForm, SubmitButton } from "@/components/client";
import { simpanPermintaan } from "./actions";

type Opt = { id: string; label: string };
type Data = { id: string; tujuan: string; perihal: string; jenisSuratId: string | null; unitId: string };

export function PilihNomor({ jenis, unit, tanggal, jenisSuratId, unitId }: { jenis: Opt[]; unit: Opt[]; tanggal: string; jenisSuratId?: string | null; unitId?: string | null }) {
  return (
    <>
      <div>
        <label className="lbl" htmlFor="tanggalSurat">Tanggal surat *</label>
        <input id="tanggalSurat" type="date" name="tanggalSurat" className="input" defaultValue={tanggal} required />
      </div>
      <div>
        <label className="lbl" htmlFor="jenisSuratId">Jenis surat *</label>
        <select id="jenisSuratId" name="jenisSuratId" className="input" defaultValue={jenisSuratId ?? ""} required>
          <option value="">Pilih jenis surat</option>
          {jenis.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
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

export function PermintaanForm({ jenis, unit, tanggal, defaultUnitId, data }: { jenis: Opt[]; unit: Opt[]; tanggal: string; defaultUnitId?: string | null; data?: Data }) {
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
        <PilihNomor jenis={jenis} unit={unit} tanggal={tanggal} jenisSuratId={data?.jenisSuratId} unitId={data?.unitId ?? defaultUnitId} />
      </div>
      <SubmitButton className="btn-primary mt-5 w-full sm:w-auto">{data ? "Kirim ulang ke TU" : "Minta nomor"}</SubmitButton>
    </ActionForm>
  );
}
