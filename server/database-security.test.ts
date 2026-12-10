import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { authorizeTransaction, lockActivePeriod } from "./db";

const id = (number: number) =>
  `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const adminId = id(1);
const facultyId = id(2);
const studentIds = [id(3), id(4), id(5)];
const periodId = id(6);
const categoryId = id(7);
const questionId = id(8);
const scores = [{ criteriaId: questionId, rating: 4 }];
let db: PGlite;

async function asUser(userId: string, version = 0) {
  await db.exec("reset role");
  const dialect = new PgDialect();
  const transaction = {
    execute: async (statement: Parameters<PgDialect["sqlToQuery"]>[0]) => {
      const query = dialect.sqlToQuery(statement);
      return db.query(query.sql, query.params);
    },
  };
  await authorizeTransaction(
    transaction as Parameters<typeof authorizeTransaction>[0],
    {
      id: userId,
      full_name: "Synthetic user",
      role: "student",
      session_version: version,
    }
  );
}

async function submit(
  userId = studentIds[0],
  ratings: unknown = scores,
  version = 0
) {
  await asUser(userId, version);
  return db.query<{ id: string }>(
    "select public.submit_evaluation($1, $2::jsonb, null) as id",
    [facultyId, JSON.stringify(ratings)]
  );
}

async function summary() {
  const result = await db.query<{
    summary: {
      availability: string;
      overallScore: number | null;
      criteria: unknown[];
      comments: unknown[];
    };
  }>("select public.faculty_evaluation_summary($1, $2) as summary", [
    facultyId,
    periodId,
  ]);
  return result.rows[0].summary;
}

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  // Only Supabase's external identity boundary is stubbed. Migrations, RLS,
  // triggers and security-definer routines execute in PostgreSQL unchanged.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    alter default privileges in schema public grant all on tables to authenticated, service_role;
    create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as
      $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    grant usage on schema auth to authenticated;
    grant execute on all functions in schema auth to authenticated;
  `);
  const journal = JSON.parse(
    await readFile(
      new URL("../drizzle/meta/_journal.json", import.meta.url),
      "utf8"
    )
  );
  for (const entry of journal.entries) {
    const migration = await readFile(
      new URL(`../drizzle/${entry.tag}.sql`, import.meta.url),
      "utf8"
    );
    await db.exec(migration);
  }
  await db.exec(
    "delete from public.period_questions; delete from public.evaluation_periods; delete from public.criteria; delete from public.criteria_categories"
  );
  for (const [userId, role] of [
    [adminId, "admin"],
    [facultyId, "faculty"],
    ...studentIds.map(student => [student, "student"]),
  ]) {
    await db.query("insert into auth.users(id) values ($1)", [userId]);
    await db.query(
      "insert into public.profiles(id, full_name, role) values ($1, 'Synthetic user', $2::public.profile_role)",
      [userId, role]
    );
  }
  await db.query(
    "insert into public.faculty(id, employee_number, department, position) values ($1, 'FAC-1', 'Science', 'Instructor')",
    [facultyId]
  );
  for (const student of studentIds) {
    await db.query(
      "insert into public.students(id, student_number, course, year_level) values ($1::uuid, $1::text, 'Science', 1)",
      [student]
    );
  }
  await db.query(
    "insert into public.criteria_categories(id, name, order_index) values ($1, 'Teaching', 1)",
    [categoryId]
  );
  await db.query(
    "insert into public.criteria(id, category_id, description, weight) values ($1, $2, 'Explains concepts clearly', 3)",
    [questionId, categoryId]
  );
  await db.query(
    "insert into public.evaluation_periods(id, school_year, semester) values ($1, '2026-2027', 'First')",
    [periodId]
  );
  await db.query(
    "update public.evaluation_periods set state='open' where id=$1",
    [periodId]
  );
  for (const student of studentIds) {
    await db.query(
      "insert into public.faculty_assignments(faculty_id, student_id, period_id) values ($1, $2, $3)",
      [facultyId, student, periodId]
    );
  }
}, 30_000);

beforeEach(async () => {
  await db.exec("begin");
});
afterEach(async () => {
  await db.exec("rollback; reset role");
});
afterAll(async () => {
  await db?.close();
});

