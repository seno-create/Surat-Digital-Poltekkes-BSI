"use client";

import { useState } from "react";

type Opsi = { id: string; label: string; dari: string; sampai: string };

/** Pilihan periode cepat + tanggal kustom. Mengubah tanggal otomatis memilih "Pilih tanggal". */
export function PeriodeFields({ opsi, preset, dari, sampai }: { opsi: Opsi[]; preset: string; dari: string; sampai: string }) {
  const [p, setP] = useState(preset);
  const [d, setD] = useState(dari);
  const [s, setS] = useState(sampai);
  return (
    <>
      <div className="col-span-2 sm:col-span-1">
        <label className="lbl" htmlFor="preset">Periode</label>
        <select
          id="preset"
          name="preset"
          className="input"
          value={p}
          onChange={(e) => {
            setP(e.target.value);
            const o = opsi.find((x) => x.id === e.target.value);
            if (o) {
              setD(o.dari);
              setS(o.sampai);
            }
          }}
        >
          {opsi.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
          <option value="kustom">Pilih tanggal…</option>
        </select>
      </div>
      <div>
        <label className="lbl" htmlFor="dari">Dari</label>
        <input id="dari" type="date" name="dari" className="input" value={d} onChange={(e) => { setD(e.target.value); setP("kustom"); }} />
      </div>
      <div>
        <label className="lbl" htmlFor="sampai">Sampai</label>
        <input id="sampai" type="date" name="sampai" className="input" value={s} onChange={(e) => { setS(e.target.value); setP("kustom"); }} />
      </div>
    </>
  );
}
