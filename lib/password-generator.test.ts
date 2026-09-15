import { describe, expect, it } from "vitest";
import { generateTemporaryPassword } from "./password-generator";

describe("generateTemporaryPassword", () => {
  it("creates a password with the required character groups", () => {
    const password = generateTemporaryPassword();

    expect(password).toHaveLength(16);
    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[A-Z]/);
    expect(password).toMatch(/[2-9]/);
    expect(password).toMatch(/[!@#$%&*?]/);
  });

  it("rejects passwords shorter than the server minimum", () => {
    expect(() => generateTemporaryPassword(7)).toThrow("at least 8 characters");
  });
});