describe("migrated database security", () => {
  it("keeps pending students out of assignments and keeps roster credentials private", async () => {
    await db.query(
      "update public.profiles set activation_pending=true where id=$1",
      [studentIds[0]]
    );
    await asUser(studentIds[0]);
    expect(
      (await db.query("select public.current_profile_role() as role")).rows
    ).toEqual([{ role: null }]);
    expect(
      (await db.query("select student_id from public.faculty_assignments")).rows
    ).toHaveLength(0);
    await expect(
      db.query("select code_hash from public.roster_credentials")
    ).rejects.toThrow(/permission denied/);
  });

  it("locks the active period before assuming the student's restricted role", async () => {
    const dialect = new PgDialect();
    const transaction = {
      execute: async (statement: Parameters<PgDialect["sqlToQuery"]>[0]) => {
        const query = dialect.sqlToQuery(statement);
        return (await db.query(query.sql, query.params)).rows;
      },
    } as Parameters<typeof lockActivePeriod>[0];
    expect(await lockActivePeriod(transaction)).toBe(periodId);
    await asUser(studentIds[0]);
    expect(await lockActivePeriod(transaction)).toBeUndefined();
    const result = await db.query<{ id: string }>(
      "select public.submit_evaluation($1, $2::jsonb, null) as id",
      [facultyId, JSON.stringify(scores)]
    );
    expect(result.rows[0].id).toBeTruthy();
  });
  it("accepts a submission after a password reset when the current claim is carried into the transaction", async () => {
    await db.query("update public.profiles set session_version=2 where id=$1", [
      studentIds[0],
    ]);
    const result = await submit(studentIds[0], scores, 2);
    expect(result.rows[0].id).toBeTruthy();
    const rows = await db.query("select * from public.evaluation_scores");
    expect(rows.rows).toHaveLength(1);
  });

  it("rejects a stale session at the database boundary", async () => {
    await db.query("update public.profiles set session_version=2 where id=$1", [
      studentIds[0],
    ]);
    await expect(submit()).rejects.toThrow("Only active students");
  });

  it("rejects duplicate submissions", async () => {
    await submit();
    await expect(submit()).rejects.toThrow("already been evaluated");
  });

  it.each([
    { ratings: [] },
    { ratings: [{ criteriaId: questionId, rating: 5 }] },
    { ratings: [...scores, ...scores] },
  ])("rejects incomplete or invalid ratings: $ratings", async ({ ratings }) => {
    await expect(submit(studentIds[0], ratings)).rejects.toThrow(/Every/);
  });

  it("rejects unassigned students", async () => {
    await db.query(
      "delete from public.faculty_assignments where student_id=$1",
      [studentIds[0]]
    );
    await expect(submit()).rejects.toThrow("not assigned");
  });

  it("rejects submissions after freezing collection", async () => {
    await db.query(
      "update public.evaluation_periods set state='frozen' where id=$1",
      [periodId]
    );
    await expect(submit()).rejects.toThrow("no active evaluation period");
  });

  it("prevents students from promoting themselves", async () => {
    await asUser(studentIds[0]);
    await expect(
      db.query("update public.profiles set role='admin' where id=$1", [
        studentIds[0],
      ])
    ).rejects.toThrow(/permission denied/);
  });

  it("prevents direct response writes even by administrators", async () => {
    await asUser(adminId);
    await expect(
      db.query(
        "insert into public.evaluation_forms(student_id,faculty_id,period_id) values ($1,$2,$3)",
        [studentIds[0], facultyId, periodId]
      )
    ).rejects.toThrow(/permission denied/);
  });

  it("hides identified responses from administrators and other students", async () => {
    await submit();
    for (const user of [adminId, facultyId, studentIds[1]]) {
      await asUser(user);
      expect(
        (await db.query("select * from public.evaluation_forms")).rows
      ).toEqual([]);
      expect(
        (await db.query("select * from public.evaluation_scores")).rows
      ).toEqual([]);
    }
  });

  it("hides student assignments from faculty while preserving student and admin access", async () => {
    await asUser(facultyId);
    expect(
      (await db.query("select student_id from public.faculty_assignments")).rows
    ).toEqual([]);

    await asUser(studentIds[0]);
    expect(
      (
        await db.query<{ student_id: string }>(
          "select student_id from public.faculty_assignments"
        )
      ).rows.map(row => row.student_id)
    ).toEqual([studentIds[0]]);

    await asUser(adminId);
    expect(
      (await db.query("select student_id from public.faculty_assignments")).rows
    ).toHaveLength(studentIds.length);
  });

  it("withholds aggregates until closing and reaching three responses", async () => {
    await submit(studentIds[0]);
    await submit(studentIds[1]);
    await asUser(facultyId);
    expect(await summary()).toMatchObject({
      availability: "not_released",
      overallScore: null,
      criteria: [],
      comments: [],
    });
    await db.exec("reset role");
    await db.query(
      "update public.evaluation_periods set state='closed' where id=$1",
      [periodId]
    );
    await asUser(facultyId);
    expect(await summary()).toMatchObject({
      availability: "below_threshold",
      overallScore: null,
    });
  });

  it("preserves period scores when the questionnaire changes and honors the reporting switch", async () => {
    for (const student of studentIds) await submit(student);
    await db.exec("reset role");
    await db.query(
      "update public.criteria set weight=1, description='Changed template' where id=$1",
      [questionId]
    );
    await db.query(
      "update public.evaluation_periods set state='closed' where id=$1",
      [periodId]
    );
    await asUser(facultyId);
    expect(await summary()).toMatchObject({
      availability: "available",
      overallScore: 4,
      criteria: [{ description: "Explains concepts clearly" }],
    });
    await db.exec("reset role");
    await db.exec("update public.security_controls set reports_enabled=false");
    await asUser(facultyId);
    expect(await summary()).toMatchObject({
      availability: "not_released",
      overallScore: null,
      criteria: [],
      comments: [],
    });
  });

  it("protects the last administrator", async () => {
    await asUser(adminId);
    await expect(
      db.query("select public.archive_account($1, true)", [adminId])
    ).rejects.toThrow("last active administrator");
  });
});
