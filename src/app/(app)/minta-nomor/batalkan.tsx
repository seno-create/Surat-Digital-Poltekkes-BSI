"use client";

import { ActionForm, SubmitButton } from "@/components/client";
import { batalkanNomor } from "./actions";

/** Pembatalan dengan alasan. Data tetap tersimpan berstatus Batal. */
export function BatalkanNomor({ id, sudahTerbit = true }: { id: string; sudahTerbit?: boolean }) {
  return (
    <details className="card">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-medium text-red-700 sm:min-h-0">{sudahTerbit ? "Batalkan nomor ini" : "Batalkan permintaan"}<span aria-hidden>▾</span></summary>
      <ActionForm action={batalkanNomor} className="mt-3 space-y-3">
        <input type="hidden" name="id" value={id} />
        <p className="text-sm text-slate-600">
          {sudahTerbit ? "Nomor tetap tercatat dengan status Batal dan tidak dipakai lagi untuk surat lain." : "Permintaan tetap tercatat dengan status Batal."}
        </p>
        <div>
          <label className="lbl" htmlFor="alasan">Alasan *</label>
          <input id="alasan" name="alasan" className="input" placeholder="mis. surat tidak jadi dikirim" required />
        </div>
        <SubmitButton className="btn-danger w-full sm:w-auto" confirm="Batalkan? Tindakan ini tidak bisa dikembalikan.">Batalkan</SubmitButton>
      </ActionForm>
    </details>
  );
}
