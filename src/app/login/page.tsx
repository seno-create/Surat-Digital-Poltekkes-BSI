import { LoginForm } from "./login-form";
import { Logo } from "@/components/ui";
import { NAMA_INSTANSI } from "@/lib/instansi";
import { VERSI_APLIKASI } from "@/lib/changelog";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-brand-800 to-brand-600 p-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl sm:p-8">
        <Logo size={96} className="mx-auto mb-3 shadow-sm" />
        <h1 className="text-center text-lg font-bold text-brand-800">Sistem Persuratan Dinas</h1>
        <p className="mb-6 text-center text-sm text-slate-500">
          {NAMA_INSTANSI}
        </p>
        <LoginForm />
      </div>
      <div className="mt-5 max-w-sm text-center text-xs leading-relaxed text-white/85">
        <p>Dibuat oleh <span className="whitespace-nowrap font-semibold text-white">Muhammad Senoaji Wibowo</span></p>
        <a href="mailto:seno@poltekkes-bsi.ac.id" className="underline decoration-white/40 underline-offset-2 hover:text-white">seno@poltekkes-bsi.ac.id</a>
        <p className="mt-1">Versi {VERSI_APLIKASI}</p>
      </div>
    </main>
  );
}
