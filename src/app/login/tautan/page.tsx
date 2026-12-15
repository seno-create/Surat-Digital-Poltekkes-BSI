import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { periksaToken } from "@/lib/tautan";
import { MasukOtomatis } from "./masuk";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  const { k } = await searchParams;
  const cek = await periksaToken(k);
  // Sudah masuk sebagai pemilik link (mis. link diketuk lagi): langsung buka suratnya
  const sesi = await getServerSession(authOptions);
  const pemilik = "error" in cek ? ("pemilik" in cek ? cek.pemilik : null) : cek.user.id;
  if (pemilik && sesi?.user?.id === pemilik) redirect(cek.tujuan ?? "/");
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-brand-800 to-brand-600 p-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 text-center shadow-xl sm:p-8">
        <Logo size={80} className="mx-auto mb-3 shadow-sm" />
        <h1 className="text-lg font-bold text-brand-800">Sistem Persuratan Dinas</h1>
        {"error" in cek ? (
          <>
            <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{cek.error}</p>
            <Link href={"tujuan" in cek && cek.tujuan ? `/login?callbackUrl=${encodeURIComponent(cek.tujuan)}` : "/login"} className="btn-primary mt-5 w-full">Masuk dengan username &amp; password</Link>
          </>
        ) : (
          <MasukOtomatis token={k!} nama={cek.user.nama} tujuan={cek.tujuan} />
        )}
      </div>
    </main>
  );
}
