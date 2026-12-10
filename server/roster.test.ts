import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { Hono } from "hono";
import { beforeAll, afterAll, expect, it, vi } from "vitest";
import type { ApiEnvironment } from "./http";
import {
  generateRecoveryCode,
  hashRecoveryCode,
  registerRoster,
} from "./roster";

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  admin: vi.fn(),
  signIn: vi.fn(),
}));
vi.mock("./db", () => ({ getDb: mocks.getDb }));
vi.mock("./supabase", () => ({ createAdminClient: mocks.admin }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { signInWithPassword: mocks.signIn } }),
}));
const db = new PGlite({ extensions: { pgcrypto } });
const adminId = randomUUID();
const dialect = new PgDialect();
const app = new Hono<ApiEnvironment>();
app.use("*", async (c, next) => {
  c.set("user", { id: adminId } as ApiEnvironment["Variables"]["user"]);
  c.set("profile", { id: adminId, role: "admin", full_name: "Admin" });
  await next();
});
registerRoster(app);
const post = (url: string, input: unknown) =>
  app.request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });

beforeAll(async () => {
  vi.stubEnv("ROSTER_ACTIVATION_SECRET", "example-test-secret-".repeat(3));
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',raw_app_meta_data jsonb default '{}');
    create table auth.sessions(id uuid primary key,user_id uuid references auth.users);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;`);
  const entries = JSON.parse(
    await readFile(
      new URL("../drizzle/meta/_journal.json", import.meta.url),
      "utf8"
    )
  ).entries;
  for (const { tag } of entries)
    await db.exec(
      await readFile(new URL(`../drizzle/${tag}.sql`, import.meta.url), "utf8")
    );
  await db.query("insert into auth.users(id) values ($1)", [adminId]);
  await db.query(
    "insert into profiles(id,role,full_name) values ($1,'admin','Pilot admin')",
    [adminId]
  );
  function adapter(client: Pick<PGlite, "query">) {
    return {
      execute: async (statement: SQL) => {
        const { sql, params } = dialect.sqlToQuery(statement);
        return (await client.query(sql, params)).rows;
      },
    };
  }
  mocks.getDb.mockReturnValue({
    ...adapter(db),
    transaction: (work: (tx: ReturnType<typeof adapter>) => Promise<unknown>) =>
      db.transaction(tx => work(adapter(tx))),
  });
}, 30000);
afterAll(async () => {
  vi.unstubAllEnvs();
  await db.close();
});

it("resumes unfinished provisioning, locks bad codes, activates once and restricts a recovered account", async () => {
  // Model the Auth user surviving a failed first provisioning transaction.
  const id = randomUUID();
  const token = randomUUID();
  await db.query(
    "insert into public.roster_provisioning(login_id,token) values ('s-100',$1)",
    [token]
  );
  await db.query(
    "insert into auth.users(id,email,raw_app_meta_data) values ($1,'u-'||$3||'@accounts.invalid',$2)",
    [id, JSON.stringify({ roster_key: "s-100" }), token]
  );
  const updateUserById = vi.fn().mockResolvedValue({ error: null });
  mocks.admin.mockReturnValue({ auth: { admin: { updateUserById } } });
  const student = {
    role: "student",
    studentNumber: "S-100",
    fullName: "Pilot Student",
    course: "Science",
    yearLevel: 1,
  };
  for (let i = 0; i < 2; i++)
    expect((await (await post("/roster", student)).json()).id).toBe(id);
  expect(
    (await post("/roster", { ...student, fullName: "Another person" })).status
  ).toBe(409);
  const preview = await post("/roster/preview", [
    student,
    { ...student, studentNumber: "S-101" },
    { ...student, fullName: "Different student" },
  ]);
  expect(
    (await preview.json()).map((r: { status: string }) => r.status)
  ).toEqual(["existing", "new", "conflict"]);
  const attempt = { id: "S-100", password: "example-password" };
  expect((await post("/auth/id-login", attempt)).status).toBe(401);
  const issue = async (recovery = false) => {
    const res = await post("/roster/codes", { ids: [id], recovery });
    expect(res.status).toBe(200);
    return (await res.json()).slips[0].code;
  };
  const code = await issue();
  for (let i = 0; i < 5; i++)
    expect(
      (await post("/auth/activate", { id: attempt.id, code: "wrong" })).status
    ).toBe(400);
  expect((await post("/auth/activate", { ...attempt, code })).status).toBe(400);
  const expired = await issue();
  await db.query(
    "update roster_credentials set expires_at=now() where user_id=$1",
    [id]
  );
  expect(
    (await post("/auth/activate", { ...attempt, code: expired })).status
  ).toBe(400);
  const batch = await post("/roster/codes", {
    course: "Science",
    yearLevel: 1,
  });
  const newCode = (await batch.json()).slips[0].code;
  expect(
    (
      await (
        await post("/auth/activate", { id: attempt.id, code: newCode })
      ).json()
    ).name
  ).toBe(student.fullName);
  const claims = await Promise.all(
    [1, 2].map(() => post("/auth/activate", { ...attempt, code: newCode }))
  );
  expect(claims.map(r => r.status).sort()).toEqual([200, 400]);
  expect(updateUserById).toHaveBeenCalledTimes(1);
  expect(
    (
      await db.query(
        "select first_id_login_required from profiles where id=$1",
        [id]
      )
    ).rows
  ).toEqual([{ first_id_login_required: true }]);
  mocks.signIn.mockResolvedValue({
    data: {
      user: { id },
      session: { access_token: "access", refresh_token: "refresh" },
    },
    error: null,
  });
  expect((await post("/auth/id-login", attempt)).status).toBe(200);
  await db.query("insert into auth.sessions values ($1,$2)", [
    randomUUID(),
    id,
  ]);
  expect(
    (
      await db.query(
        "select first_id_login_required from profiles where id=$1",
        [id]
      )
    ).rows
  ).toEqual([{ first_id_login_required: false }]);
  await issue(true);
  expect((await post("/auth/id-login", attempt)).status).toBe(401);
  expect(
    (await db.query("select id from auth.sessions where user_id=$1", [id])).rows
  ).toHaveLength(0);
  const attempts = await Promise.all(
    Array.from({ length: 7 }, () =>
      post("/auth/id-login", { id: "unknown", password: "wrong" })
    )
  );
  expect(attempts.every(response => response.status === 401)).toBe(true);
}, 30000);

it("creates two name-only faculty records with independent IDs and accepts the same request again", async () => {
  const ids = [randomUUID(), randomUUID()];
  for (const id of ids)
    await db.query("insert into auth.users(id) values ($1)", [id]);
  const createUser = vi
    .fn()
    .mockResolvedValueOnce({ data: { user: { id: ids[0] } }, error: null })
    .mockResolvedValueOnce({ data: { user: { id: ids[1] } }, error: null });
  mocks.admin.mockReturnValue({ auth: { admin: { createUser } } });
  for (const id of ids) {
    const input = {
      role: "faculty",
      fullName: "Alex Rivera",
      requestId: randomUUID(),
    };
    for (let retry = 0; retry < 2; retry++) {
      const response = await post("/roster", input);
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        id,
        loginId: `FAC-${input.requestId}`,
      });
    }
  }
  expect(createUser).toHaveBeenCalledTimes(2);
  expect(createUser.mock.calls[0][0].email).toMatch(
    /^u-[a-f0-9-]+@accounts\.invalid$/
  );
});

it("allows a pending student to sign in using their student ID and requires a password change", async () => {
  const id = randomUUID();
  const token = randomUUID();
  await db.query(
    "insert into public.roster_provisioning(login_id,token) values ('first-123',$1)",
    [token]
  );
  await db.query(
    "insert into auth.users(id,email,raw_app_meta_data) values ($1,'u-'||$3||'@accounts.invalid',$2)",
    [id, JSON.stringify({ roster_key: "first-123" }), token]
  );
  const updateUserById = vi.fn().mockResolvedValue({ error: null });
  mocks.admin.mockReturnValue({ auth: { admin: { updateUserById } } });
  const created = await post("/roster", {
    role: "student",
    studentNumber: "FIRST-123",
    fullName: "First Student",
    course: "Science",
    yearLevel: 1,
  });
  expect(created.status).toBe(200);
  mocks.signIn.mockResolvedValue({
    data: {
      user: { id },
      session: { access_token: "access", refresh_token: "refresh" },
    },
    error: null,
  });
  expect(
    (await post("/auth/id-login", { id: "FIRST-123", password: "FIRST-123" }))
      .status
  ).toBe(200);
  expect(
    (
      await db.query(
        "select activation_pending,must_change_password from profiles where id=$1",
        [id]
      )
    ).rows
  ).toEqual([{ activation_pending: false, must_change_password: true }]);
});

it("allows one-time student password recovery and rotates the backup code", async () => {
  const id = randomUUID();
  const loginId = "REC-" + randomUUID().slice(0, 8);
  const firstCode = generateRecoveryCode();
  await db.query("insert into auth.users(id) values ($1)", [id]);
  await db.query(
    "insert into public.profiles(id,full_name,role,roster_managed) values ($1,'Recovery Student','student',true)",
    [id]
  );
  await db.query(
    "insert into public.students(id,student_number,course,year_level) values ($1,$2,'Science',1)",
    [id, loginId]
  );
  await db.query(
    "update public.roster_credentials set recovery_code_hash=$2 where user_id=$1",
    [id, hashRecoveryCode(id, firstCode)]
  );
  await db.query("insert into auth.sessions(id,user_id) values ($1,$2)", [
    randomUUID(),
    id,
  ]);

  const updateUserById = vi.fn().mockResolvedValue({ error: null });
  mocks.admin.mockReturnValue({ auth: { admin: { updateUserById } } });
  const firstRecovery = await post("/auth/recover", {
    id: loginId,
    code: firstCode,
    password: "new-student-password-1",
  });
  expect(firstRecovery.status).toBe(200);
  const firstResult = await firstRecovery.json();
  expect(firstResult.recovery_code).toMatch(/^(?:[A-F0-9]{4}-){7}[A-F0-9]{4}$/);
  expect(
    (
      await db.query(
        "select recovery_code_hash from public.roster_credentials where user_id=$1",
        [id]
      )
    ).rows
  ).toEqual([
    {
      recovery_code_hash: hashRecoveryCode(id, firstResult.recovery_code),
    },
  ]);
  expect(
    (await db.query("select id from auth.sessions where user_id=$1", [id])).rows
  ).toHaveLength(0);
  expect(
    (
      await db.query(
        "select session_version from public.profiles where id=$1",
        [id]
      )
    ).rows
  ).toEqual([{ session_version: 1 }]);
  expect(updateUserById).toHaveBeenCalledWith(id, {
    password: "new-student-password-1",
    app_metadata: { session_version: 1 },
  });

  expect(
    (
      await post("/auth/recover", {
        id: loginId,
        code: firstCode,
        password: "new-student-password-2",
      })
    ).status
  ).toBe(400);

  const secondRecovery = await post("/auth/recover", {
    id: loginId,
    code: firstResult.recovery_code,
    password: "new-student-password-2",
  });
  expect(secondRecovery.status).toBe(200);
  expect(updateUserById).toHaveBeenCalledTimes(2);
});

it("issues a faculty backup code at activation and rotates it during recovery", async () => {
  const id = randomUUID();
  const loginId = "FAC-" + randomUUID().slice(0, 8);
  await db.query("insert into auth.users(id) values ($1)", [id]);
  await db.query(
    "insert into public.profiles(id,full_name,role,roster_managed,activation_pending) values ($1,'Faculty Member','faculty',true,true)",
    [id]
  );
  await db.query(
    "insert into public.faculty(id,employee_number,department,position,programs) values ($1,$2,'','',array[]::text[])",
    [id, loginId]
  );
  const updateUserById = vi.fn().mockResolvedValue({ error: null });
  mocks.admin.mockReturnValue({ auth: { admin: { updateUserById } } });
  const issued = await post("/roster/codes", { ids: [id], recovery: false });
  expect(issued.status).toBe(200);
  const setupCode = (await issued.json()).slips[0].code;
  const preview = await post("/auth/activate", {
    id: loginId,
    code: setupCode,
  });
  expect((await preview.json()).recovery_code).toBeUndefined();
  const activated = await post("/auth/activate", {
    id: loginId,
    code: setupCode,
    password: "faculty-password-1",
  });
  expect(activated.status).toBe(200);
  const backupCode = (await activated.json()).recovery_code;
  expect(backupCode).toMatch(/^(?:[A-F0-9]{4}-){7}[A-F0-9]{4}$/);
  await db.query("insert into auth.sessions(id,user_id) values ($1,$2)", [
    randomUUID(),
    id,
  ]);
  const recovered = await post("/auth/recover", {
    id: loginId,
    code: backupCode,
    password: "faculty-password-2",
  });
  expect(recovered.status).toBe(200);
  const replacement = (await recovered.json()).recovery_code;
  expect(replacement).not.toBe(backupCode);
  expect(
    (await db.query("select id from auth.sessions where user_id=$1", [id])).rows
  ).toHaveLength(0);
  expect(
    (
      await post("/auth/recover", {
        id: loginId,
        code: backupCode,
        password: "faculty-password-3",
      })
    ).status
  ).toBe(400);
  expect(
    (
      await post("/auth/recover", {
        id: loginId,
        code: replacement,
        password: "faculty-password-3",
      })
    ).status
  ).toBe(200);
});
