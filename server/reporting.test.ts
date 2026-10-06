import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  createAdminClient: vi.fn(),
}));
vi.mock("./supabase", () => mocks);
import { api } from "./app";

type Row = Record<string, unknown>;

function database(tables: Record<string, Row[]>) {
  const from = vi.fn((table: string) => {
    let rows = [...(tables[table] ?? [])];
    let single = false;
    let start = 0;
    let end = Number.POSITIVE_INFINITY;
    const value = (row: Row, key: string) =>
      key
        .split(".")
        .reduce<unknown>((item, part) => (item as Row)?.[part], row);
    const query = {
      select: () => query,
      range: (from: number, to: number) => {
        start = from;
        end = to + 1;
        return query;
      },
      eq: (key: string, expected: unknown) => {
        rows = rows.filter(row => value(row, key) === expected);
        return query;
      },
      in: (key: string, expected: unknown[]) => {
        rows = rows.filter(row => expected.includes(value(row, key)));
        return query;
      },
      gte: (key: string, minimum: number) => {
        rows = rows.filter(row => Number(value(row, key)) >= minimum);
        return query;
      },
      order: () => query,
      limit: (count: number) => {
        rows = rows.slice(0, count);
        return query;
      },
      maybeSingle: () => {
        single = true;
        return query;
      },
      then: (resolve: (result: unknown) => unknown) =>
        Promise.resolve({
          data: single ? (rows[0] ?? null) : rows.slice(start, end),
          error: null,
          count: rows.length,
        }).then(resolve),
    };
    return query;
  });
  return { from };
}

function signIn(
  role = "admin",
  rpcResult: unknown = { data: true, error: null }
) {
  mocks.authenticate.mockResolvedValue({
    user: { id: "faculty-1" },
    profile: { id: "faculty-1", role },
    supabase: { rpc: async () => rpcResult },
  });
}

function request(path: string) {
  return api.request(path, { headers: { Authorization: "Bearer test" } });
}

describe("report release controls", () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => vi.unstubAllEnvs());

  it.each(["development", "production"])(
    "fails closed when reporting controls are missing in %s",
    async mode => {
      vi.stubEnv("NODE_ENV", mode);
      signIn("admin", {
        data: null,
        error: {
          code: "PGRST202",
          message: "Could not find the function reports_enabled",
        },
      });
      const response = await request("/reports/faculty-performance");
      expect(response.status).toBe(503);
      expect(mocks.createAdminClient).not.toHaveBeenCalled();
    }
  );

  it.each(["open", "frozen"])(
    "withholds scores and comments while allowing completion counts during a %s period",
    async state => {
      signIn("faculty");
      const admin = database({
        evaluation_periods: [{ id: "current", state }],
      });
      mocks.createAdminClient.mockReturnValue(admin);
      const response = await request("/dashboard/faculty-overview");
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        data: {
          availability: "collecting",
          responseCount: 0,
          assignedResponseCount: 0,
          overallScore: null,
          criteria: [],
          comments: [],
          categoryScores: [],
          history: [],
        },
      });
      expect(admin.from).not.toHaveBeenCalledWith("evaluation_scores");
    }
  );

  it("uses saved period weights and excludes cohorts below the release threshold", async () => {
    signIn();
    mocks.createAdminClient.mockReturnValue(
      database({
        evaluation_periods: [{ id: "closed", state: "closed" }],
        faculty_performance_summary: [
          { faculty_id: "released", period_id: "closed", response_count: 3 },
          { faculty_id: "protected", period_id: "closed", response_count: 2 },
        ],
        period_questions: [
          {
            period_id: "closed",
            criteria_id: "a",
            category_name: "Original category",
            weight: 3,
          },
          {
            period_id: "closed",
            criteria_id: "b",
            category_name: "Original category",
            weight: 1,
          },
        ],
        evaluation_scores: [
          {
            criteria_id: "a",
            rating: 4,
            form: { faculty_id: "released", period_id: "closed" },
            criteria: { weight: 1, category: { name: "Edited category" } },
          },
          {
            criteria_id: "b",
            rating: 1,
            form: { faculty_id: "released", period_id: "closed" },
            criteria: { weight: 3, category: { name: "Edited category" } },
          },
          {
            criteria_id: "a",
            rating: 1,
            form: { faculty_id: "protected", period_id: "closed" },
          },
        ],
      })
    );
    const response = await request("/reports/overview");
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      data: {
        categoryScores: [{ name: "Original category", score: 3.25 }],
        responseCount: 3,
        faculty: [{ faculty_id: "released" }],
      },
    });
  });
});
