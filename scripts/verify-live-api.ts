import "dotenv/config";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { verificationAccounts } from "./verification-env";
assert.equal(
  process.env.VERIFY_STAGING_CONFIRM,
  "synthetic-only",
  "API verification changes reporting settings and requires synthetic staging"
);
// Set VERIFY_API_URL to exercise the deployed Next.js/Hono boundary.
const remoteUrl = process.env.VERIFY_API_URL;
const api = remoteUrl ? null : (await import("../server/app")).api;
const request = (path: string, headers: Record<string, string>) =>
  remoteUrl
    ? fetch(`${remoteUrl.replace(/\/$/, "")}${path}`, { headers })
    : api!.request(path, { headers });
const requestWith = (
  path: string,
  headers: Record<string, string>,
  init: RequestInit
) =>
  remoteUrl
    ? fetch(`${remoteUrl.replace(/\/$/, "")}${path}`, { ...init, headers })
    : api!.request(path, { ...init, headers });

assert.equal((await request("/admin/accounts", {})).status, 401);
const service = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);
for (const table of ["evaluation_forms", "evaluation_scores"]) {
  const seeded = await service
    .from(table)
    .select("id", { count: "exact", head: true });
  assert.ifError(seeded.error);
  assert(
    (seeded.count ?? 0) > 0,
    `Synthetic staging must contain ${table} rows before direct-RLS testing`
  );
}
for (const { role, email, password } of verificationAccounts()) {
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
    if (role === "Administrator") {
      for (const [table, columns] of [
        ["evaluation_forms", "id,overall_comment"],
        ["evaluation_scores", "id,rating"],
      ] as const) {
        const direct = await client.from(table).select(columns);
        assert.ifError(direct.error);
        assert.equal(
          direct.data.length,
          0,
          `Administrator must not read identified ${table} rows directly`
        );
      }
      const toggleHeaders = {
        ...headers,
        "Content-Type": "application/json",
      };
      const originalControl = await request(
        "/admin/reporting-control",
        headers
      );
      assert.equal(originalControl.status, 200);
      const originallyEnabled = (await originalControl.json()).data
        .reports_enabled;
      assert.equal(typeof originallyEnabled, "boolean");
      try {
        const disabled = await requestWith(
          "/admin/reporting-control",
          toggleHeaders,
          { method: "PATCH", body: JSON.stringify({ reportsEnabled: false }) }
        );
        assert.equal(
          disabled.status,
          200,
          "Administrator must disable reports"
        );
        assert.equal(
          (await request("/reports/faculty-performance", headers)).status,
          503,
          "Report API must stop while the emergency control is disabled"
        );
      } finally {
        const restored = await requestWith(
          "/admin/reporting-control",
          toggleHeaders,
          {
            method: "PATCH",
            body: JSON.stringify({ reportsEnabled: originallyEnabled }),
          }
        );
        assert.equal(
          restored.status,
          200,
          "Administrator must restore reports"
        );
      }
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
console.log(
  "Role checks complete; reporting state restored. No accounts or invitations created."
);
