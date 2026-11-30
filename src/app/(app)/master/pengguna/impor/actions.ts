"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { normalisasiNomor } from "@/lib/wa";
import { ambilBaris, bacaFile, kunciNama, tebakPeta, usernameDari, type BarisImpor, type Peta } from "@/lib/impor-pengguna";
import { tebakRole, type RoleImpor } from "@/lib/impor-peta";

export type HasilImpor = {
  error?: string;
  header?: string[];
  peta?: Peta;
  baris?: BarisImpor[];
  selesai?: { diperbarui: number; dibuat: number; dilewati: number; akunBaru: { nama: string; username: string; role: RoleImpor }[] };
};

const MAKS_BYTE = 5 * 1024 * 1024;

export async function prosesImpor(fd: FormData): Promise<HasilImpor> {
  const admin = await requireUser(["ADMIN"]);
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Pilih file Excel (.xlsx) atau CSV terlebih dulu." };
  if (file.size > MAKS_BYTE) return { error: "Ukuran file maksimal 5 MB." };

  let header: string[], rows: string[][];
  try {
    ({ header, rows } = await bacaFile(file));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "File tidak dapat dibaca." };
  }
  if (!header.length) return { error: "Tidak menemukan baris judul kolom di file." };

  const tebak = tebakPeta(header);
  const nilai = (k: keyof Peta) => {
    const v = fd.get(`peta_${k}`);
    return v === null ? tebak[k] : Number(v);
  };
  const peta: Peta = { nama: nilai("nama"), noHp: nilai("noHp"), niy: nilai("niy"), jabatan: nilai("jabatan"), status: nilai("status") };
  if (peta.nama < 0 || peta.noHp < 0) return { header, peta, error: "Pilih kolom Nama dan kolom No. WhatsApp." };

  const buatBaru = fd.get("buatBaru") === "on";
  const lewatiNonaktif = fd.get("lewatiNonaktif") !== "off";
  const users = await prisma.user.findMany({ select: { id: true, nama: true, nip: true, noHp: true } });
  const byNip = new Map(users.filter((u) => u.nip).map((u) => [u.nip!.replace(/\s/g, ""), u]));
  const byNama = new Map<string, typeof users>();
  users.forEach((u) => byNama.set(kunciNama(u.nama), [...(byNama.get(kunciNama(u.nama)) ?? []), u]));

  const sudah = new Set<string>();
  const baris: BarisImpor[] = ambilBaris(rows, peta)
    .filter((r) => r.nama || r.noHpAsli)
    .map((r) => {
      const noHp = normalisasiNomor(r.noHpAsli);
      const b: BarisImpor = { baris: r.baris, nama: r.nama, niy: r.niy, noHp, noHpAsli: r.noHpAsli, jabatan: r.jabatan, role: tebakRole(r.jabatan), aksi: "lewati" };
      if (!r.nama) return { ...b, alasan: "Nama kosong" };
      if (lewatiNonaktif && peta.status >= 0 && r.status && !/^aktif$/i.test(r.status)) return { ...b, alasan: `Status ${r.status}` };
      if (!noHp) return { ...b, alasan: r.noHpAsli ? "Nomor WA tidak valid" : "Nomor WA kosong" };
      const kunci = r.niy || kunciNama(r.nama);
      if (sudah.has(kunci)) return { ...b, alasan: "Duplikat di file" };
      sudah.add(kunci);

      let cocok: (typeof users)[number] | undefined;
      let via: "NIY" | "nama" | undefined;
      if (r.niy && byNip.has(r.niy)) { cocok = byNip.get(r.niy); via = "NIY"; }
      else {
        const kandidat = byNama.get(kunciNama(r.nama)) ?? [];
        if (kandidat.length > 1) return { ...b, alasan: "Nama sama dengan lebih dari satu pengguna" };
        if (kandidat.length === 1) { cocok = kandidat[0]; via = "nama"; }
      }
      if (cocok) {
        const isi = { ...b, cocokId: cocok.id, cocokNama: cocok.nama, cocokVia: via };
        if (cocok.noHp === noHp && (cocok.nip || !r.niy)) return { ...isi, alasan: "Sudah sesuai" };
        return { ...isi, aksi: "perbarui" as const };
      }
      return buatBaru ? { ...b, aksi: "baru" as const } : { ...b, alasan: "Belum ada di aplikasi" };
    });

  if (fd.get("aksi") !== "impor") return { header, peta, baris };

  // ---- Simpan ----
  const passwordAwal = String(fd.get("passwordAwal") ?? "");
  const adaBaru = baris.some((b) => b.aksi === "baru");
  if (adaBaru && passwordAwal.length < 8) return { header, peta, baris, error: "Isi password awal minimal 8 karakter untuk pengguna baru." };

  const hash = adaBaru ? await bcrypt.hash(passwordAwal, 10) : "";
  // Jabatan: pakai master yang ada (nama sama), atau buat baru bila belum ada
  const jabatan = await prisma.jabatan.findMany();
  const LEVEL = { PIMPINAN: 1, KEPALA_UNIT: 2, STAF: 3 } as const;
  const cariJabatan = async (n: string, role: keyof typeof LEVEL) => {
    const nama = n.trim();
    if (!nama) return null;
    const ada = jabatan.find((j) => j.nama.toLowerCase() === nama.toLowerCase());
    if (ada) return ada.id;
    const baru = await prisma.jabatan.create({ data: { nama, level: LEVEL[role] } });
    jabatan.push(baru);
    return baru.id;
  };
  const usernameTerpakai = new Set((await prisma.user.findMany({ select: { username: true } })).map((u) => u.username));
  const akunBaru: { nama: string; username: string; role: RoleImpor }[] = [];
  let diperbarui = 0;

  for (const b of baris) {
    if (b.aksi === "perbarui" && b.cocokId) {
      const u = users.find((x) => x.id === b.cocokId)!;
      await prisma.user.update({ where: { id: u.id }, data: { noHp: b.noHp, ...(!u.nip && b.niy ? { nip: b.niy } : {}) } });
      diperbarui++;
    } else if (b.aksi === "baru") {
      const dasar = usernameDari(b.nama);
      let username = dasar;
      for (let i = 2; usernameTerpakai.has(username); i++) username = `${dasar}${i}`;
      usernameTerpakai.add(username);
      await prisma.user.create({
        data: { username, nama: b.nama, nip: b.niy || null, noHp: b.noHp, passwordHash: hash, role: b.role, jabatanId: await cariJabatan(b.jabatan, b.role) },
      });
      akunBaru.push({ nama: b.nama, username, role: b.role });
    }
  }
  const dilewati = baris.filter((b) => b.aksi === "lewati").length;
  await audit(admin.id, "IMPOR_PENGGUNA", "User", null, { file: file.name, diperbarui, dibuat: akunBaru.length, dilewati });
  revalidatePath("/master/pengguna");
  return { header, peta, baris, selesai: { diperbarui, dibuat: akunBaru.length, dilewati, akunBaru } };
}
