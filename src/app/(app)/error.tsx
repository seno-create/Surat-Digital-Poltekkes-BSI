"use client";

import { useEffect } from "react";

/** Jaring pengaman: tampilkan pesan ramah (dengan tombol coba lagi) bila terjadi error tak terduga. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="card mx-auto mt-6 max-w-md text-center">
      <h2 className="text-lg font-semibold">Terjadi kendala</h2>
      <p className="mt-2 text-sm text-slate-600">
        Halaman ini gagal dimuat. Data yang sudah tersimpan tidak hilang. Silakan coba lagi.
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-slate-400">Kode: {error.digest}</p>}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <button type="button" className="btn-primary" onClick={() => reset()}>Coba lagi</button>
        <a href="/" className="btn-secondary">Ke Dashboard</a>
      </div>
    </div>
  );
}
