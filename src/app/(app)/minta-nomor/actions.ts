"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { StatusSuratKeluar } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { BATAS_ARSIP_HARI_KERJA, formatNomorSurat, nextCounter, STATUS_TERBIT, tambahHariKerja } from "@/lib/nomor";
import { parseDate, str, strOrNull, todayJakarta } from "@/lib/format";
import { driveConfigured, uploadToDrive, validateUpload } from "@/lib/drive";
import type { FormState } from "@/components/client";
import { bisaArsipkan } from "./data";

async function log(id: string, userId: string, status: StatusSuratKeluar, catatan: string) {
  await prisma.suratKeluarLog.create({ data: { suratKeluarId: id, userId, status, catatan } });
}

function segarkan(id: string) {
  revalidatePath("/minta-nomor");
  revalidatePath(`/minta-nomor/${id}`);
  revalidatePath(`/surat-keluar/${id}`);
}

/** Tanggal surat wajar: tahun lalu s.d. tahun depan (mencegah salah ketik tahun). */
function bacaTanggal(fd: FormData) {
  const d = parseDate(fd.get("tanggalSurat"));
  return d && Math.abs(d.getUTCFullYear() - todayJakarta().getUTCFullYear()) <= 1 ? d : null;
}

export async function simpanPermintaan(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = strOrNull(fd.get("id"));
  const tanggalSurat = bacaTanggal(fd);
  const d = {
    tujuan: str(fd.get("tujuan")),
    perihal: str(fd.get("perihal")),
    jenisSuratId: str(fd.get("jenisSuratId")),
    unitId: str(fd.get("unitId")),
  };
  if (!tanggalSurat) return { error: "Tanggal surat belum diisi atau tahunnya tidak wajar." };
  if (!d.tujuan || !d.perihal || !d.jenisSuratId || !d.unitId) return { error: "Tujuan, perihal, jenis surat, dan unit wajib diisi." };

  let suratId = id;
  if (id) {
    const lama = await prisma.suratKeluar.findUnique({ where: { id } });
    if (!lama?.mintaNomor) return { error: "Permintaan tidak ditemukan." };
    if (lama.createdById !== user.id && user.role !== "ADMIN") return { error: "Hanya peminta nomor yang dapat mengubah." };
    const n = await prisma.suratKeluar.updateMany({
      where: { id, status: { in: ["MENUNGGU_NOMOR", "REVISI"] } },
      data: { ...d, tanggalSurat, status: "MENUNGGU_NOMOR", catatanVerifikasi: null },
    });
    if (!n.count) return { error: "Nomor sudah terbit atau permintaan sudah dibatalkan, jadi tidak dapat diubah." };
    await log(id, user.id, "MENUNGGU_NOMOR", "Permintaan diperbaiki");
    await audit(user.id, "UPDATE", "SuratKeluar", id, { mintaNomor: true });
  } else {
    const s = await prisma.suratKeluar.create({
      data: { ...d, tanggalSurat, isi: "", mintaNomor: true, status: "MENUNGGU_NOMOR", createdById: user.id },
    });
    suratId = s.id;
    await log(s.id, user.id, "MENUNGGU_NOMOR", "Nomor diminta");
    await audit(user.id, "MINTA_NOMOR", "SuratKeluar", s.id, { perihal: d.perihal });
  }
  segarkan(suratId!);
  redirect(`/minta-nomor/${suratId}${user.role === "ADMIN" ? "" : "?kabari=1"}`);
}

/** Admin/TU: terbitkan nomor atau kembalikan ke peminta. */
export async function periksaPermintaan(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser(["ADMIN"]);
  const id = str(fd.get("id"));
  const catatan = strOrNull(fd.get("catatan"));

  if (str(fd.get("keputusan")) === "kembalikan") {
    if (!catatan) return { error: "Tulis dulu apa yang perlu diperbaiki." };
    const n = await prisma.suratKeluar.updateMany({ where: { id, mintaNomor: true, status: "MENUNGGU_NOMOR" }, data: { status: "REVISI", catatanVerifikasi: catatan } });
    if (!n.count) return { error: "Permintaan ini sudah diproses." };
    await log(id, user.id, "REVISI", catatan);
    await audit(user.id, "REVISI", "SuratKeluar", id, { mintaNomor: true });
    segarkan(id);
    return undefined;
  }

  const tanggalSurat = bacaTanggal(fd);
  if (!tanggalSurat) return { error: "Tanggal surat belum diisi atau tahunnya tidak wajar." };
  const [jenis, unit] = await Promise.all([
    prisma.jenisSurat.findUnique({ where: { id: str(fd.get("jenisSuratId")) } }),
    prisma.unit.findUnique({ where: { id: str(fd.get("unitId")) } }),
  ]);
  if (!jenis || !unit) return { error: "Pilih jenis surat dan unit." };
  const tahun = tanggalSurat.getUTCFullYear();

  const nomorSurat = await prisma.$transaction(async (tx) => {
    // Kunci baris lebih dulu, sehingga ketukan ganda tidak menghabiskan dua nomor
    const n = await tx.suratKeluar.updateMany({
      where: { id, mintaNomor: true, status: "MENUNGGU_NOMOR" },
      data: { status: "NOMOR_TERBIT", tanggalSurat, jenisSuratId: jenis.id, klasifikasiId: strOrNull(fd.get("klasifikasiId")), unitId: unit.id, verifikatorId: user.id, catatanVerifikasi: catatan, batasArsip: tambahHariKerja(todayJakarta(), BATAS_ARSIP_HARI_KERJA) },
    });
    if (!n.count) return null;
    const urut = await nextCounter(tx, `SK-${tahun}`);
    const nomor = formatNomorSurat({ urut, jenis: jenis.kode, tanggal: tanggalSurat });
    await tx.suratKeluar.update({ where: { id }, data: { tahun, noUrut: urut, nomorSurat: nomor } });
    return nomor;
  });
  if (!nomorSurat) return { error: "Permintaan ini sudah diproses." };
  await log(id, user.id, "NOMOR_TERBIT", `Nomor terbit: ${nomorSurat}${catatan ? ". " + catatan : ""}`);
  await audit(user.id, "TERBITKAN_NOMOR", "SuratKeluar", id, { nomorSurat });
  segarkan(id);
  return undefined;
}

