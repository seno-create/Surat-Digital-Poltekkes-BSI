/**
 * Notifikasi WhatsApp.
 *
 * Saat ini memakai cara manual (gratis): aplikasi membuat tautan wa.me berisi
 * pesan yang sudah terisi, lalu pengguna menekan "Kirim" di WhatsApp.
 *
 * Untuk pengiriman otomatis lewat gateway (mis. Fonnte), tambahkan fungsi
 * `kirimOtomatis(nomor, pesan)` di file ini dan panggil dari server action
 * (buatDisposisi / tanggapiDisposisi) bila env WA_GATEWAY diisi. Isi pesan tetap
 * memakai `pesanDisposisi` dan `pesanSelesai` di bawah, jadi tidak perlu diubah.
 */
import { label, tgl } from "./format";

/** "0812-3456-789" / "+62 812..." / "62812..." -> "62812..." ; null bila tidak valid. */
export function normalisasiNomor(v: string | null | undefined): string | null {
  if (!v) return null;
  let n = v.replace(/[^\d+]/g, "");
  if (n.startsWith("+")) n = n.slice(1);
  if (n.startsWith("0")) n = "62" + n.slice(1);
  else if (n.startsWith("8")) n = "62" + n;
  return /^\d{9,15}$/.test(n) ? n : null;
}

/** Tampilan ramah: 6281234567890 -> 0812-3456-7890 */
export function formatNomor(n: string | null | undefined) {
  if (!n) return "";
  const lokal = n.startsWith("62") ? "0" + n.slice(2) : n;
  return lokal.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
}

/** Tautan wa.me. Tanpa nomor, WhatsApp akan meminta memilih kontak. */
export function waLink(nomor: string | null | undefined, pesan: string) {
  const n = normalisasiNomor(nomor);
  return `https://wa.me/${n ?? ""}?text=${encodeURIComponent(pesan)}`;
}

type SuratRingkas = { nomorAgenda: string; nomorSurat: string; pengirim: string; perihal: string; sifat: string };
type DisposisiRingkas = { instruksi: string; catatan: string | null; batasWaktu: Date | null; tanggapan?: string | null };

/** Baris info login: username aplikasi (password tidak bisa ditampilkan karena tersimpan terenkripsi/hash). */
/** Kontak Admin/TU untuk reset password (bisa diganti lewat env ADMIN_TU_NAMA & ADMIN_TU_WA). */
export const ADMIN_TU_NAMA = process.env.ADMIN_TU_NAMA || "Ibu Lucy Chandrayanti, S.T.";
export const ADMIN_TU_WA = process.env.ADMIN_TU_WA || "6281326784233";

function infoLogin(username?: string | null, adaLinkMasuk = false) {
  return username
    ? [
        ``,
        ...(adaLinkMasuk ? [`_Link di atas langsung masuk tanpa password, khusus untuk Anda, berlaku 7 hari dan hanya bisa dipakai sekali. Mohon tidak diteruskan ke orang lain._`, ``] : []),
        `*Login aplikasi*`,
        `Username : ${username}`,
        `Password : password akun Anda`,
        `Lupa password? Hubungi Admin/TU ${ADMIN_TU_NAMA} di WA ${formatNomor(ADMIN_TU_WA)} (wa.me/${ADMIN_TU_WA}) untuk reset.`,
      ]
    : [];
}

export function pesanDisposisi(p: { kepada: string; dari: string; surat: SuratRingkas; d: DisposisiRingkas; url: string; username?: string | null; linkMasuk?: string }) {
  const baris = [
    `*DISPOSISI SURAT*`,
    `Yth. ${p.kepada}`,
    ``,
    `No. Agenda : ${p.surat.nomorAgenda}`,
    `No. Surat  : ${p.surat.nomorSurat}`,
    `Asal Surat : ${p.surat.pengirim}`,
    `Perihal    : *${p.surat.perihal}*`,
    `Sifat      : ${label(p.surat.sifat)}`,
    ``,
    `*Instruksi:* ${p.d.instruksi}`,
    ...(p.d.catatan ? [`*Catatan:* ${p.d.catatan}`] : []),
    ...(p.d.batasWaktu ? [`*Batas waktu:* ${tgl(p.d.batasWaktu)}`] : []),
    ``,
    `Dari: ${p.dari}`,
    ...(p.linkMasuk ? [`*Buka surat (langsung masuk):*`, p.linkMasuk] : [`Lihat & tindak lanjuti: ${p.url}`]),
    ...infoLogin(p.username, !!p.linkMasuk),
  ];
  return baris.join("\n");
}

