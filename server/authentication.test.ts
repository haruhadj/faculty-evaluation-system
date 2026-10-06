import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@supabase/supabase-js", () => mocks);

function token(version: number) {
  return `header.${Buffer.from(JSON.stringify({ app_metadata: { session_version: version } })).toString("base64url")}.signature`;
}

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
});
afterEach(() => vi.unstubAllEnvs());

function client(profile: unknown, error: unknown = null) {
  const single = vi.fn().mockResolvedValue({ data: profile, error });
  mocks.createClient.mockReturnValue({
    auth: {
      getUser: async () => ({ data: { user: { id: "student" } }, error: null }),
    },
    from: () => ({ select: () => ({ eq: () => ({ single }) }) }),
  });
  return single;
}

describe("live authentication state", () => {
  it("rejects a formerly valid JWT after its session version changes", async () => {
    client({ id: "student", role: "student", session_version: 2 });
    const { authenticate } = await import("./supabase");
    await expect(authenticate(token(1))).rejects.toThrow("SESSION_INVALIDATED");
    await expect(authenticate(token(2))).resolves.toMatchObject({
      profile: { session_version: 2 },
    });
  });

  it.each(["development", "production"])(
    "does not bypass missing authorization columns in %s",
    async mode => {
      vi.stubEnv("NODE_ENV", mode);
      const single = client(null, {
        code: "42703",
        message: "column session_version does not exist",
      });
      const { authenticate } = await import("./supabase");
      await expect(authenticate(token(0))).rejects.toThrow("PROFILE_NOT_FOUND");
      expect(single).toHaveBeenCalledTimes(1);
    }
  );

  it("denies an archived account even with a current JWT", async () => {
    client({
      id: "student",
      role: "student",
      session_version: 0,
      archived_at: "2026-01-01",
    });
    const { authenticate } = await import("./supabase");
    await expect(authenticate(token(0))).rejects.toThrow("PROFILE_ARCHIVED");
  });
});
