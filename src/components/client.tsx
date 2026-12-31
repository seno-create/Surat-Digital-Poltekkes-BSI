"use client";

import { signOut } from "next-auth/react";
import { useFormStatus } from "react-dom";
import { useActionState, useEffect, useRef } from "react";
import { unstable_rethrow } from "next/navigation";
import { WaButton } from "./ui";

export function SubmitButton({
  children,
  className = "btn-primary",
  confirm,
  name,
  value,
}: {
  children: React.ReactNode;
  className?: string;
  confirm?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) {
          e.preventDefault();
          return;
        }
        // Kirim nilai tombol lewat input tersembunyi agar selalu ikut di FormData
        const form = e.currentTarget.form;
        if (name && form) {
          let h = form.querySelector<HTMLInputElement>(`input[data-submitter="${name}"]`);
          if (!h) {
            h = document.createElement("input");
            h.type = "hidden";
            h.name = name;
            h.dataset.submitter = name;
            form.appendChild(h);
          }
          h.value = value ?? "";
        }
      }}
    >
      {pending ? "Memproses..." : children}
    </button>
  );
}

export function LogoutButton() {
  return (
    <button className="-mx-1 rounded px-1 py-2 text-sm text-brand-100 hover:text-white lg:py-0.5 lg:text-xs" onClick={() => signOut({ callbackUrl: "/login" })}>
      Keluar
    </button>
  );
}

export function PrintButton({ label = "Cetak / Simpan PDF" }: { label?: string }) {
  return (
    <button type="button" className="btn-primary no-print" onClick={() => window.print()}>
      {label}
    </button>
  );
}

/** wa: tautan WhatsApp yang ditampilkan setelah aksi berhasil (kirim manual). */
export type FormState = { error?: string; ok?: string; wa?: { label: string; href: string; adaNomor: boolean }[] } | undefined;

/** Form dengan server action yang mengembalikan pesan error/sukses. */
export function ActionForm({
  action,
  children,
  className,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
}) {
  // Bila request gagal (mis. file terlalu besar ditolak server, atau koneksi putus),
  // tampilkan pesan di form alih-alih membuat seluruh halaman "Application error".
  // React mengosongkan form setiap action selesai; bila hasilnya error, isian dipertahankan.
  // Listener dipasang langsung ke DOM karena React tidak memanggil onReset untuk reset otomatis ini.
  const gagal = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const form = formRef.current;
    const tahan = (e: Event) => gagal.current && e.preventDefault();
    form?.addEventListener("reset", tahan);
    return () => form?.removeEventListener("reset", tahan);
  }, []);
  const [state, formAction] = useActionState(async (prev: FormState, fd: FormData): Promise<FormState> => {
    gagal.current = true;
    try {
      const hasil = await action(prev, fd);
      gagal.current = !!hasil?.error;
      return hasil;
    } catch (e) {
      unstable_rethrow(e); // redirect/notFound dari server tetap diteruskan
      console.error(e);
      const pesan = e instanceof Error ? e.message : String(e);
      if (/too large|payload|413|body exceeded/i.test(pesan))
        return { error: "File terlalu besar untuk diunggah (maks 4 MB). Kecilkan file atau pilih file lain, lalu simpan lagi." };
      return { error: "Gagal menyimpan. Periksa koneksi internet lalu coba lagi. Bila tetap gagal, hubungi admin." };
    }
  }, undefined);
  return (
    <form action={formAction} className={className} ref={formRef}>
      {state?.error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>
      )}
      {state?.ok && (
        <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {state.ok}
          {!!state.wa?.length && (
            <div className="mt-2 border-t border-emerald-200 pt-2">
              <p className="mb-2 text-emerald-800">Kirim pemberitahuan lewat WhatsApp:</p>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {state.wa.map((w) => (
                  <WaButton key={w.href} href={w.href} adaNomor={w.adaNomor}>
                    {w.label}
                    {!w.adaNomor && <span className="text-[11px] font-normal opacity-90">(pilih kontak)</span>}
                  </WaButton>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {children}
    </form>
  );
}
