"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { prismaMentah } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { enkripsi, enkripsiAktif, KOLOM_RAHASIA } from "@/lib/enkripsi";
import type { FormState } from "@/components/client";

const AWALAN = "enc:v1:";
type Model = keyof typeof KOLOM_RAHASIA;

/** Jumlah nilai yang masih teks biasa / sudah terenkripsi per kolom. */
export async function statusEnkripsi() {
  const hasil: { model: Model; kolom: string; biasa: number; terenkripsi: number }[] = [];
  for (const [model, kolom] of Object.entries(KOLOM_RAHASIA) as [Model, readonly string[]][]) {
    for (const k of kolom) {
      const tabel = { user: "User", suratMasuk: "SuratMasuk", disposisi: "Disposisi", suratKeluar: "SuratKeluar" }[model];
      const rows = await prismaMentah.$queryRawUnsafe<{ biasa: bigint; enc: bigint }[]>(
        `SELECT COUNT(*) FILTER (WHERE "${k}" IS NOT NULL AND "${k}" <> '' AND "${k}" NOT LIKE '${AWALAN}%') AS biasa,
                COUNT(*) FILTER (WHERE "${k}" LIKE '${AWALAN}%') AS enc FROM "${tabel}"`,
      );
      hasil.push({ model, kolom: k, biasa: Number(rows[0].biasa), terenkripsi: Number(rows[0].enc) });
    }
  }
  return hasil;
}

/** Enkripsi semua data lama yang masih teks biasa. Aman dijalankan berulang. */
export async function enkripsiDataLama(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireUser(["ADMIN"]);
  if (!enkripsiAktif()) return { error: "Kunci DATA_ENCRYPTION_KEY belum dipasang di Vercel." };
  if (fd.get("yakin") !== "on") return { error: "Centang konfirmasi bahwa kunci sudah disimpan di tempat aman." };

  let total = 0;
  const proses = async <R extends { id: string } & Record<string, unknown>>(rows: R[], kolom: readonly string[], simpan: (id: string, data: Record<string, string>) => Promise<unknown>) => {
    for (const r of rows) {
      const data: Record<string, string> = {};
      for (const k of kolom) {
        const v = r[k];
        if (typeof v === "string" && v && !v.startsWith(AWALAN)) data[k] = enkripsi(v);
      }
      if (Object.keys(data).length) {
        await simpan(r.id, data);
        total++;
      }
    }
  };
  await proses(await prismaMentah.user.findMany({ select: { id: true, noHp: true } }), KOLOM_RAHASIA.user, (id, data) => prismaMentah.user.update({ where: { id }, data }));
  await proses(await prismaMentah.suratMasuk.findMany({ select: { id: true, ringkasan: true, yayasanCatatan: true } }), KOLOM_RAHASIA.suratMasuk, (id, data) => prismaMentah.suratMasuk.update({ where: { id }, data }));
  await proses(await prismaMentah.disposisi.findMany({ select: { id: true, catatan: true, tanggapan: true } }), KOLOM_RAHASIA.disposisi, (id, data) => prismaMentah.disposisi.update({ where: { id }, data }));
  await proses(await prismaMentah.suratKeluar.findMany({ select: { id: true, isi: true, catatanVerifikasi: true } }), KOLOM_RAHASIA.suratKeluar, (id, data) => prismaMentah.suratKeluar.update({ where: { id }, data }));

  await audit(admin.id, "ENKRIPSI_DATA_LAMA", "Sistem", null, { baris: total });
  revalidatePath("/pengaturan");
  return { ok: total ? `${total} data berhasil dienkripsi.` : "Semua data sudah terenkripsi." };
}
