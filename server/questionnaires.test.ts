import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  createAdminClient: vi.fn(),
}));
vi.mock("./supabase", () => mocks);
import { api } from "./app";

const questionId = "00000000-0000-4000-8000-000000000001";
const categoryId = "00000000-0000-4000-8000-000000000002";

describe("questionnaire administration", () => {
  beforeEach(() => vi.resetAllMocks());

  function request(path: string, input: unknown) {
    return api.request(path, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer test",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    });
  }

  function authenticate(supabase: unknown, role = "admin") {
    mocks.authenticate.mockResolvedValue({
      user: { id: "user" },
      profile: { role },
      supabase,
    });
  }

  it("rejects questionnaire changes by students", async () => {
    authenticate({}, "student");
    expect(
      (await request(`/criteria/${questionId}`, { weight: 2 })).status
    ).toBe(403);
  });

  it.each([{}, { weight: 0 }, { weight: -1 }, { description: " " }])(
    "rejects invalid question updates: %j",
    async input => {
      authenticate({});
      expect((await request(`/criteria/${questionId}`, input)).status).toBe(
        400
      );
    }
  );

  it("updates the question template for future periods", async () => {
    const update = vi
      .fn()
      .mockReturnValue({
        eq: () => ({
          select: () => ({
            single: async () => ({
              data: { id: questionId, weight: 2 },
              error: null,
            }),
          }),
        }),
      });
    authenticate({ from: () => ({ update }) });
    const response = await request(`/criteria/${questionId}`, { weight: 2 });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { id: questionId, weight: 2 },
    });
  });

  it("updates an unused category name and ordering", async () => {
    const update = vi
      .fn()
      .mockReturnValue({
        eq: () => ({
          select: () => ({
            single: async () => ({
              data: { id: categoryId, name: "Academic", order_index: 2 },
              error: null,
            }),
          }),
        }),
      });
    authenticate({
      from: (table: string) =>
        table === "criteria"
          ? { select: () => ({ eq: async () => ({ data: [], error: null }) }) }
          : { update },
    });
    const response = await request(`/criteria/categories/${categoryId}`, {
      name: "Academic",
      orderIndex: 2,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { id: categoryId, name: "Academic", order_index: 2 },
    });
  });
});
