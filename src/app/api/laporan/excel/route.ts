import ExcelJS from "exceljs";
import { bacaFilter, buatLaporan, type Tabel } from "@/lib/laporan";
import { inputDate } from "@/lib/format";
import { audit } from "@/lib/audit";
import { LOGO_JPEG_BASE64 } from "@/lib/logo";
import { userDariSession } from "../_user";
import { ALAMAT_INSTANSI, NAMA_INSTANSI } from "@/lib/instansi";

export const runtime = "nodejs";

const BORDER = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } } as const;

export async function GET(req: Request) {
  const user = await userDariSession();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const f = bacaFilter(Object.fromEntries(new URL(req.url).searchParams));
  const lap = await buatLaporan(user, f);

  const wb = new ExcelJS.Workbook();
  wb.creator = "Sistem Persuratan Dinas";
  const logoId = wb.addImage({ base64: LOGO_JPEG_BASE64, extension: "jpeg" });

  const kop = (ws: ExcelJS.Worksheet, lebarKolom: number) => {
    const akhir = String.fromCharCode(64 + Math.max(lebarKolom, 4));
    ws.addImage(logoId, { tl: { col: 0, row: 0 }, ext: { width: 60, height: 60 } });
    ws.getRow(1).height = 18;
    ws.mergeCells(`B1:${akhir}1`);
    ws.getCell("B1").value = NAMA_INSTANSI;
    ws.getCell("B1").font = { bold: true, size: 13 };
    ws.mergeCells(`B2:${akhir}2`);
    ws.getCell("B2").value = `${lap.judul} · Periode ${lap.periodeTeks}`;
    ws.getCell("B2").font = { bold: true };
    ws.mergeCells(`B3:${akhir}3`);
    ws.getCell("B3").value = lap.filterTeks.join(" · ") || ALAMAT_INSTANSI;
    ws.addRow([]);
  };

  const tulisTabel = (ws: ExcelJS.Worksheet, t: Tabel, judul = true) => {
    if (judul) ws.addRow([t.judul]).font = { bold: true, size: 12 };
    const h = ws.addRow(t.kolom);
    h.font = { bold: true };
    h.eachCell((c) => {
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD5ECE4" } };
      c.border = BORDER;
      c.alignment = { vertical: "middle", wrapText: true };
    });
    t.rows.forEach((r, i) => {
      const row = ws.addRow(r);
      if (t.adaTotal && i === t.rows.length - 1) row.font = { bold: true };
      row.eachCell({ includeEmpty: true }, (c, col) => {
        if (col > t.kolom.length) return;
        c.border = BORDER;
        c.alignment = { vertical: "top", wrapText: true };
      });
    });
    ws.addRow([]);
  };

  // Sheet 1: ringkasan angka + tabel rekap
  const rk = wb.addWorksheet("Rekap");
  kop(rk, 5);
  rk.addRow(["Indikator", "Nilai", "Keterangan"]).font = { bold: true };
  lap.kpi.forEach((k) => rk.addRow([k.label, k.nilai, k.sub ?? ""]));
  rk.addRow([]);
  lap.tabel.filter((t) => t.adaTotal || t.kolom.length <= 4).forEach((t) => tulisTabel(rk, t));
  [36, 14, 14, 14, 14, 14, 14, 16].forEach((w, i) => (rk.getColumn(i + 1).width = w));

  // Sheet daftar (rincian)
  lap.tabel.filter((t) => !t.adaTotal && t.kolom.length > 4).forEach((t) => {
    const ws = wb.addWorksheet(t.judul.slice(0, 31), { views: [{ state: "frozen", ySplit: 5 }] });
    kop(ws, t.kolom.length);
    tulisTabel(ws, t, false);
    t.lebar.forEach((w, i) => (ws.getColumn(i + 1).width = Math.max(6, Math.round(w * 11))));
  });

  const buf = await wb.xlsx.writeBuffer();
  await audit(user.id, "EXPORT_EXCEL", "Laporan", null, { jenis: f.jenis, dari: inputDate(f.dari), sampai: inputDate(f.sampai) });
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="laporan-${f.jenis}-${inputDate(f.dari)}-${inputDate(f.sampai)}.xlsx"`,
    },
  });
}
