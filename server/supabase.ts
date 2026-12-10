import {
  createClient,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";
import type { Role } from "@shared/schemas";
import { isLegacySchemaError } from "./schema-compat";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export type AuthProfile = {
  id: string;
  full_name: string;
  role: Role;
  archived_at?: string | null;
  must_change_password?: boolean;
  first_id_login_required?: boolean;
  activation_pending?: boolean;
  session_version?: number;
};

export function sessionVersionFromAccessToken(accessToken: string) {
  const payload = accessToken.split(".")[1];
  if (!payload) return null;

  try {
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { app_metadata?: { session_version?: unknown } };
    const sessionVersion = claims.app_metadata?.session_version;
    return typeof sessionVersion === "number" &&
      Number.isInteger(sessionVersion)
      ? sessionVersion
      : 0;
  } catch {
    return null;
  }
}

function assertSupabaseConfig() {
  if (!url || !publishableKey)
    throw new Error("Supabase configuration is missing");
}

export function createUserClient(accessToken: string) {
  assertSupabaseConfig();
  return createClient(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function createAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) return null;
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function authenticate(
  accessToken: string
): Promise<{ user: User; profile: AuthProfile; supabase: SupabaseClient }> {
  const supabase = createUserClient(accessToken);
  const { data: auth, error: authError } =
    await supabase.auth.getUser(accessToken);
  if (authError || !auth.user) throw new Error("UNAUTHENTICATED");
  let profileQuery = await supabase
    .from("profiles")
    .select(
      "id, full_name, role, archived_at, must_change_password, session_version, activation_pending, first_id_login_required"
    )
    .eq("id", auth.user.id)
    .single();
  if (profileQuery.error || !profileQuery.data) {
    const admin = createAdminClient();
    if (admin) {
      profileQuery = await admin
        .from("profiles")
        .select(
          "id, full_name, role, archived_at, must_change_password, session_version, activation_pending, first_id_login_required"
        )
        .eq("id", auth.user.id)
        .single();
    }
  }
  if (profileQuery.error && isLegacySchemaError(profileQuery.error)) {
    const admin = createAdminClient();
    if (admin) {
      profileQuery = await admin
        .from("profiles")
        .select(
          "id, full_name, role, archived_at, must_change_password, session_version"
        )
        .eq("id", auth.user.id)
        .single();
    }
  }
  const profile = profileQuery.data;
  const profileError = profileQuery.error;
  if (profileError || !profile) throw new Error("PROFILE_NOT_FOUND");
  if (profile.activation_pending || profile.first_id_login_required)
    throw new Error("PROFILE_NOT_FOUND");
  if (profile.archived_at) throw new Error("PROFILE_ARCHIVED");
  const sessionVersion = sessionVersionFromAccessToken(accessToken);
  if (
    sessionVersion === null ||
    sessionVersion !== (profile.session_version ?? 0)
  ) {
    throw new Error("SESSION_INVALIDATED");
  }
  return { user: auth.user, profile: profile as AuthProfile, supabase };
}
