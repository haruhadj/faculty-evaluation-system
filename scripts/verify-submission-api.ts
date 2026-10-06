import "dotenv/config";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { verificationAccounts } from "./verification-env";

assert.equal(
  process.env.VERIFY_STAGING_CONFIRM,
  "synthetic-only",
  "Submission verification requires synthetic staging"
);
const remote = process.env.VERIFY_API_URL?.replace(/\/$/, "");
const local = remote ? null : (await import("../server/app")).api;
const request = (
  path: string,
  token: string,
  method = "GET",
  body?: unknown
) => {
  const init = {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  };
  return remote ? fetch(`${remote}${path}`, init) : local!.request(path, init);
};
const clients = verificationAccounts()
  .filter(account => account.role !== "Faculty")
  .map(account => ({
    ...account,
    client: createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    ),
  }));
let formId: string | null = null;
let adminToken = "";
try {
  const sessions = await Promise.all(
    clients.map(async account => {
      const result = await account.client.auth.signInWithPassword({
        email: account.email,
        password: account.password,
      });
      assert.ifError(result.error);
      assert(result.data.session, "A test session is required");
      return { role: account.role, token: result.data.session.access_token };
    })
  );
  adminToken = sessions.find(
    account => account.role === "Administrator"
  )!.token;
  const token = sessions.find(account => account.role === "Student")!.token;
  const pending = await request("/evaluations/pending", token);
  assert.equal(pending.status, 200);
  const assignment = (await pending.json()).data[0];
  assert(assignment, "An unsubmitted synthetic assignment is required");
  const criteria = await request("/criteria", token);
  assert.equal(criteria.status, 200);
  const categories = (await criteria.json()).data as Array<{
    criteria: Array<{ id: string }>;
  }>;
  const input = {
    facultyId: assignment.faculty_id,
    periodId: assignment.period.id,
    scores: categories.flatMap(category =>
      category.criteria.map(question => ({
        criteriaId: question.id,
        rating: 3,
      }))
    ),
    overallComment:
      "Synthetic API verification; removed immediately after the check.",
  };
  const stale = await request("/evaluations", token, "POST", {
    ...input,
    periodId: "00000000-0000-4000-8000-000000000000",
  });
  assert.equal(
    stale.status,
    409,
    "Stale forms must not be submitted into another period"
  );
  const submitted = await request("/evaluations", token, "POST", input);
  assert.equal(
    submitted.status,
    201,
    `Submission failed: ${await submitted.clone().text()}`
  );
  formId = (await submitted.json()).data;
  assert(formId, "A receipt is required");
  assert.equal(
    (await request("/evaluations", token, "POST", input)).status,
    409,
    "Duplicate submissions must be rejected"
  );
  const history = await request("/evaluations/mine", token);
  assert.equal(history.status, 200);
  assert(
    (await history.json()).data.some(
      (row: { id: string }) => row.id === formId
    ),
    "The student must see their submission receipt"
  );
  const reset = await request(
    `/evaluations/${formId}/reset`,
    adminToken,
    "POST",
    { reason_category: "authorized_test_reset" }
  );
  assert.equal(
    reset.status,
    204,
    "An administrator must be able to reset the synthetic submission"
  );
  formId = null;
  console.log(
    "PASS: stale-period rejection, API submission, duplicate prevention, student receipt and audited administrator reset."
  );
} finally {
  if (formId && adminToken) {
    const cleanup = await request(
      `/evaluations/${formId}/reset`,
      adminToken,
      "POST",
      { reason_category: "authorized_test_reset" }
    );
    assert.equal(
      cleanup.status,
      204,
      "Synthetic submission cleanup requires attention"
    );
  }
  await Promise.all(
    clients.map(account => account.client.auth.signOut({ scope: "local" }))
  );
  if (!remote) await (await import("../server/db")).closeDb();
}
