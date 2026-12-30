import Link from "next/link";
import { label } from "@/lib/format";
import { BARIS_ALAMAT, NAMA_INSTANSI } from "@/lib/instansi";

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
  MENUNGGU_NOMOR: "bg-amber-100 text-amber-800",
  NOMOR_TERBIT: "bg-sky-100 text-sky-800",
  BATAL: "bg-slate-200 text-slate-600",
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
        <p className={`font-bold uppercase leading-tight ${judulClass}`}>{NAMA_INSTANSI}</p>
        <div className={`mt-0.5 text-[11px] leading-snug sm:text-[12px] print:text-[12px] ${alamatClass}`}>
          {BARIS_ALAMAT.map((b) => <p key={b}>{b}</p>)}
        </div>
      </div>
      <div className="hidden w-20 shrink-0 sm:block print:block" />
    </div>
  );
}

function IkonWa({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.06c-.24.68-1.43 1.33-1.97 1.38-.5.05-1.13.07-1.83-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.27-.29.58-.36.78-.36h.56c.18 0 .42-.07.66.5.24.58.82 2.01.89 2.16.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.5-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.41.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
    </svg>
  );
}

/** Tombol buka WhatsApp dengan pesan terisi (kirim manual). */
export function WaButton({ href, children, small, adaNomor = true }: { href: string; children: React.ReactNode; small?: boolean; adaNomor?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={adaNomor ? "Buka WhatsApp dengan pesan terisi" : "Nomor WA penerima belum diisi. WhatsApp akan meminta memilih kontak."}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#25D366] font-medium text-white transition hover:bg-[#1ebe5b] active:bg-[#18a84f] sm:rounded-md ${
        small ? "min-h-9 px-3 py-1 text-xs sm:min-h-0 sm:px-2.5" : "min-h-11 px-4 py-2 text-sm sm:min-h-0 sm:px-3.5"
      }`}
    >
      <IkonWa />
      {children}
    </a>
  );
}
