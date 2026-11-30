import type { Jabatan, Unit, User } from "@prisma/client";
import { ActionForm, SubmitButton } from "@/components/client";
import { ROLE_LABEL } from "@/lib/auth";
import { buatDisposisi } from "./actions";

export const INSTRUKSI = [
  "Untuk diketahui",
  "Untuk ditindaklanjuti",
  "Untuk dipelajari dan ditelaah",
  "Untuk diproses sesuai ketentuan",
  "Siapkan jawaban / konsep surat",
  "Untuk dihadiri / diwakili",
  "Koordinasikan dengan unit terkait",
  "Untuk diarsipkan",
];

type Kandidat = User & { jabatan: Jabatan | null; unit: Unit | null };

export function DisposisiForm({ suratMasukId, kandidat, pimpinan = false }: { suratMasukId: string; kandidat: Kandidat[]; pimpinan?: boolean }) {
  return (
    <ActionForm action={buatDisposisi} className="space-y-4">
      <input type="hidden" name="suratMasukId" value={suratMasukId} />
      <div>
        <p className="lbl">Diteruskan kepada *</p>
        <div className="grid max-h-72 gap-1 overflow-y-auto sm:max-h-56 rounded-md border border-slate-200 p-2 sm:grid-cols-2">
          {kandidat.map((k) => (
            <label key={k.id} className="flex items-start gap-3 rounded-md px-2 py-2 text-sm hover:bg-slate-50 sm:gap-2 sm:px-1 sm:py-1">
              <input type="checkbox" name="kepadaId" value={k.id} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600 sm:mt-1 sm:h-4 sm:w-4" />
              <span>
                {k.nama}
                <span className="block text-xs text-slate-500">
                  {k.jabatan?.nama ?? ROLE_LABEL[k.role]}
                  {k.unit ? ` · ${k.unit.nama}` : ""}
                  {!k.noHp && <span className="text-amber-600"> · no. WA belum diisi</span>}
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <p className="lbl">Instruksi *</p>
        <div className="grid gap-1 sm:grid-cols-2">
          {INSTRUKSI.map((i) => (
            <label key={i} className="flex items-center gap-3 rounded-md px-1 py-2 text-sm hover:bg-slate-50 sm:gap-2 sm:py-0.5">
              <input type="checkbox" name="instruksi" value={i} className="h-5 w-5 shrink-0 accent-brand-600 sm:h-4 sm:w-4" /> {i}
            </label>
          ))}
        </div>
        <input name="instruksiLain" className="input mt-2" placeholder="Instruksi lain (opsional)" />
      </div>
      <div>
        <label className="lbl" htmlFor="catatan">Catatan {pimpinan ? "Pimpinan" : ""} <span className="font-normal text-slate-500">(opsional)</span></label>
        <textarea id="catatan" name="catatan" rows={3} className="input" placeholder="mis. Mohon koordinasi dengan Bagian Keuangan dan laporkan hasilnya." />
        <p className="mt-1 text-xs text-slate-500">Catatan tampil di aplikasi, lembar disposisi cetak, dan pesan WhatsApp.</p>
      </div>
      <div className="sm:max-w-xs">
        <label className="lbl" htmlFor="batasWaktu">Batas Waktu</label>
        <input id="batasWaktu" type="date" name="batasWaktu" className="input" />
      </div>
      <SubmitButton className="btn-primary w-full sm:w-auto">Simpan & Kirim Disposisi</SubmitButton>
      <p className="text-xs text-slate-500">Setelah disimpan, muncul tombol WhatsApp untuk mengirim pemberitahuan ke tiap penerima.</p>
    </ActionForm>
  );
}