export async function arsipkan(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = str(fd.get("id"));
  const s = await prisma.suratKeluar.findUnique({ where: { id } });
  if (!s?.mintaNomor || !bisaArsipkan(user, s)) return { error: "Anda tidak dapat mengunggah arsip surat ini." };
  if (s.status !== "NOMOR_TERBIT" && s.status !== "SELESAI") return { error: "Nomor surat belum terbit atau sudah dibatalkan." };
  const file = fd.get("file") as File | null;
  if (!file || file.size === 0) return { error: "Pilih file scan surat yang sudah ditandatangani." };
  const fileErr = validateUpload(file);
  if (fileErr) return { error: fileErr };
  if (!driveConfigured()) return { error: "Google Drive belum dikonfigurasi. Hubungi Admin/TU." };
  let up;
  try {
    up = await uploadToDrive(file, "Surat Keluar", s.tanggalSurat ?? todayJakarta(), `${(s.nomorSurat ?? s.id).replace(/\//g, "-")} ${s.perihal.slice(0, 60)}`);
  } catch (e) {
    console.error(e);
    return { error: "Gagal mengunggah ke Google Drive. Coba lagi." };
  }
  const n = await prisma.suratKeluar.updateMany({ where: { id, status: { in: ["NOMOR_TERBIT", "SELESAI"] } }, data: { status: "SELESAI", ...up } });
  if (!n.count) return { error: "Nomor surat ini sudah dibatalkan." };
  await log(id, user.id, "SELESAI", s.status === "SELESAI" ? "Scan surat diganti" : "Scan surat bertanda tangan diarsipkan");
  await audit(user.id, "ARSIPKAN", "SuratKeluar", id, { nomorSurat: s.nomorSurat });
  segarkan(id);
  return { ok: "Scan tersimpan di arsip." };
}

/** Batalkan permintaan (peminta, sebelum nomor terbit) atau nomor (Admin/TU, juga surat berkonsep di aplikasi). */
export async function batalkanNomor(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = str(fd.get("id"));
  const alasan = str(fd.get("alasan"));
  const s = await prisma.suratKeluar.findUnique({ where: { id } });
  if (!s) return { error: "Surat tidak ditemukan." };
  const belumTerbit = s.mintaNomor && ["MENUNGGU_NOMOR", "REVISI"].includes(s.status);
  const boleh = user.role === "ADMIN" ? belumTerbit || STATUS_TERBIT.includes(s.status) : belumTerbit && s.createdById === user.id;
  if (!boleh) return { error: "Surat ini tidak dapat dibatalkan. Bila nomor sudah terbit, hubungi Admin/TU." };
  if (!alasan) return { error: "Alasan pembatalan wajib diisi." };
  const n = await prisma.suratKeluar.updateMany({ where: { id, status: s.status }, data: { status: "BATAL", catatanVerifikasi: alasan } });
  if (!n.count) return { error: "Status surat baru saja berubah. Muat ulang halaman." };
  await log(id, user.id, "BATAL", alasan);
  await audit(user.id, "BATALKAN", "SuratKeluar", id, { nomorSurat: s.nomorSurat });
  segarkan(id);
  return undefined;
}

/** Admin/TU: samakan penghitung dengan nomor terakhir di buku agenda. */
export async function aturNomorTerakhir(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser(["ADMIN"]);
  const tahun = Number(str(fd.get("tahun")));
  const teks = str(fd.get("nilai"));
  const nilai = Number(teks);
  const kini = todayJakarta().getUTCFullYear();
  if (![kini, kini + 1].includes(tahun)) return { error: "Tahun tidak valid." };
  if (!/^\d{1,5}$/.test(teks)) return { error: "Isi dengan angka, mis. 125." };
  const maks = (await prisma.suratKeluar.aggregate({ where: { tahun }, _max: { noUrut: true } }))._max.noUrut ?? 0;
  if (nilai < maks) return { error: `Nomor ${maks} sudah terbit di aplikasi, jadi angka tidak boleh lebih kecil dari itu.` };
  const key = `SK-${tahun}`;
  await prisma.counter.upsert({ where: { key }, create: { key, value: nilai }, update: { value: nilai } });
  await audit(user.id, "ATUR_NOMOR_TERAKHIR", "Counter", key, { nilai });
  revalidatePath("/minta-nomor");
  return { ok: `Nomor berikutnya untuk ${tahun}: ${String(nilai + 1).padStart(3, "0")}.` };
}
