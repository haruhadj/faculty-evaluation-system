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
  });
  it("produces a readable PDF for an empty report", async () => {
    const document = await PDFDocument.load(await performancePdf([]));
    expect(document.getPageCount()).toBe(1);
  });
});
