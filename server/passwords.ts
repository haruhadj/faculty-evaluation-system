import type { SupabaseClient } from "@supabase/supabase-js";
import { HTTPException } from "hono/http-exception";

export async function changePassword(
  admin: SupabaseClient,
  id: string,
  password: string,
  recoveryCodeHash?: string
) {
  const [account, profile] = await Promise.all([
    admin.auth.admin.getUserById(id),
    admin.from("profiles").select("session_version").eq("id", id).single(),
  ]);
  if (account.error || !account.data.user || profile.error || !profile.data) {
    throw new HTTPException(503, {
      message: "Account credentials could not be loaded. Try again.",
    });
  }

  const previousVersion = profile.data.session_version as number;
  const nextVersion = previousVersion + 1;
  const restricted = await admin
    .from("profiles")
    .update({ session_version: nextVersion, must_change_password: true })
    .eq("id", id)
    .eq("session_version", previousVersion)
    .select("id")
    .single();
  if (restricted.error || !restricted.data) {
    throw new HTTPException(409, {
      message:
        "The account changed while its password was being updated. Try again.",
    });
  }

  const changed = await admin.auth.admin.updateUserById(id, {
    password,
    app_metadata: {
      ...account.data.user.app_metadata,
      session_version: nextVersion,
    },
  });
  if (changed.error) {
    throw new HTTPException(503, {
      message:
        "The password could not be changed. The account remains restricted; ask an administrator to retry the reset.",
    });
  }

  if (recoveryCodeHash) {
    const recoveryCode = await admin
      .from("roster_credentials")
      .update({ recovery_code_hash: recoveryCodeHash })
      .eq("user_id", id)
      .select("user_id")
      .single();
    if (recoveryCode.error || !recoveryCode.data)
      throw new HTTPException(503, {
        message:
          "Your recovery code could not be saved. The account remains restricted; ask an administrator to retry the reset.",
      });
  }

  const cleared = await admin
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", id)
    .eq("session_version", nextVersion)
    .select("id")
    .single();
  if (cleared.error || !cleared.data) {
    throw new HTTPException(503, {
      message:
        "Password changed, but account setup could not finish. Contact an administrator.",
    });
  }
}
