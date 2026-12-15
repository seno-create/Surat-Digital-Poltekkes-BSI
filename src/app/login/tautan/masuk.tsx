"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useEffect, useRef, useState } from "react";

/** Login otomatis dengan token link WhatsApp, lalu buka halaman tujuan. */
export function MasukOtomatis({ token, nama, tujuan }: { token: string; nama: string; tujuan: string }) {
  const [gagal, setGagal] = useState(false);
  const jalan = useRef(false);
  useEffect(() => {
    if (jalan.current) return;
    jalan.current = true;
    signIn("tautan", { token, redirect: false }).then((res) => {
      if (res?.ok) window.location.replace(tujuan);
      else setGagal(true);
    });
  }, [token, tujuan]);

  if (gagal)
    return (
      <>
        <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Link tidak bisa dipakai (mungkin sudah pernah dipakai). Silakan masuk dengan username dan password.
        </p>
        <Link href={`/login?callbackUrl=${encodeURIComponent(tujuan)}`} className="btn-primary mt-5 w-full">Masuk dengan username &amp; password</Link>
      </>
    );
  return (
    <div className="mt-5 flex flex-col items-center gap-3 text-sm text-slate-600">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" aria-hidden />
      <p>Masuk sebagai <b className="text-slate-800">{nama}</b>…</p>
    </div>
  );
}
