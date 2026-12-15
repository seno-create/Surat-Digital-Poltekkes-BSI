"use server";

import { revalidatePath } from "next/cache";
import type { StatusDisposisi } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { canViewSuratMasuk, kandidatTujuanDisposisi } from "@/lib/akses";
import { parseDate, str, strOrNull } from "@/lib/format";
import type { FormState } from "@/components/client";
import { normalisasiNomor, pesanDisposisi, pesanSelesai, pesanYayasan, waLink } from "@/lib/wa";
import { NAMA_YAYASAN, UNTUK_YAYASAN } from "@/lib/yayasan";
import { baseUrl } from "@/lib/url";
import { linkMasuk } from "@/lib/tautan";

export async function buatDisposisi(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const suratMasukId = str(fd.get("suratMasukId"));
  if (!(await canViewSuratMasuk(user, suratMasukId))) return { error: "Anda tidak memiliki akses ke surat ini." };

  const kepadaIds = fd.getAll("kepadaId").map(String).filter(Boolean);
  const instruksiPilihan = fd.getAll("instruksi").map(String).filter(Boolean);
  const instruksiLain = str(fd.get("instruksiLain"));
  const instruksi = [...instruksiPilihan, ...(instruksiLain ? [instruksiLain] : [])].join("; ");
  const catatan = strOrNull(fd.get("catatan"));
  const batasWaktu = parseDate(fd.get("batasWaktu"));

  // Disposisi ke Yayasan dari pimpinan (Direktur / Plt. Direktur) atau Admin/TU atas nama pimpinan
  const yayasanUntuk = user.role === "PIMPINAN" || user.role === "ADMIN"
    ? UNTUK_YAYASAN.filter((u) => fd.getAll("yayasanUntuk").map(String).includes(u))
    : [];
  const yayasanCatatan = yayasanUntuk.length ? strOrNull(fd.get("yayasanCatatan")) : null;
  if (!yayasanUntuk.length && strOrNull(fd.get("yayasanCatatan"))) return { error: "Centang Persetujuan, Pertimbangan, atau Diketahui untuk Yayasan." };

  if (!kepadaIds.length && !yayasanUntuk.length) return { error: "Pilih minimal satu tujuan disposisi." };
  if (kepadaIds.length && !instruksi) return { error: "Isi instruksi disposisi." };

  const kandidat = await kandidatTujuanDisposisi(user);
  const boleh = new Set(kandidat.map((k) => k.id));
  if (kepadaIds.some((id) => !boleh.has(id))) return { error: "Ada tujuan yang tidak sesuai jenjang disposisi Anda." };

  // Disposisi induk = disposisi terakhir yang diterima user pada surat ini (jika ada)
  const induk = await prisma.disposisi.findFirst({
    where: { suratMasukId, kepadaId: user.id },
    orderBy: { createdAt: "desc" },
  });
  if (!induk && user.role !== "ADMIN" && user.role !== "PIMPINAN") {
    return { error: "Anda hanya dapat meneruskan surat yang didisposisikan kepada Anda." };
  }

  const dariLabel = await (async () => {
    const u = await prisma.user.findUnique({ where: { id: user.id }, include: { jabatan: true } });
    if (user.role === "ADMIN") return `Direktur / Plt. Direktur (dicatat oleh ${user.name})`;
    return u?.jabatan?.nama ? `${u.jabatan.nama} (${user.name})` : user.name;
  })();

  await prisma.$transaction(async (tx) => {
    if (yayasanUntuk.length) {
      await tx.suratMasuk.update({
        where: { id: suratMasukId },
        data: { yayasanUntuk: yayasanUntuk.join("; "), yayasanCatatan, yayasanDari: dariLabel, yayasanAt: new Date() },
      });
    }
    if (!kepadaIds.length) {
      await tx.suratMasuk.updateMany({ where: { id: suratMasukId, status: "BARU" }, data: { status: "DIDISPOSISI" } });
      return;
    }
    await tx.disposisi.createMany({
      data: kepadaIds.map((kepadaId) => ({
        suratMasukId,
        parentId: induk?.id ?? null,
        dariId: user.id,
        kepadaId,
        instruksi,
        catatan,
        batasWaktu,
      })),
    });
    await tx.suratMasuk.update({
      where: { id: suratMasukId },
      data: { status: "DIDISPOSISI" },
    });
    if (induk && induk.status !== "SELESAI") {
      await tx.disposisi.update({ where: { id: induk.id }, data: { status: "DIPROSES" } });
    }
  });
  if (kepadaIds.length) await audit(user.id, "DISPOSISI", "SuratMasuk", suratMasukId, { kepadaIds, instruksi, catatan, batasWaktu: batasWaktu?.toISOString() ?? null });
  if (yayasanUntuk.length) await audit(user.id, "DISPOSISI_YAYASAN", "SuratMasuk", suratMasukId, { kepada: NAMA_YAYASAN, untuk: yayasanUntuk, catatan: yayasanCatatan });
  revalidatePath(`/surat-masuk/${suratMasukId}`);
  revalidatePath("/disposisi");

  // Siapkan pesan WhatsApp untuk tiap penerima (dikirim manual oleh pengirim disposisi)
  const [surat, penerima, url, baru] = await Promise.all([
    prisma.suratMasuk.findUnique({ where: { id: suratMasukId } }),
    prisma.user.findMany({ where: { id: { in: kepadaIds } }, orderBy: { nama: "asc" } }),
    baseUrl(),
    prisma.disposisi.findMany({ where: { suratMasukId, dariId: user.id, kepadaId: { in: kepadaIds } }, orderBy: { createdAt: "desc" }, select: { id: true, kepadaId: true } }),
  ]);
  const idDisposisi = (kepadaId: string) => baru.find((b) => b.kepadaId === kepadaId)?.id ?? `${suratMasukId}:${kepadaId}`;
  const wa = surat
    ? [...(yayasanUntuk.length ? [{
        label: `Kirim WA ke ${NAMA_YAYASAN}`,
        adaNomor: false,
        href: waLink(null, pesanYayasan({ dari: dariLabel, surat, untuk: yayasanUntuk, catatan: yayasanCatatan })),
      }] : []), ...penerima.map((k) => ({
        label: `Kirim WA ke ${k.nama}`,
        adaNomor: !!normalisasiNomor(k.noHp),
        href: waLink(k.noHp, pesanDisposisi({ kepada: k.nama, dari: user.name, surat, d: { instruksi, catatan, batasWaktu }, url: `${url}/surat-masuk/${suratMasukId}`, username: k.username, linkMasuk: linkMasuk(url, k, `/surat-masuk/${suratMasukId}`, `d:${idDisposisi(k.id)}`) })),
      }))]
    : [];
  const ke = [...(yayasanUntuk.length ? [NAMA_YAYASAN] : []), ...(kepadaIds.length ? [`${kepadaIds.length} penerima`] : [])].join(" dan ");
  return { ok: `Disposisi dikirim ke ${ke}.`, wa };
}

