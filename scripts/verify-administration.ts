import "dotenv/config";
import postgres from "postgres";
import assert from "node:assert/strict";
import { verificationEmail } from "./verification-env";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const db = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
const verificationEmails = [
  verificationEmail("Administrator"),
  verificationEmail("Student"),
  verificationEmail("Faculty"),
];
const rollback = new Error("Verification rollback");
try {
  await db.begin(async tx => {
    const profiles =
      await tx`select id,role,session_version from public.profiles where archived_at is null and id in (select id from auth.users where email = any(${verificationEmails}))`;
    const admin = profiles.find(p => p.role === "admin")!;
    const student = profiles.find(p => p.role === "student")!;
    const faculty = profiles.find(p => p.role === "faculty")!;
    assert(admin && student && faculty, "Three testing roles required");
    const activeAdmins = await tx`
      select id,session_version from public.profiles
      where role='admin' and archived_at is null
      order by id
    `;
    const remainingAdmin = activeAdmins.find(row => row.id !== admin.id);
    assert(remainingAdmin, "Another active administrator is required");
    const [period] =
      await tx`select id from public.evaluation_periods where state = 'open'`;
    assert(period, "Open testing period required");
    const questions =
      await tx`select * from public.period_questions where period_id=${period.id}`;
    assert(questions.length > 0, "Period snapshot populated");
    await tx`select set_config('request.jwt.claim.sub',${admin.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: admin.id, role: "authenticated", app_metadata: { session_version: admin.session_version } })},true)`;
    await tx`set local role authenticated`;
    await tx
      .savepoint(async s => {
        await assert.rejects(
          s`select public.delete_account(${admin.id}::uuid)`,
          /cannot delete your own account/
        );
        throw rollback;
      })
      .catch(e => {
        if (e !== rollback) throw e;
      });
    await tx`select public.archive_account(${admin.id}::uuid,true)`;
    await tx`select set_config('request.jwt.claim.sub',${remainingAdmin.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: remainingAdmin.id, role: "authenticated", app_metadata: { session_version: remainingAdmin.session_version } })},true)`;
    await tx
      .savepoint(async s => {
        await assert.rejects(
          s`select public.archive_account(${remainingAdmin.id}::uuid,true)`,
          /last active administrator/
        );
        throw rollback;
      })
      .catch(e => {
        if (e !== rollback) throw e;
      });
    await tx`select public.archive_account(${admin.id}::uuid,false)`;
    await tx`select set_config('request.jwt.claim.sub',${admin.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: admin.id, role: "authenticated", app_metadata: { session_version: admin.session_version } })},true)`;
    await tx`select public.archive_account(${faculty.id}::uuid,true)`;
    await tx`select set_config('request.jwt.claim.sub',${faculty.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: faculty.id, role: "authenticated", app_metadata: { session_version: faculty.session_version } })},true)`;
    assert.equal(
      (await tx`select * from public.criteria`).length,
      0,
      "Archived faculty cannot read via RLS"
    );
    await tx`select set_config('request.jwt.claim.sub',${admin.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: admin.id, role: "authenticated", app_metadata: { session_version: admin.session_version } })},true)`;
    await tx`select public.archive_account(${faculty.id}::uuid,false)`;
    await tx`update public.criteria set weight=case when weight = 1 then 2 else 1 end where id=${questions[0].criteria_id}`;
    const [snapshot] =
      await tx`select weight from public.period_questions where period_id=${period.id} and criteria_id=${questions[0].criteria_id}`;
    assert.equal(
      snapshot.weight,
      questions[0].weight,
      "Question edits preserve snapshot"
    );
    await tx`select set_config('request.jwt.claim.sub',${student.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: student.id, role: "authenticated", app_metadata: { session_version: student.session_version } })},true)`;
    const scores = questions.map(q => ({
      criteriaId: q.criteria_id,
      rating: 4,
    }));
    for (const invalid of [
      scores.slice(1),
      [...scores.slice(1), scores[1]],
      scores.map((q, i) => (i === 0 ? { ...q, rating: 5 } : q)),
    ]) {
      await tx
        .savepoint(async s => {
          await assert.rejects(
            s`select public.submit_evaluation(${faculty.id}::uuid,${JSON.stringify(invalid)}::text::jsonb,null)`,
            /Every period question/
          );
          throw rollback;
        })
        .catch(e => {
          if (e !== rollback) throw e;
        });
    }
    assert.equal(
      (
        await tx`select count(*)::int as count from public.evaluation_forms where student_id=${student.id} and period_id=${period.id}`
      )[0].count,
      0,
      "Invalid submissions left no partial forms"
    );
    await tx`select set_config('request.jwt.claim.sub',${admin.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: admin.id, role: "authenticated", app_metadata: { session_version: admin.session_version } })},true)`;
    await tx`update public.evaluation_periods set state='frozen' where id=${period.id}`;
    await tx`select set_config('request.jwt.claim.sub',${student.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: student.id, role: "authenticated", app_metadata: { session_version: student.session_version } })},true)`;
    await tx
      .savepoint(async s => {
        await assert.rejects(
          s`select public.submit_evaluation(${faculty.id}::uuid,${JSON.stringify(scores)}::text::jsonb,null)`,
          /no active evaluation period/
        );
        throw rollback;
      })
      .catch(e => {
        if (e !== rollback) throw e;
      });
    await tx`select set_config('request.jwt.claim.sub',${admin.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: admin.id, role: "authenticated", app_metadata: { session_version: admin.session_version } })},true)`;
    await tx`update public.evaluation_periods set state='open' where id=${period.id}`;
    await tx`select set_config('request.jwt.claim.sub',${student.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: student.id, role: "authenticated", app_metadata: { session_version: student.session_version } })},true)`;
    const [created] =
      await tx`select public.submit_evaluation(${faculty.id}::uuid,${JSON.stringify(scores)}::text::jsonb,'Verification only') as id`;
    assert(created.id, "Submission created");
    assert.equal(
      (
        await tx`select count(*)::int as count from public.evaluation_scores where form_id=${created.id}`
      )[0].count,
      questions.length
    );
    await tx
      .savepoint(async s => {
        await assert.rejects(
          s`select public.submit_evaluation(${faculty.id}::uuid,${JSON.stringify(scores)}::text::jsonb,null)`,
          /already been evaluated/
        );
        throw rollback;
      })
      .catch(e => {
        if (e !== rollback) throw e;
      });
    await tx`select set_config('request.jwt.claim.sub',${admin.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: admin.id, role: "authenticated", app_metadata: { session_version: admin.session_version } })},true)`;
    await tx`update public.evaluation_periods set state='closed' where id=${period.id}`;
    await tx`select set_config('request.jwt.claim.sub',${faculty.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: faculty.id, role: "authenticated", app_metadata: { session_version: faculty.session_version } })},true)`;
    assert.equal(
      (await tx`select * from public.evaluation_forms`).length,
      0,
      "Faculty cannot read individual submissions"
    );
    const [summary] =
      await tx`select public.faculty_evaluation_summary(${faculty.id}::uuid,${period.id}::uuid) as result`;
    assert.equal(summary.result.availability, "below_threshold");
    await tx`select set_config('request.jwt.claim.sub',${admin.id},true), set_config('request.jwt.claims',${JSON.stringify({ sub: admin.id, role: "authenticated", app_metadata: { session_version: admin.session_version } })},true)`;
    await tx
      .savepoint(async s => {
        await assert.rejects(
          s`update public.evaluation_forms set overall_comment='changed' where id=${created.id}`,
          /permission denied/
        );
        throw rollback;
      })
      .catch(e => {
        if (e !== rollback) throw e;
      });
    await tx`select public.delete_account(${faculty.id}::uuid)`;
    assert.equal(
      (
        await tx`select count(*)::int as count from public.profiles where id=${faculty.id}`
      )[0].count,
      0,
      "Permanent deletion removes the account profile"
    );
    assert.equal(
      (
        await tx`select count(*)::int as count from public.evaluation_forms where faculty_id=${faculty.id}`
      )[0].count,
      0,
      "Permanent deletion removes related evaluations"
    );
    console.log(
      "PASS: snapshot immutability, archive RLS, frozen-period submission stop, thresholded reporting, permanent account deletion, complete submission, duplicate rejection, and faculty privacy"
    );
    throw rollback;
  });
} catch (error) {
  if (error !== rollback) throw error;
  console.log("All verification writes rolled back.");
} finally {
  await db.end();
}
