import { Prisma, PrismaClient } from "@prisma/client";
import { dekripsi, enkripsi, KOLOM_RAHASIA } from "./enkripsi";

type Data = Record<string, unknown>;

/** Enkripsi kolom rahasia pada data yang akan ditulis (create/update/upsert). */
function enkripsiData(model: keyof typeof KOLOM_RAHASIA, data: unknown) {
  if (!data || typeof data !== "object") return;
  for (const d of Array.isArray(data) ? data : [data]) {
    for (const k of KOLOM_RAHASIA[model]) {
      const v = (d as Data)[k];
      if (typeof v === "string") (d as Data)[k] = enkripsi(v);
      else if (v && typeof v === "object" && typeof (v as Data).set === "string") (v as Data).set = enkripsi((v as Data).set as string);
    }
  }
}

function buatClient() {
  const base = new PrismaClient();
  const tulis = (model: keyof typeof KOLOM_RAHASIA) => ({
    async create({ args, query }: { args: { data: unknown }; query: (a: unknown) => Promise<unknown> }) { enkripsiData(model, args.data); return query(args); },
    async createMany({ args, query }: { args: { data: unknown }; query: (a: unknown) => Promise<unknown> }) { enkripsiData(model, args.data); return query(args); },
    async update({ args, query }: { args: { data: unknown }; query: (a: unknown) => Promise<unknown> }) { enkripsiData(model, args.data); return query(args); },
    async updateMany({ args, query }: { args: { data: unknown }; query: (a: unknown) => Promise<unknown> }) { enkripsiData(model, args.data); return query(args); },
    async upsert({ args, query }: { args: { create: unknown; update: unknown }; query: (a: unknown) => Promise<unknown> }) { enkripsiData(model, args.create); enkripsiData(model, args.update); return query(args); },
  });
  return base.$extends({
    name: "enkripsi-kolom",
    query: {
      user: tulis("user"),
      suratMasuk: tulis("suratMasuk"),
      disposisi: tulis("disposisi"),
      suratKeluar: tulis("suratKeluar"),
    } as never,
    // Dekripsi otomatis saat dibaca (berlaku juga untuk relasi yang di-include)
    result: {
      user: { noHp: { needs: { noHp: true }, compute: (r) => dekripsi(r.noHp) } },
      suratMasuk: {
        ringkasan: { needs: { ringkasan: true }, compute: (r) => dekripsi(r.ringkasan) },
        yayasanCatatan: { needs: { yayasanCatatan: true }, compute: (r) => dekripsi(r.yayasanCatatan) },
      },
      disposisi: {
        catatan: { needs: { catatan: true }, compute: (r) => dekripsi(r.catatan) },
        tanggapan: { needs: { tanggapan: true }, compute: (r) => dekripsi(r.tanggapan) },
      },
      suratKeluar: {
        isi: { needs: { isi: true }, compute: (r) => dekripsi(r.isi) },
        catatanVerifikasi: { needs: { catatanVerifikasi: true }, compute: (r) => dekripsi(r.catatanVerifikasi) },
      },
    },
  });
}

type Client = ReturnType<typeof buatClient>;
const globalForPrisma = globalThis as unknown as { prisma?: Client };

export const prisma = globalForPrisma.prisma ?? buatClient();
/** Klien tanpa enkripsi/dekripsi otomatis, hanya untuk migrasi enkripsi. */
export const prismaMentah = new PrismaClient();
export type { Prisma };

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
