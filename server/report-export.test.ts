import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { performanceCsv, performancePdf } from "./report-export";
describe("report exports", () => {
  it("escapes spreadsheet formulas and quoted names", () => {
    const csv = performanceCsv([
      {
        faculty_name: '=HYPERLINK("x")',
        department: "BSCS",
        position: "Instructor",
        period_id: "period",
        response_count: 2,
        overall_score: 3.25,
        interpretation: "Strongly Agree",
      },
    ]);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("3.25");
    expect(csv).toContain("Confidential aggregate report");
  });
  it("produces a readable PDF for an empty report", async () => {
    const document = await PDFDocument.load(await performancePdf([]));
    expect(document.getPageCount()).toBe(1);
  });
  const row = {
    faculty_name: "José Łukasz Nguyễn 王明",
    department: "Επιστήμη — Наука",
    position: "Instructor",
    period_id: "period",
    response_count: 2,
    overall_score: 3.25,
    interpretation: "Strongly Agree",
  };
  it("embeds fonts for extended Latin, Greek, Cyrillic and Chinese names", async () => {
    const document = await PDFDocument.load(await performancePdf([row]));
    expect(document.getPageCount()).toBe(1);
  });
  it("paginates long names and reports", async () => {
    const document = await PDFDocument.load(
      await performancePdf(
        Array.from({ length: 20 }, () => ({
          ...row,
          faculty_name: "王".repeat(120),
        }))
      )
    );
    expect(document.getPageCount()).toBeGreaterThan(1);
  });
  it("rejects missing glyphs instead of silently changing names", async () => {
    await expect(
      performancePdf([{ ...row, faculty_name: "Name \u{10FFFF}" }])
    ).rejects.toThrow("Export CSV");
  });
});
