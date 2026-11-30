import Link from "next/link";
import { label } from "@/lib/format";

const WARNA: Record<string, string> = {
  BIASA: "bg-slate-100 text-slate-700",
  PENTING: "bg-amber-100 text-amber-800",
  SEGERA: "bg-orange-100 text-orange-800",
  RAHASIA: "bg-red-100 text-red-800",
  BARU: "bg-sky-100 text-sky-800",
  DIDISPOSISI: "bg-indigo-100 text-indigo-800",
  SELESAI: "bg-emerald-100 text-emerald-800",
  DIARSIPKAN: "bg-slate-200 text-slate-700",
  BELUM_DIBACA: "bg-red-100 text-red-800",
  DIBACA: "bg-sky-100 text-sky-800",
  DIPROSES: "bg-amber-100 text-amber-800",
  DRAFT: "bg-slate-100 text-slate-700",
  MENUNGGU_VERIFIKASI: "bg-amber-100 text-amber-800",
  REVISI: "bg-orange-100 text-orange-800",
  DISETUJUI: "bg-emerald-100 text-emerald-800",
  DITOLAK: "bg-red-100 text-red-800",
  TERKIRIM: "bg-indigo-100 text-indigo-800",
};

export function Badge({ value }: { value: string }) {
  return <span className={`badge ${WARNA[value] ?? "bg-slate-100"}`}>{label(value)}</span>;
}

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <h1 className="page-title min-w-0">{title}</h1>
      {children && <div className="flex flex-wrap gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:basis-[40%] [&>form>button]:w-full">{children}</div>}
    </div>
  );
}

export function Pagination({
  page,
  total,
  perPage,
  params,
}: {
  page: number;
  total: number;
  perPage: number;
  params: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const href = (p: number) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v && k !== "page" && sp.set(k, v));
    sp.set("page", String(p));
    return `?${sp.toString()}`;
  };
  return (
    <div className="mt-4 flex flex-col-reverse items-center gap-3 text-sm text-slate-600 sm:flex-row sm:justify-between">
      <span className="text-center">
        Total {total} data · Halaman {page} dari {pages}
      </span>
      <div className="flex w-full gap-2 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">
        {page > 1 && <Link className="btn-secondary" href={href(page - 1)}>‹ Sebelumnya</Link>}
        {page < pages && <Link className="btn-secondary" href={href(page + 1)}>Berikutnya ›</Link>}
      </div>
    </div>
  );
}

export function Field({ label: l, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{l}</dt>
      <dd className="mt-0.5 text-sm break-words text-slate-800">{children}</dd>
    </div>
  );
}

export function Empty({ text = "Belum ada data." }: { text?: string }) {
  return <p className="py-8 text-center text-sm text-slate-500">{text}</p>;
}

/** Logo instansi. Berbentuk lingkaran dengan latar putih agar terlihat di latar gelap. */
export function Logo({ size = 36, className = "" }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo.png"
      alt="Logo Poltekkes Bhakti Setya Indonesia"
      width={size}
      height={size}
      className={`shrink-0 rounded-full bg-white ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/** Kop surat dengan logo, untuk halaman cetak. */
export function Kop({ judulClass = "text-base", alamatClass = "" }: { judulClass?: string; alamatClass?: string }) {
  return (
    <div className="flex items-center gap-3 border-b-4 border-double border-black pb-2 sm:gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Logo" className="h-14 w-14 shrink-0 sm:h-20 sm:w-20 print:h-20 print:w-20" />
      <div className="min-w-0 flex-1 text-center">
        <p className={`font-bold uppercase ${judulClass}`}>{process.env.INSTANSI_NAMA || "Politeknik Kesehatan"}</p>
        <p className={alamatClass}>{process.env.INSTANSI_ALAMAT || ""}</p>
      </div>
      <div className="hidden w-20 shrink-0 sm:block print:block" />
    </div>
  );
}
