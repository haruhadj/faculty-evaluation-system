import "dotenv/config";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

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
const admin = createClient(
  url,
  requiredEnvironment("SUPABASE_SERVICE_ROLE_KEY"),
  {
    auth: { persistSession: false, autoRefreshToken: false },
  }
);
const password = requiredEnvironment("VERIFY_STUDENT_PASSWORD");
const facultyEmail = requiredEnvironment("VERIFY_FACULTY_EMAIL");
const studentEmails = [
  requiredEnvironment("VERIFY_STUDENT_EMAIL"),
  "student.2@staging.faculty-evaluation.test",
  "student.3@staging.faculty-evaluation.test",
];
const comments = [
  "The explanations were clear and the examples supported our practice activities.",
  "Helpful pacing and fair feedback throughout the scripted test period.",
  "Clear instructions and respectful classroom discussion; sample comment only.",
];

async function findUserId(email: string) {
  const result = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (result.error) throw result.error;
  const user = result.data.users.find(user => user.email === email);
  assert(user, `No Auth user exists for ${email}`);
  return user.id;
}

const [facultyId, periodResult] = await Promise.all([
  findUserId(facultyEmail),
  admin
    .from("evaluation_periods")
    .select("id")
    .eq("state", "open")
    .maybeSingle(),
]);
if (periodResult.error) throw periodResult.error;
assert(periodResult.data, "An open synthetic staging period is required");
const periodId = periodResult.data.id;
const questionsResult = await admin
  .from("period_questions")
  .select("criteria_id")
  .eq("period_id", periodId);
if (questionsResult.error) throw questionsResult.error;
assert(questionsResult.data.length > 0, "The period must have questions");
const scores = questionsResult.data.map(question => ({
  criteriaId: question.criteria_id,
  rating: 4,
}));

for (const [index, email] of studentEmails.entries()) {
  const studentId = await findUserId(email);
  const existing = await admin
    .from("evaluation_forms")
    .select("id")
    .eq("student_id", studentId)
    .eq("faculty_id", facultyId)
    .eq("period_id", periodId)
    .maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) continue;

  const client = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const login = await client.auth.signInWithPassword({ email, password });
  if (login.error) throw login.error;
  const submission = await client.rpc("submit_evaluation", {
    p_faculty_id: facultyId,
    p_scores: scores,
    p_overall_comment: comments[index],
  });
  await client.auth.signOut({ scope: "local" });
  if (submission.error) throw submission.error;
}

const closed = await admin
  .from("evaluation_periods")
  .update({ state: "closed" })
  .eq("id", periodId);
if (closed.error) throw closed.error;
console.log(
  "Three synthetic responses submitted and the staging period closed."
);
