/**
 * Riwayat versi aplikasi. Tambahkan entri baru di PALING ATAS setiap ada perubahan;
 * nomor versi di menu, halaman login, dan halaman Riwayat Versi mengikuti entri pertama.
 *
 * Penomoran: fitur baru menaikkan angka tengah (1.7.0 → 1.8.0),
 * perbaikan kecil menaikkan angka terakhir (1.7.0 → 1.7.1).
 */
export type JenisPerubahan = "baru" | "peningkatan" | "perbaikan";

export type Rilis = {
  versi: string;
  /** Tanggal rilis (WIB), format YYYY-MM-DD */
  tanggal: string;
  judul: string;
  perubahan: { jenis: JenisPerubahan; teks: string }[];
};

export const CHANGELOG: [Rilis, ...Rilis[]] = [
  {
    versi: "1.11.0",
    tanggal: "2026-12-31",
    judul: "Perbaiki nomor dan data surat keluar",
    perubahan: [
      { jenis: "baru", teks: "Admin/TU bisa memperbaiki nomor dan data surat keluar yang sudah diajukan atau sudah bernomor. Alasan dan perubahannya tercatat di riwayat surat." },
      { jenis: "baru", teks: "Nomor yang sudah dipakai surat lain ditolak, dan nomor berikutnya menyesuaikan otomatis." },
      { jenis: "perbaikan", teks: "Isian formulir tidak lagi hilang saat penyimpanan ditolak karena ada data yang salah." },
    ],
  },
  {
    versi: "1.10.1",
    tanggal: "2026-12-30",
    judul: "Kabari Admin/TU lewat WhatsApp",
    perubahan: [
      { jenis: "peningkatan", teks: "Setelah permintaan nomor surat dikirim, unit langsung diajak mengabari Admin/TU lewat WhatsApp dengan pesan yang sudah terisi." },
    ],
  },
  {
    versi: "1.10.0",
    tanggal: "2026-12-30",
    judul: "Susunan nomor dan jenis surat kampus",
    perubahan: [
      { jenis: "peningkatan", teks: "Nomor surat keluar yang baru terbit memakai susunan kampus: nomor/jenis surat/POL-BSI/bulan romawi/tahun. Nomor yang sudah terbit tidak berubah." },
      { jenis: "baru", teks: "Pilihan jenis surat (SK, ST, UND, dan lainnya) saat minta nomor dan membuat surat keluar. Admin/TU bisa mengubah daftarnya di menu Jenis Surat." },
      { jenis: "peningkatan", teks: "Klasifikasi arsip pada surat keluar sekarang boleh dikosongkan." },
    ],
  },
  {
    versi: "1.9.0",
    tanggal: "2026-12-30",
    judul: "Kop surat resmi di surat keluar",
    perubahan: [
      { jenis: "baru", teks: "Cetak surat keluar memakai kop resmi: kepala surat, watermark bunga, dan daftar program studi di kaki surat." },
      { jenis: "peningkatan", teks: "Surat lebih dari satu halaman tercetak rapi, dengan watermark dan kaki surat di setiap halaman." },
      { jenis: "perbaikan", teks: "Alamat Kampus 1 diperbarui menjadi Jl. Gedongkuning Selatan No. 2 di seluruh aplikasi." },
    ],
  },
  {
    versi: "1.8.0",
    tanggal: "2026-12-30",
    judul: "Minta nomor surat",
    perubahan: [
      { jenis: "baru", teks: "Menu Minta Nomor Surat untuk surat yang dibuat sendiri oleh unit. Cukup isi tanggal, tujuan, perihal, klasifikasi, dan unit, lalu nomor terbit setelah diperiksa Admin/TU." },
      { jenis: "baru", teks: "Scan surat bertanda tangan diunggah paling lambat 3 hari kerja setelah nomor terbit. Nomor yang lewat batas ditandai." },
      { jenis: "baru", teks: "Admin/TU bisa mengatur nomor terakhir yang sudah dipakai di buku agenda, agar nomor dari aplikasi melanjutkan urutannya." },
      { jenis: "peningkatan", teks: "Surat yang sudah bernomor tidak bisa dihapus lagi, tetapi diberi status Batal beserta alasannya, supaya urutan nomor tetap utuh." },
    ],
  },
  {
    versi: "1.7.0",
    tanggal: "2026-12-22",
    judul: "Riwayat versi aplikasi",
    perubahan: [
      { jenis: "baru", teks: "Halaman Riwayat Versi berisi daftar perubahan aplikasi dari awal sampai sekarang." },
      { jenis: "baru", teks: "Nomor versi tampil di menu dan halaman login." },
    ],
  },
  {
    versi: "1.6.0",
    tanggal: "2026-12-15",
    judul: "Link masuk otomatis dari WhatsApp",
    perubahan: [
      { jenis: "baru", teks: "Penerima disposisi bisa langsung membuka surat dari pesan WhatsApp tanpa mengetik password. Link berlaku 7 hari dan hanya bisa dipakai sekali." },
    ],
  },
  {
    versi: "1.5.0",
    tanggal: "2026-12-15",
    judul: "Disposisi ke Yayasan",
    perubahan: [
      { jenis: "baru", teks: "Pimpinan bisa meneruskan surat ke Yayasan Bhakti Setya Indonesia untuk Persetujuan, Pertimbangan, atau Diketahui, beserta catatan. Admin/TU bisa mengisinya atas nama pimpinan." },
      { jenis: "peningkatan", teks: "Tulisan lembar disposisi diperbesar dan bagian Yayasan dibuat lebih menonjol, tetap satu halaman A4." },
      { jenis: "peningkatan", teks: "Pesan WhatsApp memuat username penerima dan kontak Admin/TU untuk reset password." },
      { jenis: "peningkatan", teks: "Kop surat memuat nama lengkap instansi dan alamat Kampus 1 dan Kampus 2." },
    ],
  },
  {
    versi: "1.4.1",
    tanggal: "2026-12-05",
    judul: "Perbaikan unggah file scan",
    perubahan: [
      { jenis: "perbaikan", teks: "Aplikasi tidak lagi error saat mencatat surat masuk dengan file scan besar." },
      { jenis: "peningkatan", teks: "Foto dari kamera HP dikecilkan otomatis sebelum dikirim. PDF di atas 4 MB ditolak dengan pesan yang jelas." },
    ],
  },
  {
    versi: "1.4.0",
    tanggal: "2026-12-02",
    judul: "Tampilan baru bergaya kaca",
    perubahan: [
      { jenis: "peningkatan", teks: "Dashboard dirancang ulang dan gaya kaca diterapkan di seluruh aplikasi." },
    ],
  },
  {
    versi: "1.3.0",
    tanggal: "2026-11-30",
    judul: "Disposisi lebih lengkap dan enkripsi data",
    perubahan: [
      { jenis: "baru", teks: "Disposisi bisa ditujukan ke semua bagian dan pegawai, dengan pencarian nama, jabatan, atau bagian." },
      { jenis: "baru", teks: "Surat bisa didisposisi ulang, diteruskan berantai, atau ditarik selama belum diproses atau diteruskan." },
      { jenis: "baru", teks: "Data sensitif seperti nomor WhatsApp dan catatan disposisi dapat dienkripsi lewat menu Pengaturan." },
    ],
  },
  {
    versi: "1.2.0",
    tanggal: "2026-11-30",
    judul: "Pemberitahuan lewat WhatsApp",
    perubahan: [
      { jenis: "baru", teks: "Tombol kirim disposisi lewat WhatsApp dengan pesan yang sudah terisi." },
      { jenis: "baru", teks: "Pimpinan bisa diberi tahu lewat WhatsApp saat surat masuk baru dicatat." },
      { jenis: "baru", teks: "Catatan pimpinan tampil di aplikasi, lembar disposisi, dan pesan WhatsApp." },
      { jenis: "baru", teks: "Impor data pegawai dari Excel atau CSV." },
    ],
  },
  {
    versi: "1.1.0",
    tanggal: "2026-11-30",
    judul: "Tampilan HP dan laporan lengkap",
    perubahan: [
      { jenis: "peningkatan", teks: "Semua halaman disesuaikan untuk HP, lengkap dengan navigasi bawah." },
      { jenis: "baru", teks: "Laporan ringkasan, surat masuk, surat keluar, dan disposisi, dengan ekspor Excel dan PDF." },
      { jenis: "baru", teks: "Logo instansi di aplikasi, kop surat, dan lembar disposisi." },
    ],
  },
  {
    versi: "1.0.0",
    tanggal: "2026-11-27",
    judul: "Versi pertama",
    perubahan: [
      { jenis: "baru", teks: "Pencatatan surat masuk, disposisi berjenjang, dan surat keluar dengan verifikasi serta penomoran otomatis." },
      { jenis: "baru", teks: "Arsip digital dengan file scan di Google Drive, laporan, dan dashboard." },
      { jenis: "baru", teks: "Hak akses untuk Admin/TU, Pimpinan, Kepala Unit, dan Staf, serta audit log." },
    ],
  },
];

export const VERSI_APLIKASI = CHANGELOG[0].versi;
