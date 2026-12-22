"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoutButton } from "./client";
import { Logo } from "./ui";

export type NavItem = { href: string; label: string; badge?: number };
export type NavGroup = { title?: string; items: NavItem[] };

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

export function Nav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  return (
    <nav className="space-y-5">
      {groups.map((g, i) => (
        <div key={i}>
          {g.title && <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-brand-100/70">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const active = isActive(path, it.href);
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    className={`flex items-center justify-between rounded-md px-3 py-2.5 text-[15px] lg:py-1.5 lg:text-sm ${
                      active ? "bg-white/15 font-medium text-white" : "text-brand-50 hover:bg-white/10"
                    }`}
                  >
                    {it.label}
                    {!!it.badge && (
                      <span className="rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white">{it.badge}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function UserBox({ name, role, versi }: { name: string; role: string; versi: string }) {
  return (
    <div className="border-t border-white/10 px-3 pt-3">
      <p className="truncate text-sm font-medium">{name}</p>
      <p className="mb-1 text-xs text-brand-100/80">{role}</p>
      <LogoutButton />
      <p className="mt-1 text-[11px] text-brand-100/80">Versi {versi}</p>
    </div>
  );
}

/** Sidebar tetap untuk layar besar (≥1024px). */
export function Sidebar({ groups, name, role, instansi, versi }: { groups: NavGroup[]; name: string; role: string; instansi: string; versi: string }) {
  return (
    <aside className="no-print sticky top-0 hidden h-screen w-60 shrink-0 flex-col glass-dark border-r border-white/10 px-3 py-5 text-white lg:flex">
      <div className="mb-6 flex items-center gap-2.5 px-2">
        <Logo size={44} />
        <div className="min-w-0">
          <p className="text-sm font-bold leading-tight">Persuratan Dinas</p>
          <p className="text-xs leading-snug text-brand-100/80">{instansi}</p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        <Nav groups={groups} />
      </div>
      <div className="mt-4">
        <UserBox name={name} role={role} versi={versi} />
      </div>
    </aside>
  );
}

const IKON: Record<string, React.ReactNode> = {
  "/": <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  "/surat-masuk": <path d="M3 7l9 6 9-6M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />,
  "/disposisi": <path d="M9 5h10M9 12h10M9 19h10M4 5h.01M4 12h.01M4 19h.01" />,
  "/surat-keluar": <path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
};

function Ikon({ k }: { k: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {IKON[k]}
    </svg>
  );
}

/** Header atas + menu laci + navigasi bawah untuk HP dan tablet (<1024px). */
export function MobileNav({ groups, name, role, instansi, versi }: { groups: NavGroup[]; name: string; role: string; instansi: string; versi: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const semua = groups.flatMap((g) => g.items);
  const utama = ["/", "/surat-masuk", "/disposisi", "/surat-keluar"]
    .map((h) => semua.find((i) => i.href === h))
    .filter((i): i is NavItem => !!i);
  const pendek: Record<string, string> = { "/": "Beranda", "/disposisi": "Disposisi" };
  const totalBadge = semua.reduce((n, i) => n + (i.badge ?? 0), 0);
  const halaman = [...semua].reverse().find((i) => isActive(path, i.href));

  return (
    <>
      <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 glass-dark border-b border-white/10 px-3 text-white shadow-lg shadow-black/10 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="relative -ml-1 flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
          aria-label="Buka menu"
        >
          <Ikon k="menu" />
          {totalBadge > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-brand-800" />}
        </button>
        <Logo size={34} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-tight">{halaman?.label ?? "Persuratan Dinas"}</p>
          <p className="truncate text-[11px] text-brand-100/80">{instansi}</p>
        </div>
      </header>

      {/* Laci menu */}
      <div className={`no-print fixed inset-0 z-40 lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
        <div className={`absolute inset-0 bg-slate-900/30 backdrop-blur-[2px] transition-opacity ${open ? "opacity-100" : "opacity-0"}`} onClick={() => setOpen(false)} />
        <aside
          className={`absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col glass-dark px-3 pt-4 text-white shadow-xl transition-transform duration-200 pb-safe ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="mb-4 flex items-start justify-between gap-2 px-2">
            <Logo size={44} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold leading-tight">Persuratan Dinas</p>
              <p className="text-xs text-brand-100/80">{instansi}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="-mr-2 -mt-1 flex h-10 w-10 items-center justify-center rounded-lg text-xl hover:bg-white/10" aria-label="Tutup menu">
              ✕
            </button>
          </div>
          <div className="flex-1 overflow-y-auto pb-4">
            <Nav groups={groups} />
          </div>
          <div className="pb-4">
            <UserBox name={name} role={role} versi={versi} />
          </div>
        </aside>
      </div>

      {/* Navigasi bawah */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-white/70 glass-bar shadow-[0_-6px_20px_-12px_rgb(10_74_60/0.25)] pb-safe lg:hidden">
        <ul className="grid grid-cols-5">
          {utama.map((it) => {
            const active = isActive(path, it.href);
            return (
              <li key={it.href}>
                <Link href={it.href} className={`relative flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] ${active ? "font-semibold text-brand-700" : "text-slate-500"}`}>
                  <Ikon k={it.href} />
                  <span className="truncate">{pendek[it.href] ?? it.label}</span>
                  {!!it.badge && (
                    <span className="absolute left-1/2 top-1.5 ml-2 rounded-full bg-red-500 px-1.5 text-[10px] font-semibold leading-4 text-white">{it.badge}</span>
                  )}
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setOpen(true)} className="flex h-16 w-full flex-col items-center justify-center gap-0.5 text-[11px] text-slate-500">
              <Ikon k="menu" />
              <span>Menu</span>
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
