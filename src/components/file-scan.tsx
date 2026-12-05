"use client";

import { useRef, useState } from "react";

/** Batas aman ukuran file per unggahan. Vercel menolak request di atas ±4,5 MB. */
export const MAX_UPLOAD_MB = 4;
const MAX_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
/** Target ukuran foto setelah dikompres (sisakan ruang untuk isian form lain). */
const TARGET_BYTES = 3 * 1024 * 1024;

const mb = (n: number) => (n / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 });

function muatGambar(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Gambar tidak bisa dibaca")); };
    img.src = url;
  });
}

/** Perkecil foto (mis. hasil kamera HP) menjadi JPEG di bawah TARGET_BYTES. */
async function kompresFoto(file: File): Promise<File> {
  const img = await muatGambar(file);
  const nama = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  for (const [sisi, kualitas] of [[2400, 0.82], [2000, 0.75], [1600, 0.7], [1280, 0.65], [1024, 0.6]] as const) {
    const skala = Math.min(1, sisi / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * skala);
    canvas.height = Math.round(img.naturalHeight * skala);
    const ctx = canvas.getContext("2d");
    if (!ctx) break;
    ctx.fillStyle = "#fff"; // latar putih untuk PNG transparan
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", kualitas));
    if (blob && blob.size <= TARGET_BYTES) return new File([blob], nama, { type: "image/jpeg", lastModified: Date.now() });
  }
  throw new Error("Foto terlalu besar");
}

/**
 * Input file scan surat. Foto yang besar (umumnya dari kamera HP) dikecilkan otomatis
 * sebelum dikirim; PDF di atas batas ditolak dengan pesan jelas, sehingga form tidak
 * pernah mengirim request yang ditolak server (penyebab "Application error").
 */
export function FileScanInput({ name = "file", label, hint }: { name?: string; label: string; hint?: React.ReactNode }) {
  const ref = useRef<HTMLInputElement>(null);
  const [info, setInfo] = useState<{ teks: string; error?: boolean } | null>(null);
  const [proses, setProses] = useState(false);

  function ganti(file: File | null) {
    const input = ref.current;
    if (!input) return;
    const dt = new DataTransfer();
    if (file) dt.items.add(file);
    input.files = dt.files;
  }

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setInfo(null);
    if (!file) return;
    if (file.type.startsWith("image/") && (file.size > TARGET_BYTES || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
      setProses(true);
      try {
        const kecil = await kompresFoto(file);
        ganti(kecil);
        setInfo({ teks: `Foto dikecilkan otomatis: ${mb(file.size)} MB → ${mb(kecil.size)} MB.` });
      } catch {
        ganti(null);
        setInfo({ error: true, teks: `Foto ${mb(file.size)} MB tidak bisa dikecilkan. Coba foto ulang dengan resolusi lebih rendah, atau pilih file lain.` });
      } finally {
        setProses(false);
      }
      return;
    }
    if (file.size > MAX_BYTES) {
      ganti(null);
      setInfo({ error: true, teks: `File ${mb(file.size)} MB terlalu besar (maks ${MAX_UPLOAD_MB} MB). Kecilkan PDF dulu, mis. dengan fitur "compress PDF", lalu pilih lagi.` });
      return;
    }
    setInfo({ teks: `${file.name} · ${mb(file.size)} MB` });
  }

  return (
    <div>
      <label className="lbl">{label}</label>
      <input ref={ref} type="file" name={name} accept="application/pdf,image/*" className="input py-1.5" onChange={onChange} />
      {proses && <p className="mt-1 text-xs text-slate-500">Mengecilkan foto...</p>}
      {info && <p className={`mt-1 text-xs ${info.error ? "font-medium text-red-600" : "text-emerald-700"}`}>{info.teks}</p>}
      {hint}
    </div>
  );
}
