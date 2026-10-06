import "dotenv/config";
import assert from "node:assert/strict";
import postgres from "postgres";
import { verificationEmail } from "./verification-env";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const db = postgres(process.env.DATABASE_URL, { prepare: false, max: 2 });
const studentEmail = verificationEmail("Student");
const facultyEmail = verificationEmail("Faculty");
const rollback = new Error("verification rollback");
try {
  const [assignment] =
    await db`select a.*, sp.session_version from public.faculty_assignments a join public.profiles sp on sp.id=a.student_id join public.evaluation_periods p on p.id=a.period_id where p.is_active and a.student_id=(select id from auth.users where email=${studentEmail}) and a.faculty_id=(select id from auth.users where email=${facultyEmail}) and not exists(select 1 from public.evaluation_forms f where f.period_id=a.period_id and f.student_id=a.student_id and f.faculty_id=a.faculty_id) limit 1`;
  assert(assignment, "An unsubmitted testing assignment is required");
  const questions =
    await db`select criteria_id from public.period_questions where period_id=${assignment.period_id}`;
  const scores = JSON.stringify(
    questions.map(q => ({ criteriaId: q.criteria_id, rating: 3 }))
  );
  await db.begin(async first => {
    await first`select set_config('request.jwt.claim.sub',${assignment.student_id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: assignment.student_id, role: "authenticated", app_metadata: { session_version: assignment.session_version } })},true)`;
    await first`set local role authenticated`;
    await first`select public.submit_evaluation(${assignment.faculty_id}::uuid,${scores}::text::jsonb,null)`;
    await assert.rejects(
      db.begin(async second => {
        await second`set local statement_timeout='1000ms'`;
        await second`select set_config('request.jwt.claim.sub',${assignment.student_id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: assignment.student_id, role: "authenticated", app_metadata: { session_version: assignment.session_version } })},true)`;
        await second`set local role authenticated`;
        await second`select public.submit_evaluation(${assignment.faculty_id}::uuid,${scores}::text::jsonb,null)`;
      }),
      (error: unknown) => (error as { code?: string }).code === "57014",
      "Concurrent submission must wait for the first transaction"
    );
    throw rollback;
  });
} catch (error) {
  if (error !== rollback) throw error;
  console.log(
    "PASS: concurrent submission serializes on the assignment lock; both transactions rolled back. Sequential duplicate rejection is covered separately by verify-administration."
  );
} finally {
  await db.end();
}
