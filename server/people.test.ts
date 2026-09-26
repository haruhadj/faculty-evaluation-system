import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  createAdminClient: vi.fn(),
}));
vi.mock("./supabase", () => mocks);
import { api } from "./app";

describe("student provisioning", () => {
  const input = {
    fullName: "New Student",
    email: "new@example.com",
    studentNumber: "S-100",
    course: "BSCS",
    yearLevel: 1,
  };
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.authenticate.mockResolvedValue({
      user: { id: "admin" },
      profile: { role: "admin" },
      supabase: {},
    });
  });

  function request(body = input) {
    return api.request("/students", {
      method: "POST",
      headers: {
        Authorization: "Bearer test",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  }

  it("stores an invited student in the students table", async () => {
    const inserts: Record<string, unknown> = {};
    const admin = {
      auth: {
        admin: {
          listUsers: vi
            .fn()
            .mockResolvedValue({ data: { users: [] }, error: null }),
          inviteUserByEmail: vi.fn().mockResolvedValue({
            data: { user: { id: "new-id" } },
            error: null,
          }),
        },
      },
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
        insert: (value: unknown) => {
          inserts[table] = value;
          return {
            error: null,
            select: () => ({
              single: async () => ({ data: value, error: null }),
            }),
          };
        },
      }),
    };
    mocks.createAdminClient.mockReturnValue(admin);
    const response = await request();
    expect(response.status).toBe(201);
    expect(inserts.students).toEqual({
      id: "new-id",
      student_number: "S-100",
      course: "BSCS",
      year_level: 1,
    });
    expect(inserts.student).toBeUndefined();
  });

  it("creates a student directly with an admin-provided temporary password", async () => {
    const inserts: Record<string, unknown> = {};
    const createUser = vi.fn().mockResolvedValue({
      data: { user: { id: "new-id" } },
      error: null,
    });
    const inviteUserByEmail = vi.fn();
    const admin = {
      auth: {
        admin: {
          listUsers: vi
            .fn()
            .mockResolvedValue({ data: { users: [] }, error: null }),
          createUser,
          inviteUserByEmail,
        },
      },
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
        insert: (value: unknown) => {
          inserts[table] = value;
          return {
            error: null,
            select: () => ({
              single: async () => ({ data: value, error: null }),
            }),
          };
        },
      }),
    };
    mocks.createAdminClient.mockReturnValue(admin);

    const password = "N0t-a-real-password!";
    const response = await request({ ...input, password });

    expect(response.status).toBe(201);
    expect(createUser).toHaveBeenCalledWith({
      email: input.email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: input.fullName,
        role: "student",
      },
    });
    expect(inserts.profiles).toEqual({
      id: "new-id",
      full_name: input.fullName,
      role: "student",
      must_change_password: true,
    });
    expect(inviteUserByEmail).not.toHaveBeenCalled();
  });

  it("does not invite a student when their student number already exists", async () => {
    const invite = vi.fn();
    mocks.createAdminClient.mockReturnValue({
      auth: { admin: { inviteUserByEmail: invite } },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: "existing" },
              error: null,
            }),
          }),
        }),
      }),
    });
    expect((await request()).status).toBe(409);
    expect(invite).not.toHaveBeenCalled();
  });

  it("rejects student-role account creation before provisioning", async () => {
    mocks.authenticate.mockResolvedValue({
      user: { id: "student" },
      profile: { role: "student" },
      supabase: {},
    });
    expect((await request()).status).toBe(403);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });
});