export async function tanggapiDisposisi(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = str(fd.get("id"));
  const status = str(fd.get("status")) as StatusDisposisi;
  const tanggapan = strOrNull(fd.get("tanggapan"));
  if (!["DIPROSES", "SELESAI"].includes(status)) return { error: "Status tidak valid." };
  const d = await prisma.disposisi.findUnique({ where: { id }, include: { dari: true, suratMasuk: true } });
  if (!d || d.kepadaId !== user.id) return { error: "Disposisi tidak ditemukan." };

  await prisma.disposisi.update({
    where: { id },
    data: {
      status,
      tanggapan,
      dibacaAt: d.dibacaAt ?? new Date(),
      selesaiAt: status === "SELESAI" ? new Date() : null,
    },
  });

  // Jika semua disposisi ujung (yang tidak diteruskan lagi) sudah selesai, tandai surat selesai
  const belum = await prisma.disposisi.count({
    where: { suratMasukId: d.suratMasukId, status: { not: "SELESAI" }, turunan: { none: {} } },
  });
  if (belum === 0) await prisma.suratMasuk.update({ where: { id: d.suratMasukId }, data: { status: "SELESAI" } });

  await audit(user.id, "TANGGAPI_DISPOSISI", "Disposisi", id, { status, tanggapan });
  revalidatePath(`/surat-masuk/${d.suratMasukId}`);
  revalidatePath("/disposisi");
  if (status !== "SELESAI") return { ok: "Tanggapan tersimpan." };
  const url = `${await baseUrl()}/surat-masuk/${d.suratMasukId}`;
  return {
    ok: "Disposisi ditandai selesai.",
    wa: [
      {
        label: `Laporkan ke ${d.dari.nama}`,
        adaNomor: !!normalisasiNomor(d.dari.noHp),
        href: waLink(d.dari.noHp, pesanSelesai({ kepada: d.dari.nama, dari: user.name, surat: d.suratMasuk, d: { ...d, tanggapan }, url })),
      },
    ],
  };
}

/** Tarik (batalkan) disposisi yang belum ditindaklanjuti, mis. untuk diganti dengan disposisi revisi. */
export async function tarikDisposisi(fd: FormData) {
  const user = await requireUser();
  const id = str(fd.get("id"));
  const d = await prisma.disposisi.findUnique({ where: { id }, include: { _count: { select: { turunan: true } }, kepada: true } });
  if (!d) return;
  const boleh = d.dariId === user.id || user.role === "ADMIN";
  if (!boleh || d._count.turunan > 0 || d.status === "SELESAI" || d.status === "DIPROSES") return;
  await prisma.disposisi.delete({ where: { id } });
  const sisa = await prisma.disposisi.count({ where: { suratMasukId: d.suratMasukId } });
  if (sisa === 0) await prisma.suratMasuk.update({ where: { id: d.suratMasukId }, data: { status: "BARU" } });
  await audit(user.id, "TARIK_DISPOSISI", "Disposisi", id, { suratMasukId: d.suratMasukId, kepada: d.kepada.nama, instruksi: d.instruksi });
  revalidatePath(`/surat-masuk/${d.suratMasukId}`);
  revalidatePath("/disposisi");
}
