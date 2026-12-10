import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { changePassword } from "./passwords";

function client({ conflict = false, authFailure = false } = {}) {
  const selected = {
    eq: () => selected,
    single: async () => ({ data: { session_version: 3 }, error: null }),
  };
  const updated = {
    eq: () => updated,
    select: () => updated,
    single: async () =>
      conflict
        ? { data: null, error: { message: "No matching version" } }
        : { data: { id: "user" }, error: null },
  };
  const update = vi.fn(() => updated);
  const recoveryUpdate = vi.fn(() => updated);
  const updateUserById = vi.fn().mockResolvedValue({
    error: authFailure ? { message: "Service unavailable" } : null,
  });
  const admin = {
    auth: {
      admin: {
        getUserById: async () => ({
          data: {
            user: { app_metadata: { provider: "email", session_version: 2 } },
          },
          error: null,
        }),
        updateUserById,
      },
    },
    from: (table: string) => ({
      select: () => selected,
      update: table === "roster_credentials" ? recoveryUpdate : update,
    }),
  };
  return {
    admin: admin as unknown as SupabaseClient,
    update,
    updateUserById,
    recoveryUpdate,
  };
}

describe("password changes", () => {
  it("reserves the database version and preserves other identity metadata", async () => {
    const { admin, update, updateUserById } = client();
    await changePassword(admin, "user", "New-private-password!");
    expect(update).toHaveBeenNthCalledWith(1, {
      session_version: 4,
      must_change_password: true,
    });
    expect(updateUserById).toHaveBeenCalledWith("user", {
      password: "New-private-password!",
      app_metadata: { provider: "email", session_version: 4 },
    });
    expect(update).toHaveBeenNthCalledWith(2, { must_change_password: false });
  });
  it("stores the new backup-code hash before completing first-time setup", async () => {
    const { admin, update, recoveryUpdate } = client();
    await changePassword(
      admin,
      "user",
      "New-private-password!",
      "hashed-backup-code"
    );

    expect(recoveryUpdate).toHaveBeenCalledWith({
      recovery_code_hash: "hashed-backup-code",
    });
    expect(update).toHaveBeenNthCalledWith(2, { must_change_password: false });
  });
  it("rejects a competing reset before changing credentials", async () => {
    const { admin, updateUserById } = client({ conflict: true });
    await expect(
      changePassword(admin, "user", "New-private-password!")
    ).rejects.toMatchObject({ status: 409 });
    expect(updateUserById).not.toHaveBeenCalled();
  });
  it("keeps the account restricted if the identity service fails", async () => {
    const { admin, update } = client({ authFailure: true });
    await expect(
      changePassword(admin, "user", "New-private-password!")
    ).rejects.toMatchObject({ status: 503 });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({
      session_version: 4,
      must_change_password: true,
    });
  });
});
