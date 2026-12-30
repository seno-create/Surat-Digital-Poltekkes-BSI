import localFont from "next/font/local";
import { KOP_SURAT as K } from "@/lib/kop-surat";

// Font disertakan agar kop tampak sama di semua HP dan komputer.
const sans = localFont({
  src: [
    { path: "../app/fonts/KopSans-Bold.woff2", weight: "700", style: "normal" },
    { path: "../app/fonts/KopSans-BoldItalic.woff2", weight: "700", style: "italic" },
  ],
  display: "block",
});
const humanis = localFont({ src: "../app/fonts/KopHumanis-Bold.woff2", weight: "700", display: "block" });

const BIRU = "#3f5fb5";
const EMAS = "#b8972f";

/** Satu baris teks kop; `lebar` merapatkan huruf secara horizontal seperti di kertas kop asli. */
function Baris({ x, y, ukuran, lebar, warna = BIRU, tengah, humanist, children }: {
  x: number; y: number; ukuran: number; lebar: number; warna?: string; tengah?: boolean; humanist?: boolean; children: string;
}) {
  return (
    <text
      transform={`translate(${x} ${y}) scale(${lebar} 1)`}
      fontSize={ukuran}
      fill={warna}
      textAnchor={tengah ? "middle" : "start"}
      style={{ ...(humanist ? humanis : sans).style, fontWeight: 700 }}
    >
      {children}
    </text>
  );
}

/** Kepala surat. HP: tersusun ulang agar terbaca; layar lebar dan cetak: sama dengan kertas kop (koordinat A4 300 dpi). */
export function KepalaSurat() {
  return (
    <>
      <div className={`px-4 pt-4 sm:hidden print:hidden ${sans.className}`} style={{ color: BIRU }}>
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/kop/logo.svg" alt="Logo" className="h-16 w-16 shrink-0" />
          <div className="min-w-0 flex-1 text-center leading-tight">
            <p className="text-[11px]" style={{ color: EMAS }}>{K.yayasan}</p>
            <p className="mt-0.5 text-[15px]">{K.nama}</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/kop/akreditasi.svg" alt={K.akreditasi} className="h-16 shrink-0" />
        </div>
        <div className="mt-2 space-y-0.5 text-center text-[11px] leading-snug">
          <p>{K.sk}</p>
          {K.alamat.map((a) => <p key={a}>{a.split(" - ").map((b) => <span key={b} className="block">{b}</span>)}</p>)}
        </div>
        <div className="mt-2.5 h-[5px] border-b-[3px] border-t" style={{ borderColor: EMAS }} />
      </div>
      <svg viewBox="0 0 2480 585" className="hidden w-full sm:block print:block" role="img" aria-label={`Kop surat ${K.nama}`}>
        <image href="/kop/logo.svg" x="80" y="169" width="339" height="340" />
        <image href="/kop/akreditasi.svg" x="2085" y="126" width="334" height="404" />
        <Baris x={1223} y={155} ukuran={64} lebar={0.754} warna={EMAS} tengah>{K.yayasan}</Baris>
        <Baris x={1233} y={245} ukuran={74} lebar={0.804} tengah>{K.nama}</Baris>
        <Baris x={1233} y={298} ukuran={42} lebar={0.978} tengah humanist>{K.sk}</Baris>
        {K.alamat.map((a, i) => <Baris key={a} x={469} y={371 + i * 44} ukuran={39} lebar={0.802}>{a}</Baris>)}
        <rect x="45" y="549" width="2390" height="4" fill={EMAS} />
        <rect x="45" y="560" width="2390" height="7" fill={EMAS} />
      </svg>
    </>
  );
}

/** `id` harus unik per pemakaian: gradien di dalam elemen yang disembunyikan tidak tergambar. */
function Gelombang({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor="#8fa6dc" />
          <stop offset="0.35" stopColor="#7f99d6" />
          <stop offset="0.8" stopColor="#5877c4" />
          <stop offset="1" stopColor="#5877c4" />
        </linearGradient>
      </defs>
      <path fill="#cddaf3" d="M0 3222C250 3330 480 3392 800 3345S1650 3163 2080 3163C2220 3163 2350 3170 2480 3195V3508H0Z" />
      <path fill={`url(#${id})`} d="M0 3300C250 3400 480 3438 800 3387S1650 3199 2080 3199C2220 3199 2350 3206 2480 3230V3508H0Z" />
    </>
  );
}

/** Ukuran dalam piksel A4 300 dpi (lebar 2480) menjadi satuan relatif lebar lembar. */
const a4 = (px: number) => `${(px / 24.8).toFixed(3)}cqw`;

/** Kaki surat: daftar program studi di atas gelombang biru. */
export function KakiSurat() {
  return (
    <>
      <div className={`sm:hidden print:hidden ${sans.className}`} style={{ color: BIRU }}>
        <div className="px-4 text-[12px] leading-snug">
          <p className="italic">Program Studi :</p>
          <ul className="mt-1 space-y-0.5">
            {K.prodi.map((p) => <li key={p} className="flex gap-1.5"><span aria-hidden>◈</span><span>{p}</span></li>)}
          </ul>
        </div>
        <svg viewBox="0 3155 2480 353" preserveAspectRatio="none" className="mt-1 block h-12 w-full" aria-hidden><Gelombang id="kop-gelombang-hp" /></svg>
      </div>
      {/* Teks kaki surat sengaja HTML, bukan <text> SVG: Chrome menghilangkan teks SVG pada elemen
          print:fixed bila surat lebih dari satu halaman. Ukuran memakai cqw agar ikut lebar lembar. */}
      <div className={`relative hidden w-full [container-type:inline-size] sm:block print:block ${sans.className}`} style={{ color: BIRU }}>
        <svg viewBox="0 3150 2480 358" className="block w-full" aria-hidden><Gelombang id="kop-gelombang-a4" /></svg>
        <div className="absolute whitespace-nowrap leading-none" style={{ left: a4(172), top: a4(24) }}>
          <p className="origin-left italic" style={{ fontSize: a4(44), marginLeft: a4(44), transform: "scaleX(0.848)" }}>Program Studi :</p>
          {K.prodi.map((p) => (
            <div key={p} className="flex items-center" style={{ height: a4(47.5) }}>
              <svg viewBox="0 0 28 29" className="shrink-0" style={{ width: a4(28), marginRight: a4(16) }} aria-hidden>
                <path d="M14 0l14 14.5l-14 14.5l-14 -14.5z" fill={BIRU} />
                <rect x="8.5" y="9" width="11" height="11" fill="#fff" />
              </svg>
              <span className="origin-left underline" style={{ fontSize: a4(41), transform: "scaleX(0.832)", textDecorationThickness: a4(2), textUnderlineOffset: a4(5) }}>{p}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
