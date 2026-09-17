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
    });

    expect(response.status).toBe(200);
    expect(updateUserById).toHaveBeenCalledWith(accountId, {
      email: "new@example.com",
      email_confirm: true,
    });
    expect(insertActivity).toHaveBeenCalledWith({
      actor_id: actorId,
      entity: "auth.users",
      action: "EMAIL_CHANGED",
    });
  });

  it("marks a reset password as temporary without recording the password", async () => {
    const updateUserById = vi.fn().mockResolvedValue({
      data: { user: { id: accountId } },
      error: null,
    });
    const insertActivity = vi.fn().mockResolvedValue({ error: null });
    mocks.createAdminClient.mockReturnValue({
      auth: {
        admin: {
          getUserById: vi.fn().mockResolvedValue({
            data: {
              user: {
                id: accountId,
                user_metadata: { full_name: "A User" },
              },
            },
            error: null,
          }),
          updateUserById,
        },
      },
      from: () => ({ insert: insertActivity }),
    });

    const response = await request(`/admin/accounts/${accountId}/password`, {
      password: "Temporary-N0t-logged!",
    });

    expect(response.status).toBe(200);
    expect(updateUserById).toHaveBeenCalledWith(accountId, {
      password: "Temporary-N0t-logged!",
      user_metadata: {
        full_name: "A User",
        force_password_change: true,
      },
    });
    expect(insertActivity).toHaveBeenCalledWith({
      actor_id: actorId,
      entity: "auth.users",
      action: "PASSWORD_RESET",
    });
  });
});
