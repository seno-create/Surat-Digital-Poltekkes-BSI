import type { Jabatan, Unit, User } from "@prisma/client";
import { ActionForm, SubmitButton } from "@/components/client";
import { ROLE_LABEL } from "@/lib/auth";
import { buatDisposisi } from "./actions";
import { PilihPenerima, type Penerima } from "./pilih-penerima";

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

const GRUP_ROLE: Record<string, string> = { PIMPINAN: "Pimpinan", KEPALA_UNIT: "Kepala Bagian / Unit", STAF: "Staf & Dosen", ADMIN: "Admin / TU" };

export function DisposisiForm({ suratMasukId, kandidat, pimpinan = false }: { suratMasukId: string; kandidat: Kandidat[]; pimpinan?: boolean }) {
  // Hanya data yang perlu ditampilkan yang dikirim ke browser
  const daftar: Penerima[] = kandidat.map((k) => ({
    id: k.id,
    nama: k.nama,
    ket: [k.jabatan?.nama ?? ROLE_LABEL[k.role], k.unit?.nama].filter(Boolean).join(" · "),
    grup: k.role === "PIMPINAN" ? "Pimpinan" : k.unit ? k.unit.nama : GRUP_ROLE[k.role],
    adaWa: !!k.noHp,
  }));
  const urutan = (g: string) => (g === "Pimpinan" ? 0 : g === GRUP_ROLE.KEPALA_UNIT ? 2 : g === GRUP_ROLE.STAF ? 3 : 1);
  daftar.sort((a, b) => urutan(a.grup) - urutan(b.grup) || a.grup.localeCompare(b.grup) || a.nama.localeCompare(b.nama));
  // Kelompok kecil (≤ 25 orang) langsung terbuka; kelompok besar dibuka saat diketuk atau dicari
  const ukuran = new Map<string, number>();
  daftar.forEach((d) => ukuran.set(d.grup, (ukuran.get(d.grup) ?? 0) + 1));
  const grupAwal = [...ukuran].filter(([, n]) => n <= 25).map(([g]) => g);
  return (
    <ActionForm action={buatDisposisi} className="space-y-4">
      <input type="hidden" name="suratMasukId" value={suratMasukId} />
      <div>
        <p className="lbl">Diteruskan kepada *</p>
        <PilihPenerima daftar={daftar} grupAwal={grupAwal} />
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
