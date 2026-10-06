import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  createAdminClient: vi.fn(),
}));
vi.mock("./supabase", () => mocks);
import { api } from "./app";

const accountId = "00000000-0000-4000-8000-000000000001";
const actorId = "00000000-0000-4000-8000-000000000002";

describe("credential administration", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.authenticate.mockResolvedValue({
      user: { id: actorId },
      profile: { role: "admin" },
      supabase: {
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: accountId, archived_at: null },
                error: null,
              }),
            }),
          }),
        }),
      },
    });
  });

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

  it("changes an account email after checking for duplicates", async () => {
    const updateUserById = vi.fn().mockResolvedValue({
      data: { user: { id: accountId } },
      error: null,
    });
    const insertActivity = vi.fn().mockResolvedValue({ error: null });
    mocks.createAdminClient.mockReturnValue({
      auth: {
        admin: {
          listUsers: vi.fn().mockResolvedValue({
            data: {
              users: [
                { id: accountId, email: "old@example.com" },
                { id: "other", email: "other@example.com" },
              ],
            },
            error: null,
          }),
          updateUserById,
        },
      },
      from: () => ({ insert: insertActivity }),
    });

    const response = await request(`/admin/accounts/${accountId}/email`, {
      email: "  NEW@example.com ",
      confirmEmail: "new@example.com",
    });

    expect(response.status).toBe(200);
    expect(updateUserById).toHaveBeenCalledWith(accountId, {
      email: "new@example.com",
      email_confirm: true,
    });
    expect(insertActivity).toHaveBeenCalledWith({
      actor_id: actorId,
      target_id: accountId,
      entity: "auth.users",
      action: "EMAIL_CHANGED",
    });
  });

  it("invalidates existing sessions while making an admin-set password immediately usable", async () => {
    const updateUserById = vi.fn().mockResolvedValue({
      data: { user: { id: accountId } },
      error: null,
    });
    const insertActivity = vi.fn().mockResolvedValue({ error: null });
    const updated = {
      eq: () => updated,
      select: () => updated,
      single: async () => ({ data: { id: accountId }, error: null }),
    };
    const restricted = vi.fn().mockReturnValue(updated);
    const selected = {
      eq: () => selected,
      single: async () => ({ data: { session_version: 0 }, error: null }),
    };
    mocks.createAdminClient.mockReturnValue({
      auth: {
        admin: {
          getUserById: vi.fn().mockResolvedValue({
            data: {
              user: {
                id: accountId,
                user_metadata: { full_name: "A User" },
                app_metadata: {},
              },
            },
            error: null,
          }),
          updateUserById,
        },
      },
      from: () => ({
        insert: insertActivity,
        update: restricted,
        select: () => selected,
      }),
    });

    const response = await request(`/admin/accounts/${accountId}/password`, {
      password: "Temporary-N0t-logged!",
    });

    expect(response.status).toBe(200);
    expect(updateUserById).toHaveBeenCalledWith(accountId, {
      password: "Temporary-N0t-logged!",
      app_metadata: { session_version: 1 },
    });
    expect(restricted).toHaveBeenCalledWith({
      must_change_password: true,
      session_version: 1,
    });
    expect(insertActivity).toHaveBeenCalledWith({
      actor_id: actorId,
      target_id: accountId,
      entity: "auth.users",
      action: "PASSWORD_RESET",
    });
  });
});

describe("assignment rules", () => {
  const periodId = "00000000-0000-4000-8000-000000000010";
  const facultyId = "00000000-0000-4000-8000-000000000011";

  function createQuery(result: unknown) {
    let start = 0;
    let end = Number.POSITIVE_INFINITY;
    const query: any = {
      select: vi.fn(() => query),
      eq: vi.fn(() => query),
      is: vi.fn(() => query),
      order: vi.fn(() => query),
      range: vi.fn((from: number, to: number) => {
        start = from;
        end = to + 1;
        return query;
      }),
      maybeSingle: vi.fn(async () => ({ data: result, error: null })),
      single: vi.fn(async () => ({ data: { id: "rule-id" }, error: null })),
    };
    query.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve(
        resolve({
          data: Array.isArray(result) ? result.slice(start, end) : result,
          error: null,
        })
      );
    return query;
  }

  function request(body: unknown) {
    return api.request("/admin/assignment-rules", {
      method: "POST",
      headers: {
        Authorization: "Bearer test",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  }

  it("assigns every matching active student and saves the rule", async () => {
    const ruleUpsert = vi.fn(() => createQuery({ id: "rule-id" }));
    const assignmentUpsert = vi.fn(async () => ({ data: null, error: null }));
    mocks.authenticate.mockResolvedValue({
      user: { id: actorId },
      profile: { role: "admin" },
      supabase: {
        from: (table: string) => {
          if (table === "evaluation_periods")
            return createQuery({ id: periodId, is_active: true });
          if (table === "evaluation_assignment_rules")
            return { upsert: ruleUpsert };
          if (table === "students") {
            const query = createQuery([
              { id: "student-1", course: "BSCS", year_level: 1 },
              { id: "student-2", course: "BSCS", year_level: 1 },
            ]);
            return query;
          }
          return { upsert: assignmentUpsert };
        },
      },
    });

    const response = await request({
      facultyId,
      periodId,
      studentCourse: "BSCS",
      yearLevel: 1,
      courseCode: "CS101",
    });

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      data: { ruleId: "rule-id", matchedStudents: 2 },
    });
    expect(ruleUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        faculty_id: facultyId,
        period_id: periodId,
        student_course: "BSCS",
        year_level: 1,
        course_code: "CS101",
      }),
      { onConflict: "faculty_id,period_id,rule_key" }
    );
    expect(assignmentUpsert).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ student_id: "student-1" }),
        expect.objectContaining({ student_id: "student-2" }),
      ]),
      { onConflict: "faculty_id,student_id,period_id", ignoreDuplicates: true }
    );
  });

  it("rejects bulk assignment rules for closed periods", async () => {
    mocks.authenticate.mockResolvedValue({
      user: { id: actorId },
      profile: { role: "admin" },
      supabase: {
        from: () => createQuery({ id: periodId, is_active: false }),
      },
    });

    const response = await request({ facultyId, periodId });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      message: "Bulk assignments are available only for the open period",
    });
  });
});
