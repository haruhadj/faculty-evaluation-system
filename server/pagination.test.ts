import { describe, expect, it } from "vitest";
import { readAllRows } from "./pagination";

describe("complete report datasets", () => {
  it("reads beyond the service row cap even when it is smaller than the requested page", async () => {
    const rows = Array.from({ length: 1205 }, (_, id) => ({ id }));
    const result = await readAllRows(async (from, to) => ({
      data: rows.slice(from, Math.min(to + 1, from + 200)),
      error: null,
    }));
    expect(result.data).toEqual(rows);
  });
  it("fails instead of returning an incomplete report when a later page fails", async () => {
    await expect(
      readAllRows(async from =>
        from === 0
          ? { data: [{ id: 1 }], error: null }
          : { data: null, error: { message: "Connection lost" } }
      )
    ).rejects.toThrow("complete dataset");
  });
});
