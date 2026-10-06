import "dotenv/config";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { api } from "../server/app";

const requiredEnvironment = (name: string) => {
  const value = process.env[name]?.trim();
  assert(value, `${name} is required`);
  return value;
};

assert.equal(
  process.env.VERIFY_STAGING_CONFIRM,
  "synthetic-only",
  "VERIFY_STAGING_CONFIRM=synthetic-only is required"
);

const url = requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL");
const publishableKey = requiredEnvironment(
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
);
const service = createClient(
  url,
  requiredEnvironment("SUPABASE_SERVICE_ROLE_KEY"),
  {
    auth: { persistSession: false, autoRefreshToken: false },
  }
);
const adminEmail = requiredEnvironment("VERIFY_ADMIN_EMAIL");
const adminPassword = requiredEnvironment("VERIFY_ADMIN_PASSWORD");
const studentEmail = requiredEnvironment("VERIFY_STUDENT_EMAIL");
const originalPassword = requiredEnvironment("VERIFY_STUDENT_PASSWORD");
const temporaryPassword = "Staging-reset-only-2026!";

function userClient() {
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signIn(
  client: ReturnType<typeof userClient>,
  email: string,
  password: string
) {
  const result = await client.auth.signInWithPassword({ email, password });
  if (result.error || !result.data.session || !result.data.user)
    throw result.error ?? new Error(`Could not sign in as ${email}`);
  return result.data;
}

const firstStudent = userClient();
const secondStudent = userClient();
const administrator = userClient();
const first = await signIn(firstStudent, studentEmail, originalPassword);
const second = await signIn(secondStudent, studentEmail, originalPassword);
const admin = await signIn(administrator, adminEmail, adminPassword);

try {
  const restricted = await service
    .from("profiles")
    .update({ must_change_password: true })
    .eq("id", first.user.id);
  if (restricted.error) throw restricted.error;
  const tokenStillValid = await fetch(`${url}/auth/v1/user`, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${second.session.access_token}`,
    },
  });
  assert.equal(
    tokenStillValid.status,
    200,
    "The existing access token should remain valid until its natural expiry"
  );

  const directClient = createClient(url, publishableKey, {
    global: {
      headers: { Authorization: `Bearer ${second.session.access_token}` },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const directData = await directClient.from("criteria").select("id");
  assert.ifError(directData.error);
  assert.equal(
    directData.data.length,
    0,
    "A pre-reset access token must lose role-gated direct REST access"
  );

  const appRequest = await api.request("/evaluations/pending", {
    headers: { Authorization: `Bearer ${second.session.access_token}` },
  });
  assert.equal(appRequest.status, 403);
  await expectPasswordGate(appRequest);
  const unrestricted = await service
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", first.user.id);
  if (unrestricted.error) throw unrestricted.error;

  const reset = await api.request(`/admin/accounts/${first.user.id}/password`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${admin.session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ password: temporaryPassword }),
  });
  assert.equal(reset.status, 200, "Administrator password reset must succeed");
  const postResetToken = await fetch(`${url}/auth/v1/user`, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${second.session.access_token}`,
    },
  });
  assert(
    [200, 401, 403].includes(postResetToken.status),
    `Unexpected old-token status after reset: ${postResetToken.status}`
  );
  const staleApi = await api.request("/evaluations/pending", {
    headers: { Authorization: `Bearer ${second.session.access_token}` },
  });
  assert.equal(
    staleApi.status,
    401,
    "Pre-reset sessions must lose API access immediately"
  );
  const staleRows = await directClient.from("criteria").select("id");
  assert.ifError(staleRows.error);
  assert.equal(
    staleRows.data.length,
    0,
    "Pre-reset sessions must lose direct database access"
  );
  const freshClient = userClient();
  const fresh = await signIn(freshClient, studentEmail, temporaryPassword);
  const freshApi = await api.request("/evaluations/pending", {
    headers: { Authorization: `Bearer ${fresh.session.access_token}` },
  });
  assert.equal(
    freshApi.status,
    200,
    "The new password must establish an authorized session"
  );
  const selfChange = await api.request("/auth/password", {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${fresh.session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ password: originalPassword }),
  });
  assert.equal(
    selfChange.status,
    200,
    "Self-service password changes must succeed"
  );
  const oldSelfSession = await api.request("/auth/me", {
    headers: { Authorization: `Bearer ${fresh.session.access_token}` },
  });
  assert.equal(
    oldSelfSession.status,
    401,
    "Self-service password changes must also invalidate old access tokens"
  );
  await freshClient.auth.signOut({ scope: "local" });
  console.log(
    `PASS: forced-password gate, administrator reset, fresh-session access, and self-service reset invalidate stale API/REST authorization; Auth old-token status ${postResetToken.status}.`
  );
} finally {
  const restored = await service.auth.admin.updateUserById(first.user.id, {
    password: originalPassword,
  });
  if (restored.error) throw restored.error;
  const profile = await service
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", first.user.id);
  if (profile.error) throw profile.error;
  await Promise.all([
    firstStudent.auth.signOut({ scope: "local" }),
    secondStudent.auth.signOut({ scope: "local" }),
    administrator.auth.signOut({ scope: "local" }),
  ]);
}

async function expectPasswordGate(response: Response) {
  const body = (await response.json()) as { code?: string };
  assert.equal(body.code, "PASSWORD_CHANGE_REQUIRED");
}
