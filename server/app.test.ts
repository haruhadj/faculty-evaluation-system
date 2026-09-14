import { describe, expect, it } from "vitest";
import { api } from "./app";

describe("Hono API", () => {
  it("exposes an unauthenticated health endpoint", async () => {
    const response = await api.request("/health");
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      service: "faculty-evaluation-api",
    });
  });

  it("protects application endpoints", async () => {
    const response = await api.request("/auth/me");
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      message: "Sign in to continue",
    });
  });
});
