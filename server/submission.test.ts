import { beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  createAdminClient: vi.fn(),
  getDb: vi.fn(),
}));
vi.mock("./supabase", () => ({
  authenticate: mocks.authenticate,
  createAdminClient: mocks.createAdminClient,
}));
vi.mock("./db", async importOriginal => ({
  ...(await importOriginal<typeof import("./db")>()),
  getDb: mocks.getDb,
}));
import { api } from "./app";
const periodId = "00000000-0000-4000-8000-000000000010";
const input = {
  facultyId: "00000000-0000-4000-8000-000000000011",
  periodId,
  scores: [{ criteriaId: "00000000-0000-4000-8000-000000000012", rating: 4 }],
};
const request = (body: unknown) =>
  api.request("/evaluations", {
    method: "POST",
    headers: {
      Authorization: "Bearer test",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.authenticate.mockResolvedValue({
    user: { id: "student" },
    profile: { id: "student", role: "student", session_version: 2 },
    supabase: {},
  });
});

function database(activePeriod: string) {
  const submit = vi.fn().mockResolvedValue([{ id: "submitted-form" }]);
  const dialect = new PgDialect();
  const execute = async (statement: Parameters<PgDialect["sqlToQuery"]>[0]) => {
    const query = dialect.sqlToQuery(statement);
    if (query.sql.includes("submit_evaluation")) return submit(query.params);
    if (query.sql.includes("evaluation_periods")) return [{ id: activePeriod }];
    return [];
  };
  mocks.getDb.mockReturnValue({
    transaction: async (work: (tx: { execute: typeof execute }) => unknown) =>
      work({ execute }),
  });
  return submit;
}

describe("evaluation submission period binding", () => {
  it("does not put a stale form into a newly opened period", async () => {
    const submit = database("another-period");
    const response = await request(input);
    expect(response.status).toBe(409);
    expect(submit).not.toHaveBeenCalled();
  });
  it("accepts a complete submission for the period displayed to the student", async () => {
    const submit = database(periodId);
    const response = await request(input);
    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ data: "submitted-form" });
    expect(submit).toHaveBeenCalledOnce();
  });
  it("requires an explicit period", async () => {
    const response = await request({
      facultyId: input.facultyId,
      scores: input.scores,
    });
    expect(response.status).toBe(400);
    expect(mocks.getDb).not.toHaveBeenCalled();
  });
});
