import "dotenv/config";
import assert from "node:assert/strict";
import postgres from "postgres";
import { verificationEmail } from "./verification-env";

assert.equal(
  process.env.VERIFY_STAGING_CONFIRM,
  "synthetic-only",
  "Report verification requires synthetic staging"
);
assert(process.env.DATABASE_URL, "DATABASE_URL is required");
const db = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
const rollback = new Error("Rollback verification fixtures");
type Profile = { id: string; session_version: number };
async function asUser(tx: postgres.TransactionSql, profile: Profile) {
  await tx`reset role`;
  await tx`select set_config('request.jwt.claim.sub',${profile.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: profile.id, role: "authenticated", app_metadata: { session_version: profile.session_version } })},true)`;
  await tx`set local role authenticated`;
}
try {
  await db.begin(async tx => {
    const [faculty] = await tx<
      Profile[]
    >`select p.id,p.session_version from public.profiles p join auth.users u on u.id=p.id where u.email=${verificationEmail("Faculty")}`;
    const emails = [
      verificationEmail("Student"),
      "student.2@staging.faculty-evaluation.test",
      "student.3@staging.faculty-evaluation.test",
    ];
    const students = await tx<
      Profile[]
    >`select p.id,p.session_version from public.profiles p join auth.users u on u.id=p.id where u.email=any(${emails}) order by p.id`;
    assert(
      faculty && students.length === 3,
      "Three synthetic students and a faculty account are required"
    );
    // All lifecycle and response changes stay inside this rollback-only transaction.
    await tx`update public.evaluation_periods set state='closed' where state in ('open','frozen')`;
    const [period] =
      await tx`insert into public.evaluation_periods(school_year,semester) values ('Synthetic verification','Threshold test') returning id`;
    await tx`update public.evaluation_periods set state='open' where id=${period.id}`;
    const questions =
      await tx`select criteria_id from public.period_questions where period_id=${period.id}`;
    assert(questions.length > 0, "Active questions are required");
    for (const student of students) {
      await tx`insert into public.faculty_assignments(faculty_id,student_id,period_id) values (${faculty.id},${student.id},${period.id})`;
    }
    for (let index = 0; index < students.length; index++) {
      await asUser(tx, students[index]);
      const ratings = JSON.stringify(
        questions.map(question => ({
          criteriaId: question.criteria_id,
          rating: 4 - index,
        }))
      );
      await tx`select public.submit_evaluation(${faculty.id}::uuid,${ratings}::text::jsonb,null)`;
      await asUser(tx, faculty);
      const [openSummary] =
        await tx`select public.faculty_evaluation_summary(${faculty.id}::uuid,${period.id}::uuid) as result`;
      assert.equal(openSummary.result.availability, "not_released");
      assert.equal(openSummary.result.overallScore, null);
      await tx
        .savepoint(async savepoint => {
          await savepoint`reset role`;
          await savepoint`update public.evaluation_periods set state='closed' where id=${period.id}`;
          await asUser(savepoint, faculty);
          const [summary] =
            await savepoint`select public.faculty_evaluation_summary(${faculty.id}::uuid,${period.id}::uuid) as result`;
          assert.equal(
            summary.result.availability,
            index < 2 ? "below_threshold" : "available"
          );
          assert.equal(summary.result.overallScore, index < 2 ? null : 3);
          if (index < 2) assert.deepEqual(summary.result.comments, []);
          await savepoint`reset role`;
          await savepoint`update public.security_controls set reports_enabled=false`;
          await asUser(savepoint, faculty);
          const [disabled] =
            await savepoint`select public.faculty_evaluation_summary(${faculty.id}::uuid,${period.id}::uuid) as result`;
          assert.equal(disabled.result.availability, "not_released");
          assert.equal(disabled.result.overallScore, null);
          throw rollback;
        })
        .catch(error => {
          if (error !== rollback) throw error;
        });
    }
    throw rollback;
  });
} catch (error) {
  if (error !== rollback) throw error;
  console.log(
    "PASS: open-period suppression, 1–2-response suppression, 3-response release and reporting switch verified on hosted PostgreSQL; all writes rolled back."
  );
} finally {
  await db.end();
}
