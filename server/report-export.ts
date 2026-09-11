import { PDFDocument, StandardFonts } from "pdf-lib";
import Papa from "papaparse";

export type PerformanceRow = {
  faculty_name: string;
  department: string;
  position: string;
  response_count: number;
  overall_score: number;
  interpretation: string;
  period_id: string;
};
export function performanceCsv(rows: PerformanceRow[]) {
  return Papa.unparse(rows, {
    columns: [
      "faculty_name",
      "department",
      "position",
      "period_id",
      "response_count",
      "overall_score",
      "interpretation",
    ],
    escapeFormulae: true,
  });
}
export async function performancePdf(rows: PerformanceRow[]) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  let page = pdf.addPage();
  let y = 790;
  const draw = (text: string, size = 11) => {
    // The built-in font covers Latin-1. Unsupported characters remain visible as replacement marks.
    const safe = text.replace(/[^\x20-\x7e\xa0-\xff]/g, "?");
    const words = safe.split(" ");
    let line = "";
    for (const word of words) {
      if (font.widthOfTextAtSize(`${line} ${word}`, size) > 490 && line) {
        print(line);
        line = word;
      } else line += `${line ? " " : ""}${word}`;
    }
    print(line);
    function print(value: string) {
      if (y < 50) {
        page = pdf.addPage();
        y = 790;
      }
      page.drawText(value, { x: 50, y, font, size });
      y -= size + 7;
    }
  };
  draw("Faculty performance report", 18);
  draw(`${rows.length} faculty-period results`);
  y -= 10;
  if (!rows.length) draw("No scored evaluations match these filters.");
  rows.forEach((row, index) => {
    draw(`${index + 1}. ${row.faculty_name}`, 13);
    draw(`${row.department} | ${row.position}`);
    draw(`Period: ${row.period_id}`);
    draw(
      `${Number(row.overall_score).toFixed(2)} / 4 | ${row.interpretation} | ${row.response_count} responses`
    );
    y -= 12;
  });
  return pdf.save();
}
