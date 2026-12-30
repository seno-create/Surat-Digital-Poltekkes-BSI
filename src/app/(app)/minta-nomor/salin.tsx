"use client";

import { useState } from "react";

export function SalinNomor({ nomor }: { nomor: string }) {
  const [teks, setTeks] = useState("Salin nomor");
  return (
    <button
      type="button"
      className="btn-primary w-full sm:w-auto"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(nomor);
          setTeks("Tersalin ✓");
        } catch {
          setTeks("Tekan lama nomor untuk menyalin");
        }
        setTimeout(() => setTeks("Salin nomor"), 2500);
      }}
    >
      {teks}
    </button>
  );
}
