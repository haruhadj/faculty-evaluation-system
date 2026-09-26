import { PDFDocument } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { HTTPException } from "hono/http-exception";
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
const confidentialityNotice =
  "Confidential aggregate report: identity fields are removed. Do not use this report for employment or disciplinary decisions.";

export function performanceCsv(rows: PerformanceRow[]) {
  return Papa.unparse(
    rows.map(row => ({
      ...row,
      confidentiality_notice: confidentialityNotice,
    })),
    {
      columns: [
        "faculty_name",
        "department",
        "position",
        "period_id",
        "response_count",
        "overall_score",
        "interpretation",
        "confidentiality_notice",
      ],
      escapeFormulae: true,
    }
  );
}
export async function performancePdf(rows: PerformanceRow[]) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const fonts = await Promise.all(
    ["DejaVuSans.ttf", "DroidSansFallbackFull.ttf"].map(async name =>
      pdf.embedFont(await readFile(join(process.cwd(), "server/fonts", name)), {
        // Droid's composite CJK outlines must remain intact when embedded.
        subset: name !== "DroidSansFallbackFull.ttf",
      })
    )
  );
  const characterSets = fonts.map(font => new Set(font.getCharacterSet()));
  const fontFor = (character: string) => {
    const index = characterSets.findIndex(set =>
      set.has(character.codePointAt(0)!)
    );
    if (index < 0)
      throw new HTTPException(422, {
        message:
          "This report contains characters the PDF fonts cannot render. Export CSV to preserve the original text.",
      });
    return fonts[index];
  };
  let page = pdf.addPage();
  let y = 790;
  const draw = (text: string, size = 11) => {
    const safe = text.normalize("NFC").replace(/\s+/gu, " ");
    let line = "";
    let width = 0;
    for (const character of safe) {
      const characterWidth = fontFor(character).widthOfTextAtSize(
        character,
        size
      );
      if (width + characterWidth > 490 && line) {
        print(line);
        line = "";
        width = 0;
      }
      line += character;
      width += characterWidth;
    }
    print(line);
    function print(value: string) {
      if (y < 50) {
        page = pdf.addPage();
        y = 790;
      }
      // Keep runs together so the embedded font can shape supported scripts.
      let x = 50;
      let run = "";
      let currentFont = fonts[0];
      const flush = () => {
        if (!run) return;
        page.drawText(run, { x, y, font: currentFont, size });
        x += currentFont.widthOfTextAtSize(run, size);
        run = "";
      };
      for (const character of value) {
        const font = fontFor(character);
        if (font !== currentFont) {
          flush();
          currentFont = font;
        }
        run += character;
      }
      flush();
      y -= size + 7;
    }
  };
  draw("Faculty performance report", 18);
  draw(confidentialityNotice, 9);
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
