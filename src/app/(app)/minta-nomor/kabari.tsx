"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { WaButton } from "@/components/ui";

/** Ajakan mengabari Admin/TU, muncul sekali tepat setelah permintaan dikirim. */
export function KabariAdmin({ nama, href }: { nama: string; href: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="kabari-judul"
      onClose={() => router.replace(path, { scroll: false })}
      className="mx-0 mt-auto mb-0 w-full max-w-none rounded-t-2xl bg-white p-5 text-slate-800 shadow-2xl backdrop:bg-slate-900/50 sm:m-auto sm:max-w-md sm:rounded-2xl"
    >
      <p className="text-sm font-medium text-emerald-700">✓ Permintaan tersimpan</p>
      <h2 id="kabari-judul" className="mt-1 text-xl leading-tight font-bold">Satu langkah lagi: kabari Admin/TU</h2>
      <p className="mt-2 text-sm text-slate-600">WhatsApp ke {nama} akan terbuka dengan pesan yang sudah terisi. Tekan <b>kirim</b> di WhatsApp supaya permintaan Anda segera diperiksa.</p>
      <div className="mt-4 grid gap-2 pb-safe" onClick={(e) => (e.target as HTMLElement).closest("a") && setTimeout(() => ref.current?.close(), 300)}>
        <WaButton href={href}>Kabari lewat WhatsApp</WaButton>
        <button type="button" className="btn-secondary" onClick={() => ref.current?.close()}>Nanti saja</button>
      </div>
    </dialog>
  );
}
