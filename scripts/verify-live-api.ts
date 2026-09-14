import "dotenv/config";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
// Set VERIFY_API_URL to exercise the deployed Next.js/Hono boundary.
const remoteUrl = process.env.VERIFY_API_URL;
const api = remoteUrl ? null : (await import("../server/app")).api;
const request = (path: string, headers: Record<string, string>) =>
  remoteUrl
    ? fetch(`${remoteUrl.replace(/\/$/, "")}${path}`, { headers })
    : api!.request(path, { headers });

const accounts = [
  ...readFileSync("TEST_ACCOUNTS.md", "utf8").matchAll(
    /\| (Administrator|Student|Faculty) \| `([^`]+)` \| `([^`]+)` \|/g
  ),
];
assert.equal(accounts.length, 3);
assert.equal((await request("/admin/accounts", {})).status, 401);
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
      const response = await request(path, headers);
      assert.equal(
        response.status,
        200,
        `${role} ${path}: ${await response.clone().text()}`
      );
    }
    if (role !== "Administrator") {
      for (const path of [
        "/admin/accounts",
        "/admin/activity",
        "/students",
        "/evaluations/monitor",
        "/reports/faculty-performance",
        "/reports/faculty-performance/export?format=csv",
        "/reports/faculty-performance/export?format=pdf",
      ]) {
        assert.equal(
          (await request(path, headers)).status,
          403,
          `${role} must not access ${path}`
        );
      }
      const activity = await client.from("admin_activity").select("id");
      assert(
        !activity.data?.length,
        `${role} must not read admin activity directly`
      );
    }
    if (role === "Faculty") {
      assert.equal(
        (
          await request(
            "/evaluations/faculty/00000000-0000-4000-8000-000000000000/summary",
            headers
          )
        ).status,
        403
      );
      for (const table of ["evaluation_forms", "evaluation_scores"]) {
        const result = await client.from(table).select("id");
        assert(
          !result.data?.length,
          "Faculty must not read individual responses directly"
        );
      }
    }
    if (role === "Student") {
      const result = await client.from("evaluation_forms").select("student_id");
      assert.ifError(result.error);
      assert(
        result.data.every(row => row.student_id === login.data.user!.id),
        "Student must only read their own submissions"
      );
    }
    console.log(
      `PASS: ${role} login, ${paths.length} live API reads and role checks`
    );
  } finally {
    await client.auth.signOut({ scope: "local" });
  }
}
console.log("No records or invitations created.");