export function pesanSelesai(p: { kepada: string; dari: string; surat: SuratRingkas; d: DisposisiRingkas; url: string }) {
  const baris = [
    `*LAPORAN TINDAK LANJUT DISPOSISI*`,
    `Yth. ${p.kepada}`,
    ``,
    `Disposisi untuk surat berikut sudah *selesai* ditindaklanjuti:`,
    `No. Agenda : ${p.surat.nomorAgenda}`,
    `Perihal    : *${p.surat.perihal}*`,
    `Instruksi  : ${p.d.instruksi}`,
    ...(p.d.tanggapan ? [``, `*Tanggapan:* ${p.d.tanggapan}`] : []),
    ``,
    `Dari: ${p.dari}`,
    `Detail: ${p.url}`,
  ];
  return baris.join("\n");
}

export function pesanSuratBaru(p: { kepada: string; dari: string; surat: SuratRingkas & { tanggalTerima: Date; ringkasan?: string | null }; url: string; username?: string | null; linkMasuk?: string }) {
  const baris = [
    `*SURAT MASUK BARU – MOHON DISPOSISI*`,
    `Yth. ${p.kepada}`,
    ``,
    `No. Agenda : ${p.surat.nomorAgenda}`,
    `No. Surat  : ${p.surat.nomorSurat}`,
    `Asal Surat : ${p.surat.pengirim}`,
    `Perihal    : *${p.surat.perihal}*`,
    `Sifat      : ${label(p.surat.sifat)}`,
    `Diterima   : ${tgl(p.surat.tanggalTerima)}`,
    ...(p.surat.ringkasan ? [``, `Ringkasan: ${p.surat.ringkasan}`] : []),
    ``,
    `Mohon arahan/disposisi Bapak/Ibu melalui tautan berikut:`,
    p.linkMasuk ?? p.url,
    ...infoLogin(p.username, !!p.linkMasuk),
    ``,
    `Dari: ${p.dari}`,
  ];
  return baris.join("\n");
}

export function pesanYayasan(p: { dari: string; surat: SuratRingkas; untuk: string[]; catatan: string | null }) {
  const baris = [
    `*DISPOSISI SURAT*`,
    `Yth. Pengurus Yayasan Bhakti Setya Indonesia`,
    ``,
    `No. Agenda : ${p.surat.nomorAgenda}`,
    `No. Surat  : ${p.surat.nomorSurat}`,
    `Asal Surat : ${p.surat.pengirim}`,
    `Perihal    : *${p.surat.perihal}*`,
    `Sifat      : ${label(p.surat.sifat)}`,
    ``,
    `*Mohon untuk:* ${p.untuk.join(", ")}`,
    ...(p.catatan ? [`*Catatan:* ${p.catatan}`] : []),
    ``,
    `Dari: ${p.dari}`,
  ];
  return baris.join("\n");
}

type NomorRingkas = { tujuan: string; perihal: string; unit: string };

/** Dari unit ke TU: ada permintaan nomor yang perlu diperiksa. */
export function pesanMintaNomor(p: { dari: string; surat: NomorRingkas & { tanggal: Date | null; jenis: string }; url: string }) {
  return [
    `*PERMINTAAN NOMOR SURAT*`,
    `Yth. ${ADMIN_TU_NAMA}`,
    ``,
    `Jenis   : ${p.surat.jenis}`,
    `Tanggal : ${tgl(p.surat.tanggal)}`,
    `Tujuan  : ${p.surat.tujuan}`,
    `Perihal : *${p.surat.perihal}*`,
    `Unit    : ${p.surat.unit}`,
    ``,
    `Mohon diperiksa dan diberi nomor: ${p.url}`,
    ``,
    `Dari: ${p.dari}`,
  ].join("\n");
}

/** Dari TU ke peminta: nomor sudah terbit. */
export function pesanNomorTerbit(p: { kepada: string; dari: string; nomor: string; batas: Date | null; surat: NomorRingkas; url: string }) {
  return [
    `*NOMOR SURAT SUDAH TERBIT*`,
    `Yth. ${p.kepada}`,
    ``,
    `Nomor   : *${p.nomor}*`,
    `Tujuan  : ${p.surat.tujuan}`,
    `Perihal : ${p.surat.perihal}`,
    ``,
    `Setelah surat ditandatangani dan distempel, mohon unggah scannya${p.batas ? ` paling lambat *${tgl(p.batas)}*` : ""} di: ${p.url}`,
    ``,
    `Dari: ${p.dari}`,
  ].join("\n");
}

/** Dari Admin/TU ke pembuat surat: nomor atau data suratnya diperbaiki. */
export function pesanSuratDiperbaiki(p: { kepada: string; dari: string; nomor: string | null; surat: NomorRingkas; catatan: string; url: string }) {
  return [
    `*DATA SURAT KELUAR DIPERBAIKI*`,
    `Yth. ${p.kepada}`,
    ``,
    ...(p.nomor ? [`Nomor yang berlaku: *${p.nomor}*`] : []),
    `Tujuan  : ${p.surat.tujuan}`,
    `Perihal : ${p.surat.perihal}`,
    ``,
    p.catatan,
    ``,
    `Mohon sesuaikan surat Anda. Detail: ${p.url}`,
    ``,
    `Dari: ${p.dari}`,
  ].join("\n");
}
