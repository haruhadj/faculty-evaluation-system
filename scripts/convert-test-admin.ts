import "dotenv/config";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const targetEmail = "admin@faculty-evaluation.edu.ph";
const requiredEnvironment = (name: string) => {
  const value = process.env[name]?.trim();
  assert(value, `${name} is required`);
  return value;
};

const url = requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL");
const serviceRoleKey = requiredEnvironment("SUPABASE_SERVICE_ROLE_KEY");
const previousEmail = requiredEnvironment("LEGACY_ADMIN_EMAIL").toLowerCase();
const displayName =
  process.env.ADMIN_DISPLAY_NAME?.trim() ?? "Faculty Evaluation Administrator";
const password = requiredEnvironment("ADMIN_INITIAL_PASSWORD");
assert(
  password.length >= 12,
  "ADMIN_INITIAL_PASSWORD must be at least 12 characters"
);

const supabase = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const users = await supabase.auth.admin.listUsers({ perPage: 1000 });
if (users.error) throw users.error;

const existingTarget = users.data.users.find(
  user => user.email?.toLowerCase() === targetEmail
);
const previousAdmin = users.data.users.find(
  user => user.email?.toLowerCase() === previousEmail
);
assert(previousAdmin, "The legacy administrator account was not found");
assert(
  !existingTarget || existingTarget.id === previousAdmin.id,
  `${targetEmail} already belongs to a different account`
);

const updatedUser = await supabase.auth.admin.updateUserById(previousAdmin.id, {
  email: targetEmail,
  email_confirm: true,
  password,
  user_metadata: { full_name: displayName, role: "admin" },
});
if (updatedUser.error) throw updatedUser.error;

const updatedProfile = await supabase
  .from("profiles")
  .update({ full_name: displayName, role: "admin", archived_at: null })
  .eq("id", previousAdmin.id)
  .select("id, full_name, role, archived_at")
  .single();
if (updatedProfile.error) throw updatedProfile.error;

assert.equal(updatedUser.data.user.email, targetEmail);
assert.equal(updatedProfile.data.id, previousAdmin.id);
assert.equal(updatedProfile.data.role, "admin");
assert.equal(updatedProfile.data.archived_at, null);
console.log(`Converted administrator ${previousAdmin.id} to ${targetEmail}.`);
