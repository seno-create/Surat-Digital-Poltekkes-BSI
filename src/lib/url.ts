import { headers } from "next/headers";

/** URL dasar aplikasi (mis. https://surat-digital-poltekkes-bsi.vercel.app). */
export async function baseUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
  return (process.env.NEXTAUTH_URL ?? "").replace(/\/$/, "");
}
