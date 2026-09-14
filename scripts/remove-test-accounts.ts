import "dotenv/config";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const requiredEnvironment = (name: string) => {
  const value = process.env[name]?.trim();
  assert(value, `${name} is required`);
  return value;
};

assert.equal(
  process.env.CONFIRM_REMOVE_TEST_ACCOUNTS,
  "yes",
  "Set CONFIRM_REMOVE_TEST_ACCOUNTS=yes to delete the listed Auth accounts"
);

const emails = requiredEnvironment("REMOVE_ACCOUNT_EMAILS")
  .split(",")
  .map(email => email.trim().toLowerCase())
  .filter(Boolean);
assert(
  emails.length > 0,
  "REMOVE_ACCOUNT_EMAILS must contain at least one email"
);
assert.equal(new Set(emails).size, emails.length, "Duplicate removal email");

const supabase = createClient(
  requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL"),
  requiredEnvironment("SUPABASE_SERVICE_ROLE_KEY"),
  { auth: { persistSession: false, autoRefreshToken: false } }
);
const listedUsers = await supabase.auth.admin.listUsers({ perPage: 1000 });
if (listedUsers.error) throw listedUsers.error;

for (const email of emails) {
  const user = listedUsers.data.users.find(
    candidate => candidate.email?.toLowerCase() === email
  );
  if (!user) {
    console.log(`Skipped ${email}: no matching Auth account.`);
    continue;
  }
  const profile = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile.error) throw profile.error;
  assert.notEqual(
    profile.data?.role,
    "admin",
    `Refusing to delete administrator ${email}`
  );

  const deleted = await supabase.auth.admin.deleteUser(user.id);
  if (deleted.error) throw deleted.error;
  console.log(`Deleted ${email}.`);
}
