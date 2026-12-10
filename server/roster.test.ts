import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { Hono } from "hono";
import { beforeAll, afterAll, expect, it, vi } from "vitest";
import type { ApiEnvironment } from "./http";
import { registerRoster } from "./roster";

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
