"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Sifat } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { gantiNamaDiDrive } from "@/lib/drive";
import { inputDate, label, parseDate, str, strOrNull, tgl, todayJakarta } from "@/lib/format";
import { formatNomorSurat, penghitungSetelah } from "@/lib/nomor";
import type { FormState } from "@/components/client";
import { bisaDiperbaiki } from "../../data";

const SIFAT: Sifat[] = ["BIASA", "PENTING", "SEGERA", "RAHASIA"];

/** Kesalahan yang pesannya boleh ditampilkan ke pengguna; membatalkan transaksi. */
class Tolak extends Error {}

export async function perbaikiSurat(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser(["ADMIN"]);
  const id = str(fd.get("id"));
  const alasan = str(fd.get("alasan"));
  const s = await prisma.suratKeluar.findUnique({ where: { id }, include: { jenisSurat: true, unit: true } });
  if (!s || !bisaDiperbaiki(user, s)) return { error: "Surat ini tidak dapat diperbaiki." };
  if (str(fd.get("versi")) !== s.updatedAt.toISOString()) return { error: "Surat ini baru saja diubah orang lain. Muat ulang halaman, lalu perbaiki lagi." };

  const tujuan = str(fd.get("tujuan"));
  const perihal = str(fd.get("perihal"));
  const [jenis, unit] = await Promise.all([
    prisma.jenisSurat.findUnique({ where: { id: str(fd.get("jenisSuratId")) } }),
    prisma.unit.findUnique({ where: { id: str(fd.get("unitId")) } }),
  ]);
  if (!tujuan || !perihal || !unit) return { error: "Tujuan, perihal, dan unit wajib diisi." };
  if (!jenis && s.jenisSuratId) return { error: "Pilih jenis surat." };
  if (!alasan) return { error: "Tulis alasan perbaikan." };

  // Isi, sifat, dan lampiran hanya ada pada surat yang dibuat di aplikasi
  const sifat = str(fd.get("sifat")) as Sifat;
  const isi = str(fd.get("isi"));
  if (!s.mintaNomor && !isi) return { error: "Isi surat wajib diisi." };
  const naskah = s.mintaNomor
    ? null
    : { isi, sifat: SIFAT.includes(sifat) ? sifat : s.sifat, lampiran: strOrNull(fd.get("lampiran")), penandatangan: strOrNull(fd.get("penandatangan")) };

  const ubah: string[] = [];
  const catat = (nama: string, lama: string | null, baru: string | null) => {
    if ((lama ?? "") !== (baru ?? "")) ubah.push(`${nama}: ${lama || "-"} → ${baru || "-"}`);
  };

  // Nomor
  let nomor: { tahun: number; noUrut: number; nomorSurat: string; tanggalSurat: Date } | null = null;
  if (s.nomorSurat) {
    const teks = str(fd.get("noUrut"));
    const tanggal = parseDate(fd.get("tanggalSurat"));
    if (!/^\d{1,5}$/.test(teks) || Number(teks) < 1) return { error: "Nomor urut diisi angka, mis. 31." };
    if (!tanggal || Math.abs(tanggal.getUTCFullYear() - todayJakarta().getUTCFullYear()) > 1) return { error: "Tanggal surat belum diisi atau tahunnya tidak wajar." };
    const noUrut = Number(teks);
    const lama = s.tanggalSurat;
    // Nomor hanya disusun ulang bila salah satu bagiannya berubah, jadi nomor dengan susunan lama tidak ikut berubah
    const samaBagian = noUrut === s.noUrut && (jenis?.id ?? null) === s.jenisSuratId && !!lama && inputDate(lama).slice(0, 7) === inputDate(tanggal).slice(0, 7);
    if (!samaBagian && !jenis) return { error: "Pilih jenis surat untuk menyusun nomor baru." };
    nomor = {
      tahun: tanggal.getUTCFullYear(),
      noUrut,
      tanggalSurat: tanggal,
      nomorSurat: samaBagian ? s.nomorSurat : formatNomorSurat({ urut: noUrut, jenis: jenis!.kode, tanggal }),
    };
    catat("Nomor", s.nomorSurat, nomor.nomorSurat);
    catat("Tanggal", tgl(lama), tgl(tanggal));
  }
  catat("Jenis surat", s.jenisSurat?.nama ?? null, jenis?.nama ?? null);
  catat("Tujuan", s.tujuan, tujuan);
  catat("Perihal", s.perihal, perihal);
  catat("Unit", s.unit.nama, unit.nama);
  if (naskah) {
    catat("Sifat", label(s.sifat), label(naskah.sifat));
    catat("Lampiran", s.lampiran, naskah.lampiran);
    catat("Penandatangan", s.penandatangan, naskah.penandatangan);
    if (naskah.isi !== s.isi.replace(/\r\n/g, "\n").trim() && naskah.isi !== s.isi.trim()) ubah.push("Isi surat diubah");
  }
  if (!ubah.length) return { error: "Belum ada yang diubah." };

  try {
    await prisma.$transaction(async (tx) => {
      if (nomor && (nomor.noUrut !== s.noUrut || nomor.tahun !== s.tahun)) {
        // Kunci penghitung dulu, agar penerbitan nomor yang bersamaan menunggu
        const kunci = async (tahun: number) => {
          const rows = await tx.$queryRaw<{ value: number }[]>`
            INSERT INTO "Counter" ("key", "value") VALUES (${`SK-${tahun}`}, 0)
            ON CONFLICT ("key") DO UPDATE SET "value" = "Counter"."value"
            RETURNING "value"`;
          return Number(rows[0].value);
        };
        for (const t of [...new Set([s.tahun!, nomor.tahun])].sort()) {
          const nilai = await kunci(t);
          const baru = penghitungSetelah(nilai, t === s.tahun ? s.noUrut : null, t === nomor.tahun ? nomor.noUrut : null);
          if (baru !== nilai) await tx.counter.update({ where: { key: `SK-${t}` }, data: { value: baru } });
        }
        const kembar = await tx.suratKeluar.findFirst({ where: { tahun: nomor.tahun, noUrut: nomor.noUrut, id: { not: id } } });
        if (kembar)
          throw new Tolak(`Nomor ${kembar.nomorSurat} sudah ${kembar.status === "BATAL" ? "tercatat batal" : "dipakai"} untuk surat "${kembar.perihal}". Pilih nomor urut lain.`);
      }
      const n = await tx.suratKeluar.updateMany({
        where: { id, status: s.status, updatedAt: s.updatedAt },
        data: { tujuan, perihal, unitId: unit.id, jenisSuratId: jenis?.id ?? null, ...(naskah ?? {}), ...(nomor ?? {}) },
      });
      if (!n.count) throw new Tolak("Surat ini baru saja diubah orang lain. Muat ulang halaman, lalu perbaiki lagi.");
      await tx.suratKeluarLog.create({ data: { suratKeluarId: id, userId: user.id, status: s.status, catatan: `Diperbaiki Admin/TU. ${ubah.join("; ")}. Alasan: ${alasan}` } });
    });
  } catch (e) {
    if (e instanceof Tolak) return { error: e.message };
    if ((e as { code?: string })?.code === "P2002") return { error: "Nomor itu sudah dipakai surat lain. Pilih nomor urut lain." };
    throw e;
  }
  await audit(user.id, "PERBAIKI", "SuratKeluar", id, { nomorLama: s.nomorSurat, nomorBaru: nomor?.nomorSurat ?? null, alasan });

  if (s.fileId && nomor && nomor.nomorSurat !== s.nomorSurat) {
    try {
      const fileName = await gantiNamaDiDrive(s.fileId, s.fileName ?? "", `${nomor.nomorSurat.replace(/\//g, "-")} ${perihal.slice(0, 60)}`);
      await prisma.suratKeluar.update({ where: { id }, data: { fileName } });
    } catch (e) {
      console.error("Gagal mengganti nama file arsip", e); // nama file saja; data surat sudah benar
    }
  }
  revalidatePath("/", "layout");
  redirect(`${s.mintaNomor ? "/minta-nomor" : "/surat-keluar"}/${id}?diperbaiki=1`);
}
