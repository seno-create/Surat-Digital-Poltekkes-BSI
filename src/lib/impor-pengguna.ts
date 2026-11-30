/**
 * Impor data pegawai (nama, NIY/NIP, nomor WhatsApp, jabatan) dari Excel/CSV.
 * Hanya kolom yang dipetakan yang dibaca; kolom lain (gaji, rekening, dll.)
 * diabaikan dan tidak pernah disimpan atau dikirim ke browser.
 */
import ExcelJS from "exceljs";
import type { Peta } from "./impor-peta";
export { KOLOM_PETA, type Peta } from "./impor-peta";
import { tebakRole, type RoleImpor } from "./impor-peta";

const POLA: Record<keyof Peta, RegExp> = {
  nama: /^(nama|nama lengkap|nama pegawai|name)$/i,
  noHp: /(whats\s*app|^wa$|no\.?\s*wa|hp|handphone|telepon|telp|ponsel)/i,
  niy: /^(niy|nip|nik|nipy|nomor induk)/i,
  jabatan: /^jabatan/i,
  status: /^status/i,
};

export function tebakPeta(header: string[]): Peta {
  const cari = (k: keyof Peta) => header.findIndex((h) => POLA[k].test(h.trim()));
  return { nama: cari("nama"), noHp: cari("noHp"), niy: cari("niy"), jabatan: cari("jabatan"), status: cari("status") };
}

function teksSel(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return Number.isInteger(v) ? v.toFixed(0) : String(v);
  if (typeof v === "string") return v.trim();
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((r) => r.text).join("").trim();
    if ("text" in v) return String(v.text).trim();
    if ("result" in v) return teksSel(v.result as ExcelJS.CellValue);
  }
  return String(v).trim();
}

function parseCsv(teks: string): string[][] {
  const baris1 = teks.split(/\r?\n/)[0] ?? "";
  const pemisah = [";", "\t", ","].sort((a, b) => baris1.split(b).length - baris1.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let sel = "";
  let kutip = false;
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (kutip) {
      if (c === '"' && teks[i + 1] === '"') { sel += '"'; i++; }
      else if (c === '"') kutip = false;
      else sel += c;
    } else if (c === '"') kutip = true;
    else if (c === pemisah) { row.push(sel.trim()); sel = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && teks[i + 1] === "\n") i++;
      row.push(sel.trim()); rows.push(row); row = []; sel = "";
    } else sel += c;
  }
  if (sel || row.length) { row.push(sel.trim()); rows.push(row); }
  return rows.filter((r) => r.some((x) => x));
}

/** Baca file menjadi header + baris (semua kolom, hanya di memori server). */
export async function bacaFile(file: File): Promise<{ header: string[]; rows: string[][] }> {
  const nama = file.name.toLowerCase();
  let data: string[][];
  if (nama.endsWith(".csv") || nama.endsWith(".txt")) {
    data = parseCsv(new TextDecoder("utf-8").decode(await file.arrayBuffer()).replace(/^﻿/, ""));
  } else if (nama.endsWith(".xlsx")) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.worksheets.find((w) => w.actualRowCount > 0);
    if (!ws) throw new Error("File Excel kosong.");
    data = [];
    ws.eachRow({ includeEmpty: false }, (r) => {
      const vals: string[] = [];
      for (let c = 1; c <= ws.columnCount; c++) vals.push(teksSel(r.getCell(c).value));
      if (vals.some((v) => v)) data.push(vals);
    });
  } else {
    throw new Error("Format file harus .xlsx atau .csv. Dari Google Sheets: File → Download → Microsoft Excel (.xlsx).");
  }
  // Baris header = baris pertama yang memuat kolom "Nama"
  const iHeader = Math.max(0, data.findIndex((r) => r.some((v) => POLA.nama.test(v))));
  const header = (data[iHeader] ?? []).map((h, i) => h || `Kolom ${i + 1}`);
  return { header, rows: data.slice(iHeader + 1) };
}

/** Nama untuk pencocokan: tanpa gelar, huruf kecil. "Dr. Rina W., M.Sc., Apt" -> "rina w" */
export function kunciNama(n: string) {
  return n
    .split(",")[0]
    .replace(/\b(dr|drs|dra|ir|prof|h|hj|ns|apt|bd|ners)\.?\s+/gi, "")
    .replace(/[^a-zA-Z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function usernameDari(nama: string) {
  const kata = kunciNama(nama).split(" ").filter(Boolean);
  const dasar = (kata.slice(0, 2).join(".") || "pegawai").slice(0, 30);
  return dasar;
}

export type BarisImpor = {
  baris: number;
  nama: string;
  niy: string;
  noHp: string | null;
  noHpAsli: string;
  jabatan: string;
  role: RoleImpor;
  aksi: "perbarui" | "baru" | "lewati";
  alasan?: string;
  cocokId?: string;
  cocokNama?: string;
  cocokVia?: "NIY" | "nama";
};

export function ambilBaris(rows: string[][], peta: Peta) {
  const ambil = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
  return rows.map((r, i) => ({
    baris: i + 2,
    nama: ambil(r, peta.nama),
    niy: ambil(r, peta.niy).replace(/\s/g, ""),
    noHpAsli: ambil(r, peta.noHp),
    jabatan: ambil(r, peta.jabatan),
    status: ambil(r, peta.status),
  }));
}
