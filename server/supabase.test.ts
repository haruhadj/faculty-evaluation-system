import { describe, expect, it } from "vitest";
import { sessionVersionFromAccessToken } from "./supabase";

function accessTokenWithSessionVersion(sessionVersion: unknown) {
  const payload = Buffer.from(
    JSON.stringify({ app_metadata: { session_version: sessionVersion } })
  ).toString("base64url");
  return `header.${payload}.signature`;
}

describe("session-version authorization", () => {
  it("reads the signed session version from an access token", () => {
    expect(
      sessionVersionFromAccessToken(accessTokenWithSessionVersion(2))
    ).toBe(2);
  });

  it("treats legacy tokens as the initial session version", () => {
    expect(
      sessionVersionFromAccessToken(accessTokenWithSessionVersion("2"))
    ).toBe(0);
  });

  it("rejects malformed access tokens", () => {
    expect(sessionVersionFromAccessToken("not-a-jwt")).toBeNull();
  });
});
