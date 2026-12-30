import { requireUser, ROLE_LABEL } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { menungguDisposisiWhere, perluTindakanNomorWhere, suratMasukScope } from "@/lib/akses";
import { MobileNav, Sidebar, type NavGroup } from "@/components/nav";
import { NAMA_INSTANSI } from "@/lib/instansi";
import { VERSI_APLIKASI } from "@/lib/changelog";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const menungguWhere = menungguDisposisiWhere(user);
  const [disposisiBaru, menungguVerif, menungguDispo, tindakanNomor] = await Promise.all([
    prisma.disposisi.count({ where: { kepadaId: user.id, status: "BELUM_DIBACA" } }),
    user.role === "PIMPINAN" || user.role === "KEPALA_UNIT" || user.role === "ADMIN"
      ? prisma.suratKeluar.count({
          where: { status: "MENUNGGU_VERIFIKASI", ...(user.role === "ADMIN" ? {} : { verifikatorId: user.id }) },
        })
      : Promise.resolve(0),
    menungguWhere ? prisma.suratMasuk.count({ where: { AND: [suratMasukScope(user), menungguWhere] } }) : Promise.resolve(0),
    prisma.suratKeluar.count({ where: perluTindakanNomorWhere(user) }),
  ]);

  const groups: NavGroup[] = [
    {
      items: [
        { href: "/", label: "Dashboard" },
        { href: "/surat-masuk", label: "Surat Masuk", badge: menungguDispo },
        { href: "/disposisi", label: "Disposisi Saya", badge: disposisiBaru },
        { href: "/surat-keluar", label: "Surat Keluar", badge: menungguVerif },
        { href: "/minta-nomor", label: "Minta Nomor Surat", badge: tindakanNomor },
        { href: "/arsip", label: "Arsip" },
        { href: "/laporan", label: "Laporan" },
      ],
    },
  ];
  if (user.role === "ADMIN") {
    groups.push({
      title: "Master Data",
      items: [
        { href: "/master/pengguna", label: "Pengguna" },
        { href: "/master/unit", label: "Unit Kerja" },
        { href: "/master/jabatan", label: "Jabatan" },
        { href: "/master/jenis-surat", label: "Jenis Surat" },
        { href: "/master/klasifikasi", label: "Klasifikasi Arsip" },
        { href: "/master/template", label: "Template Surat" },
        { href: "/audit-log", label: "Audit Log" },
        { href: "/pengaturan", label: "Pengaturan" },
      ],
    });
  }
  groups.push({ title: "Akun", items: [{ href: "/profil", label: "Profil & Password" }, { href: "/riwayat-versi", label: "Riwayat Versi" }] });

  const instansi = NAMA_INSTANSI;
  const shell = { groups, name: user.name ?? "", role: ROLE_LABEL[user.role], instansi, versi: VERSI_APLIKASI };

  return (
    <div className="min-h-screen lg:flex">
      <Sidebar {...shell} />
      <MobileNav {...shell} />
      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-3 pb-24 pt-4 sm:px-5 sm:pt-5 lg:p-6">{children}</main>
    </div>
  );
}
