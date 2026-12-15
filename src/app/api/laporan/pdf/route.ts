import PDFDocument from "pdfkit";
import { bacaFilter, buatLaporan, type Tabel } from "@/lib/laporan";
import { inputDate, tglJam } from "@/lib/format";
import { audit } from "@/lib/audit";
import { logoBuffer } from "@/lib/logo";
import { userDariSession } from "../_user";
import { ALAMAT_INSTANSI, NAMA_INSTANSI } from "@/lib/instansi";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const user = await userDariSession();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const f = bacaFilter(Object.fromEntries(new URL(req.url).searchParams));
  const lap = await buatLaporan(user, f);

  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36, bufferPages: true });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));

  const x0 = doc.page.margins.left;
  const lebarHalaman = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const bawah = () => doc.page.height - doc.page.margins.bottom - 14;

  // Kop dengan logo
  const yKop = doc.y;
  doc.image(logoBuffer(), x0, yKop, { width: 56, height: 56 });
  doc.font("Helvetica-Bold").fontSize(15).text(NAMA_INSTANSI, x0 + 64, yKop + 8, { width: lebarHalaman - 128, align: "center" });
  doc.font("Helvetica").fontSize(9).text(ALAMAT_INSTANSI, x0 + 64, doc.y + 2, { width: lebarHalaman - 128, align: "center" });
  doc.y = yKop + 62;
  doc.moveTo(x0, doc.y).lineTo(x0 + lebarHalaman, doc.y).lineWidth(2).stroke();
  doc.moveTo(x0, doc.y + 3).lineTo(x0 + lebarHalaman, doc.y + 3).lineWidth(0.5).stroke();
  doc.y += 12;
  doc.x = x0;

  doc.font("Helvetica-Bold").fontSize(13).text(lap.judul.toUpperCase(), x0, doc.y, { width: lebarHalaman, align: "center" });
  doc.font("Helvetica").fontSize(10).text(`Periode ${lap.periodeTeks}`, { width: lebarHalaman, align: "center" });
  if (lap.filterTeks.length) doc.fontSize(9).text(lap.filterTeks.join(" · "), { width: lebarHalaman, align: "center" });
  doc.moveDown(0.8);

  // Kotak indikator
  const kw = (lebarHalaman - 8 * (lap.kpi.length - 1)) / lap.kpi.length;
  const yk = doc.y;
  lap.kpi.forEach((k, i) => {
    const x = x0 + i * (kw + 8);
    doc.lineWidth(0.5).roundedRect(x, yk, kw, 46, 4).stroke();
    doc.font("Helvetica").fontSize(8).fillColor("#475569").text(k.label, x + 8, yk + 6, { width: kw - 16 });
    doc.font("Helvetica-Bold").fontSize(15).fillColor(k.warn ? "#dc2626" : "#0d5c4a").text(String(k.nilai), x + 8, yk + 18, { width: kw - 16 });
    if (k.sub) doc.font("Helvetica").fontSize(7).fillColor("#475569").text(k.sub, x + 8, yk + 36, { width: kw - 16 });
  });
  doc.fillColor("#000");
  doc.x = x0;
  doc.y = yk + 58;

  const gambarTabel = (t: Tabel) => {
    const lebarTotal = t.kolom.length <= 4 ? Math.min(lebarHalaman, 380) : lebarHalaman;
    const sum = t.lebar.reduce((a, b) => a + b, 0);
    const w = t.lebar.map((l) => (l / sum) * lebarTotal);
    const baris = (vals: (string | number)[], gaya: "head" | "total" | "isi") => {
      doc.font(gaya === "isi" ? "Helvetica" : "Helvetica-Bold").fontSize(8);
      const teks = vals.map(String);
      const h = Math.max(...teks.map((v, i) => doc.heightOfString(v, { width: w[i] - 6 }))) + 6;
      if (doc.y + h > bawah()) {
        doc.addPage();
        if (gaya !== "head") baris(t.kolom, "head");
      }
      const y = doc.y;
      let x = x0;
      teks.forEach((v, i) => {
        doc.lineWidth(0.5);
        if (gaya === "head") doc.rect(x, y, w[i], h).fillAndStroke("#d5ece4", "#000");
        else if (gaya === "total") doc.rect(x, y, w[i], h).fillAndStroke("#f1f5f9", "#000");
        else doc.rect(x, y, w[i], h).stroke();
        doc.fillColor("#000").text(v, x + 3, y + 3, { width: w[i] - 6, align: typeof vals[i] === "number" && i > 0 ? "right" : "left" });
        x += w[i];
      });
      doc.x = x0;
      doc.y = y + h;
    };
    if (doc.y + 50 > bawah()) doc.addPage();
    doc.font("Helvetica-Bold").fontSize(10).text(t.judul, x0, doc.y);
    doc.moveDown(0.3);
    baris(t.kolom, "head");
    if (!t.rows.length) {
      doc.font("Helvetica-Oblique").fontSize(8).text("Tidak ada data pada periode ini.", x0, doc.y + 3);
      doc.moveDown(0.5);
    }
    t.rows.forEach((r, i) => baris(r, t.adaTotal && i === t.rows.length - 1 ? "total" : "isi"));
    doc.moveDown(1);
  };
  lap.tabel.forEach(gambarTabel);

  // Nomor halaman & keterangan cetak
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    const mb = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const y = doc.page.height - mb - 4;
    doc.font("Helvetica").fontSize(7).fillColor("#64748b");
    doc.text(`Dicetak oleh ${user.name} · ${tglJam(new Date())}`, x0, y, { width: lebarHalaman / 2, lineBreak: false });
    doc.text(`Halaman ${i + 1} dari ${range.count}`, x0 + lebarHalaman / 2, y, { width: lebarHalaman / 2, align: "right", lineBreak: false });
    doc.page.margins.bottom = mb;
  }
  doc.end();
  const buf = await done;

  await audit(user.id, "EXPORT_PDF", "Laporan", null, { jenis: f.jenis, dari: inputDate(f.dari), sampai: inputDate(f.sampai) });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="laporan-${f.jenis}-${inputDate(f.dari)}-${inputDate(f.sampai)}.pdf"`,
    },
  });
}
