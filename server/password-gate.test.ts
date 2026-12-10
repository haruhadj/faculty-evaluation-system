import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  createAdminClient: vi.fn(),
  getDb: vi.fn(),
}));
vi.mock("./supabase", () => mocks);
vi.mock("./db", async importOriginal => ({
  ...(await importOriginal<typeof import("./db")>()),
  getDb: mocks.getDb,
}));
import { api } from "./app";

const userId = "00000000-0000-4000-8000-000000000001";

function request(path: string, method = "GET", body?: unknown) {
  return api.request(path, {
    method,
    headers: {
      Authorization: "Bearer active-token",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe("live password-change gate", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getDb.mockReturnValue({ execute: vi.fn().mockResolvedValue([]) });
    mocks.authenticate.mockResolvedValue({
      user: { id: userId, email: "student@example.test" },
      profile: {
        id: userId,
        full_name: "Test Student",
        role: "student",
        must_change_password: true,
      },
      supabase: {},
    });
  });

  it("blocks ordinary API access while still allowing account status", async () => {
    const blocked = await request("/evaluations/pending");
    expect(blocked.status).toBe(403);
    await expect(blocked.json()).resolves.toMatchObject({
      code: "PASSWORD_CHANGE_REQUIRED",
    });

    const status = await request("/auth/me");
    expect(status.status).toBe(200);
    await expect(status.json()).resolves.toMatchObject({
      password_change_required: true,
    });

    const proxiedStatus = await request("/api/auth/me");
    expect(proxiedStatus.status).toBe(404);
  });

  it("keeps the account restricted if clearing its database flag fails", async () => {
    const updateUserById = vi.fn().mockResolvedValue({ error: null });
    const selected = {
      eq: () => selected,
      single: async () => ({ data: { session_version: 0 }, error: null }),
      maybeSingle: async () => ({
        data: { student_number: "S-100" },
        error: null,
      }),
    };
    const reserved = {
      eq: () => reserved,
      select: () => reserved,
      single: async () => ({ data: { id: userId }, error: null }),
    };
    const failed = {
      eq: () => failed,
      select: () => failed,
      single: async () => ({
        data: null,
        error: { message: "database unavailable" },
      }),
    };
    const updateProfile = vi
      .fn()
      .mockReturnValueOnce(reserved)
      .mockReturnValueOnce(failed);
    mocks.createAdminClient.mockReturnValue({
      auth: {
        admin: {
          updateUserById,
          getUserById: async () => ({
            data: { user: { id: userId, app_metadata: {} } },
            error: null,
          }),
        },
      },
      from: () => ({ update: updateProfile, select: () => selected }),
    });

    const response = await request("/auth/password", "PATCH", {
      password: "A sufficiently long password!",
    });
    expect(response.status).toBe(503);
    expect(updateUserById).toHaveBeenCalledWith(userId, {
      password: "A sufficiently long password!",
      app_metadata: { session_version: 1 },
    });
    expect(updateProfile).toHaveBeenCalledWith({ must_change_password: false });
  });
});

describe("response confidentiality endpoints", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.authenticate.mockResolvedValue({
      user: { id: userId },
      profile: { id: userId, role: "admin", must_change_password: false },
      supabase: {},
    });
  });

  it("does not expose an individual response to administrators", async () => {
    const response = await request(
      "/evaluations/00000000-0000-4000-8000-000000000009"
    );
    expect(response.status).toBe(404);
  });

  it("rejects free-text reset notes and invalid reason categories", async () => {
    const path = "/evaluations/00000000-0000-4000-8000-000000000009/reset";
    const withNote = await request(path, "POST", {
      reason_category: "technical_issue",
      note: "A student name must not enter the audit log",
    });
    expect(withNote.status).toBe(400);

    const invalid = await request(path, "POST", { reason_category: "other" });
    expect(invalid.status).toBe(400);
  });
});

describe("Google identity state", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.authenticate.mockResolvedValue({
      user: {
        id: userId,
        identities: [
          {
            provider: "google",
            identity_data: { email: "personal@example.test" },
          },
        ],
      },
      profile: { id: userId, role: "faculty", must_change_password: false },
      supabase: {},
    });
  });

  it("derives and audits a Google link from the verified user identity", async () => {
    const select = vi.fn().mockReturnValue({
      eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
    });
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const insert = vi.fn().mockResolvedValue({ error: null });
    mocks.createAdminClient.mockReturnValue({
      from: (table: string) => {
        if (table === "auth_provider_states") return { select, upsert };
        return { insert };
      },
    });

    const response = await request("/auth/identity-state", "PUT");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      google_identity: { provider: "google", email: "personal@example.test" },
    });
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: userId,
        google_email: "personal@example.test",
      })
    );
    expect(insert).toHaveBeenCalledWith({
      actor_id: userId,
      target_id: userId,
      entity: "auth.users",
      action: "GOOGLE_LINKED",
    });
  });
});
