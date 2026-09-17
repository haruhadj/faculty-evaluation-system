import type { SupabaseClient } from "@supabase/supabase-js";
import { HTTPException } from "hono/http-exception";

export async function deleteAccount(
  databaseClient: SupabaseClient,
  adminClient: SupabaseClient,
  id: string
) {
  const account = await adminClient.auth.admin.getUserById(id);
  if (account.error || !account.data.user)
    throw new HTTPException(404, { message: "Account not found" });

  const deletedRecords = await databaseClient.rpc("delete_account", {
    p_id: id,
  });
  if (deletedRecords.error)
    throw new HTTPException(400, { message: deletedRecords.error.message });

  const deletedUser = await adminClient.auth.admin.deleteUser(id, false);
  if (deletedUser.error)
    throw new HTTPException(503, {
      message:
        "The account records were deleted, but its sign-in identity could not be removed. Try deleting it again.",
    });
}
