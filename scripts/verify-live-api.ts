import "dotenv/config";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { api } from "../server/app";

const accounts = [
  ...readFileSync("TEST_ACCOUNTS.md", "utf8").matchAll(
    /\| (Administrator|Student|Faculty) \| `([^`]+)` \| `([^`]+)` \|/g
  ),
];
assert.equal(accounts.length, 3);
for (const [, role, email, password] of accounts) {
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } }
  );
  const login = await client.auth.signInWithPassword({ email, password });
  if (login.error) throw login.error;
  const headers = {
    Authorization: `Bearer ${login.data.session!.access_token}`,
  };
  const paths =
    role === "Administrator"
      ? [
          "/admin/accounts",
          "/admin/activity",
          "/evaluation-periods",
          "/evaluations/monitor",
          "/dashboard/admin-overview",
          "/reports/faculty-performance",
          "/reports/faculty-performance/export?format=csv",
          "/reports/faculty-performance/export?format=pdf",
        ]
      : role === "Student"
        ? ["/evaluations/pending", "/criteria", "/evaluations/mine"]
        : [
            "/dashboard/faculty-overview",
            `/evaluations/faculty/${login.data.user!.id}/summary`,
          ];
  try {
    for (const path of paths) {
      const response = await api.request(path, { headers });
      assert.equal(
        response.status,
        200,
        `${role} ${path}: ${await response.clone().text()}`
      );
    }
    if (role !== "Administrator")
      assert.equal(
        (await api.request("/admin/accounts", { headers })).status,
        403
      );
    console.log(
      `PASS: ${role} login, ${paths.length} live API reads and role checks`
    );
  } finally {
    await client.auth.signOut({ scope: "local" });
  }
}
console.log("No records or invitations created.");
