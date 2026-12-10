import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { sql } from "drizzle-orm";
import type { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { rosterStudentSchema, rosterFacultySchema } from "@shared/schemas";
import { getDb } from "./db";
import {
  adminClientOrThrow,
  requireRole,
  type ApiContext,
  type ApiEnvironment,
} from "./http";

function database() {
  const db = getDb();
  if (!db)
    throw new HTTPException(503, { message: "Roster storage unavailable" });
  return db;
}

type Transaction = Parameters<
  Parameters<ReturnType<typeof database>["transaction"]>[0]
>[0];

async function authorizeRosterAdmin(tx: Transaction, c: ApiContext) {
  const [actor] = await tx.execute(
    sql`select id from public.profiles where id=${c.get("user").id} and role='admin' and archived_at is null and not must_change_password and not activation_pending and session_version=${c.get("profile").session_version ?? 0} for share`
  );
  if (!actor)
    throw new HTTPException(403, { message: "Administrator access required" });
  await tx.execute(
    sql`select set_config('request.jwt.claim.sub',${c.get("user").id},true)`
  );
}

async function audit(
  tx: Transaction,
  actor: string,
  target: string,
  action: string
) {
  await tx.execute(
    sql`insert into public.admin_activity(actor_id,target_id,entity,action) values (${actor},${target},'auth.users',${action})`
  );
}

function digest(value: string) {
  const key = process.env.ROSTER_ACTIVATION_SECRET;
  if (!key || key.length < 32)
    throw new HTTPException(503, {
      message: "Roster activation is not configured",
    });
  return createHmac("sha256", key).update(value).digest("hex");
}

export function generateRecoveryCode() {
  return randomBytes(16)
    .toString("hex")
    .toUpperCase()
    .match(/.{4}/g)!
    .join("-");
}

function normalizeRecoveryCode(code: string) {
  return code.replace(/[\s-]/g, "").toUpperCase();
}

export function hashRecoveryCode(userId: string, code: string) {
  const normalizedCode = normalizeRecoveryCode(code);
  return digest(`${userId}:student-recovery:${normalizedCode}`);
}
const identifier = z.string().trim().min(1).max(40);
const invalidCode = () =>
  new HTTPException(400, { message: "Invalid or expired setup code" });
const invalidLogin = () =>
  new HTTPException(401, { message: "Invalid ID or password" });

async function reserveAttempt(key: string, limit: number) {
  const bucket = createHash("sha256").update(key).digest("hex");
  await database().execute(
    sql`delete from public.login_attempts where expires_at<=now()`
  );
  const rows = await database()
    .execute(sql`insert into public.login_attempts as a
    (bucket, attempts, expires_at) values (${bucket},1,now()+interval '15 minutes')
    on conflict (bucket) do update set
      attempts=case when a.expires_at<=now() then 1 else a.attempts+1 end,
      expires_at=case when a.expires_at<=now() then excluded.expires_at else a.expires_at end
    where a.attempts < ${limit} or a.expires_at<=now() returning attempts`);
  if (!rows.length)
    throw new HTTPException(429, {
      message:
        "Sign-in is temporarily unavailable. Please wait 15 minutes and try again.",
    });
  return bucket;
}

export function registerRoster(api: Hono<ApiEnvironment>) {
  const rosterInput = z.discriminatedUnion("role", [
    rosterStudentSchema.extend({ role: z.literal("student") }),
    rosterFacultySchema.extend({
      role: z.literal("faculty"),
      requestId: z.uuid(),
    }),
  ]);

  api.post(
    "/auth/recover",
    zValidator(
      "json",
      z.object({
        id: identifier,
        code: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .regex(/^[a-f\d\s-]+$/i),
        password: z.string().min(8).max(128),
      })
    ),
    async c => {
      const { id, code, password } = c.req.valid("json");
      const normalizedId = id.toLowerCase();
      const ip = process.env.VERCEL
        ? c.req.header("x-vercel-forwarded-for")?.split(",")[0]
        : "local";
      const ipBucket = await reserveAttempt(
        `recovery-ip:${ip ?? "unknown"}`,
        100
      );
      const idBucket = await reserveAttempt(`recovery-id:${normalizedId}`, 5);
      const recovered = await database().transaction(async tx => {
        const [person] = await tx.execute(sql`select p.id,p.session_version,
          r.recovery_code_hash,u.raw_app_meta_data
          from public.roster_credentials r
          join public.profiles p on p.id=r.user_id
          join auth.users u on u.id=p.id
          where lower(r.login_id)=${normalizedId}
            and p.role in ('student','faculty') and p.roster_managed and not p.activation_pending
            and p.archived_at is null and not p.must_change_password
            and r.recovery_code_hash is not null
          for update of p,r`);
        if (!person) return null;

        const expected = Buffer.from(String(person.recovery_code_hash), "hex");
        const provided = Buffer.from(
          hashRecoveryCode(String(person.id), code),
          "hex"
        );
        if (
          expected.length !== provided.length ||
          !timingSafeEqual(expected, provided) ||
          password.toLowerCase() === normalizedId ||
          password.replace(/[\s-]/g, "").toUpperCase() ===
            normalizeRecoveryCode(code)
        )
          return null;

        const nextVersion = Number(person.session_version) + 1;
        const replacementCode = generateRecoveryCode();
        const updated = await adminClientOrThrow().auth.admin.updateUserById(
          String(person.id),
          {
            password,
            app_metadata: {
              ...(person.raw_app_meta_data as Record<string, unknown>),
              session_version: nextVersion,
            },
          }
        );
        if (updated.error)
          throw new HTTPException(503, {
            message: "Password recovery failed. Try again.",
          });

        await tx.execute(
          sql`delete from auth.sessions where user_id=${person.id}`
        );
        await tx.execute(sql`update public.profiles set session_version=${nextVersion}
          where id=${person.id} and session_version=${person.session_version}`);
        await tx.execute(sql`update public.roster_credentials
          set recovery_code_hash=${hashRecoveryCode(String(person.id), replacementCode)}
          where user_id=${person.id}`);
        await tx.execute(sql`insert into public.admin_activity(actor_id,target_id,entity,action)
          values (${person.id},${person.id},'auth.users','PASSWORD_RESET')`);
        return replacementCode;
      });

      if (!recovered)
        throw new HTTPException(400, {
          message: "Roster ID or backup code is invalid.",
        });

      await database().execute(sql`update public.login_attempts
        set attempts=greatest(0,attempts-1) where bucket in (${ipBucket},${idBucket})`);
      c.header("Cache-Control", "no-store");
      return c.json({ success: true, recovery_code: recovered });
    }
  );
  api.post(
    "/roster/preview",
    requireRole("admin"),
    zValidator("json", z.array(rosterStudentSchema).max(100)),
    async c => {
      const rows = c.req.valid("json");
      const entries = await database().transaction(async tx => {
        await authorizeRosterAdmin(tx, c);
        return tx.execute(sql`select lower(r.login_id) as id, p.role,p.full_name,s.course,s.year_level from public.roster_credentials r
        join public.profiles p on p.id=r.user_id left join public.students s on s.id=p.id
        where lower(r.login_id) in (select jsonb_array_elements_text(${JSON.stringify(rows.map(row => row.studentNumber.toLowerCase()))}::jsonb))`);
      });
      const existing = new Map(entries.map(row => [row.id, row]));
      return c.json(
        rows.map(row => {
          const match = existing.get(row.studentNumber.toLowerCase());
          return {
            id: row.studentNumber,
            status: !match
              ? "new"
              : match.role === "student" &&
                  match.full_name === row.fullName &&
                  match.course === row.course &&
                  match.year_level === row.yearLevel
                ? "existing"
                : "conflict",
          };
        })
      );
    }
  );
  api.post(
    "/roster",
    requireRole("admin"),
    zValidator("json", rosterInput),
    async c => {
      const input = c.req.valid("json");
      const login =
        input.role === "student"
          ? input.studentNumber
          : (input.employeeNumber ?? `FAC-${input.requestId}`);
      const normalized = login.toLowerCase();
      if (login.includes("@"))
        throw new HTTPException(400, { message: "Use an ID without @" });
      const [reservation] = await database()
        .execute(sql`insert into public.roster_provisioning(login_id) values (${normalized})
        on conflict(login_id) do update set login_id=excluded.login_id returning token`);
      const email = `u-${reservation.token}@accounts.invalid`;
      const result = await database().transaction(async tx => {
        await authorizeRosterAdmin(tx, c);
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${normalized},24))`
        );
        const [existing] =
          await tx.execute(sql`select p.id,p.full_name,p.role,s.course,s.year_level from public.roster_credentials r join public.profiles p on p.id=r.user_id
        left join public.students s on s.id=p.id
        where lower(r.login_id)=${normalized}`);
        if (existing) {
          if (
            existing.role !== input.role ||
            existing.full_name !== input.fullName ||
            (input.role === "student" &&
              (existing.course !== input.course ||
                existing.year_level !== input.yearLevel))
          )
            throw new HTTPException(409, {
              message: "ID already belongs to a different roster entry",
            });
          await tx.execute(
            sql`delete from public.roster_provisioning where login_id=${normalized} and token=${reservation.token}`
          );
          return { id: existing.id, loginId: login };
        }
        // Recover only unfinished Auth provisioning; a renamed active account keeps its UUID.
        let [user] =
          await tx.execute(sql`select u.id from auth.users u where u.email=${email} and u.raw_app_meta_data->>'roster_key'=${normalized}
        and not exists(select 1 from public.profiles p where p.id=u.id)`);
        if (!user) {
          const created = await adminClientOrThrow().auth.admin.createUser({
            email,
            email_confirm: true,
            ban_duration: "876000h",
            password: randomBytes(32).toString("base64url"),
            app_metadata: { roster_key: normalized },
          });
          if (created.error)
            throw new HTTPException(503, {
              message: "Account provisioning failed. Retry the roster entry.",
            });
          user = { id: created.data.user.id };
        }
        const id = String(user.id);
        await tx.execute(sql`insert into public.profiles(id,full_name,role,activation_pending,roster_managed) values
        (${id},${input.fullName},${input.role},true,true)`);
        if (input.role === "student")
          await tx.execute(sql`insert into public.students(id,student_number,course,year_level) values
        (${id},${login},${input.course},${input.yearLevel})`);
        else
          await tx.execute(sql`insert into public.faculty(id,employee_number,department,position,programs) values
        (${id},${login},${input.department ?? ""},${input.position ?? ""},array(select jsonb_array_elements_text(${JSON.stringify(input.programs)}::jsonb)))`);
        await tx.execute(
          sql`delete from public.roster_provisioning where login_id=${normalized} and token=${reservation.token}`
        );
        await audit(tx, c.get("user").id, id, "ROSTER_IMPORTED");
        return { id, loginId: login };
      });
      return c.json(result);
    }
  );

  api.post(
    "/roster/codes",
    requireRole("admin"),
    zValidator(
      "json",
      z.union([
        z.object({
          ids: z.array(z.uuid()).length(1),
          recovery: z.boolean().default(false),
        }),
        z.object({
          course: z.string().min(1),
          yearLevel: z.number().int().min(1).max(4),
          recovery: z.literal(false).default(false),
        }),
      ])
    ),
    async c => {
      const input = c.req.valid("json");
      const { recovery } = input;
      const slips = await database().transaction(async tx => {
        await authorizeRosterAdmin(tx, c);
        const ids =
          "ids" in input
            ? input.ids
            : (
                await tx.execute(sql`select s.id from public.students s join public.profiles p on s.id=p.id
        where s.course=${input.course} and s.year_level=${input.yearLevel} and p.activation_pending and p.archived_at is null`)
              ).map(row => String(row.id));
        const issued = [];
        for (const id of [...new Set(ids)].sort()) {
          const [person] =
            await tx.execute(sql`select p.full_name,p.activation_pending,r.login_id from public.profiles p join public.roster_credentials r on r.user_id=p.id
          where p.id=${id} and p.archived_at is null for update of p,r`);
          if (!person || (!person.activation_pending && !recovery))
            throw new HTTPException(409, {
              message:
                "Select pending roster accounts, or use individual recovery for an active account",
            });
          const code = randomBytes(9).toString("base64url");
          await tx.execute(
            sql`update public.roster_credentials set code_hash=${digest(id + ":" + code)},expires_at=now()+interval '7 days',attempts=0 where user_id=${id}`
          );
          if (recovery) {
            const restricted =
              await adminClientOrThrow().auth.admin.updateUserById(id, {
                ban_duration: "876000h",
              });
            if (restricted.error)
              throw new HTTPException(503, {
                message: "Could not restrict the account. Retry recovery.",
              });
            await tx.execute(
              sql`update public.profiles set activation_pending=true,session_version=session_version+1 where id=${id}`
            );
            await tx.execute(
              sql`delete from auth.sessions where user_id=${id}`
            );
          }
          await audit(tx, c.get("user").id, id, "ACTIVATION_ISSUED");
          issued.push({
            name: person.full_name,
            loginId: person.login_id,
            code,
          });
        }
        return issued;
      });
      c.header("Cache-Control", "no-store");
      return c.json({ slips });
    }
  );

  api.post(
    "/auth/activate",
    zValidator(
      "json",
      z.object({
        id: identifier,
        code: z.string().trim().min(1).max(80),
        password: z.string().min(10).max(128).optional(),
      })
    ),
    async c => {
      const { id, code, password } = c.req.valid("json");
      const result = await database().transaction(async tx => {
        const [person] =
          await tx.execute(sql`select p.id,p.full_name,p.role,p.roster_managed,p.session_version,s.course,s.year_level,r.code_hash from public.roster_credentials r
        join public.profiles p on p.id=r.user_id left join public.students s on s.id=p.id
        where lower(r.login_id)=lower(${id}) and p.activation_pending and p.archived_at is null and r.expires_at>now() and r.attempts<5 and r.code_hash is not null for update of p,r`);
        if (!person) return null;
        if (
          !timingSafeEqual(
            Buffer.from(String(person.code_hash), "hex"),
            Buffer.from(digest(person.id + ":" + code), "hex")
          )
        ) {
          const [row] = await tx.execute(
            sql`update public.roster_credentials set attempts=attempts+1 where user_id=${person.id} returning attempts`
          );
          if (row.attempts === 5)
            await tx.execute(
              sql`insert into public.admin_activity(target_id,entity,action) values (${person.id},'auth.users','ACTIVATION_LOCKED')`
            );
          return null;
        }
        let recoveryCode: string | undefined;
        if (password) {
          if (password === id || password === code)
            throw new HTTPException(400, {
              message:
                "Choose a password different from your ID and setup code",
            });
          const version = Number(person.session_version) + 1;
          if (person.role === "faculty" && person.roster_managed)
            recoveryCode = generateRecoveryCode();
          const updated = await adminClientOrThrow().auth.admin.updateUserById(
            String(person.id),
            {
              password,
              ban_duration: "none",
              app_metadata: { session_version: version },
            }
          );
          if (updated.error)
            throw new HTTPException(503, {
              message: "Could not finish activation. Try again.",
            });
          await tx.execute(
            sql`delete from auth.sessions where user_id=${person.id}`
          );
          await tx.execute(
            sql`update public.profiles set activation_pending=false,first_id_login_required=true,must_change_password=false,session_version=${version} where id=${person.id}`
          );
          await tx.execute(
            sql`update public.roster_credentials set code_hash=null,expires_at=null,
              recovery_code_hash=case when ${recoveryCode ?? null}::text is null then recovery_code_hash
                else ${recoveryCode ? hashRecoveryCode(String(person.id), recoveryCode) : null} end
              where user_id=${person.id}`
          );
          await audit(
            tx,
            String(person.id),
            String(person.id),
            "ACCOUNT_ACTIVATED"
          );
        }
        return {
          name: person.full_name,
          course: person.course,
          year: person.year_level,
          ...(recoveryCode ? { recovery_code: recoveryCode } : {}),
        };
      });
      if (!result) throw invalidCode();
      c.header("Cache-Control", "no-store");
      return c.json(result);
    }
  );

  api.post(
    "/auth/id-login",
    zValidator(
      "json",
      z.object({ id: identifier, password: z.string().min(1).max(128) })
    ),
    async c => {
      const { id, password } = c.req.valid("json");
      const ip = process.env.VERCEL
        ? c.req.header("x-vercel-forwarded-for")?.split(",")[0]
        : "local";
      const ipBucket = await reserveAttempt("ip:" + (ip ?? "unknown"), 100);
      // Pending students use their ID once to start the password setup flow.
      const bootstrapPassword =
        password === id
          ? digest("student-first-login:" + id.toLowerCase())
          : "";
      await database().transaction(async tx => {
        const [student] =
          await tx.execute(sql`select p.id from public.profiles p
          join public.students s on s.id=p.id
          where lower(s.student_number)=lower(${id}) and p.activation_pending and p.roster_managed
            and p.archived_at is null and p.session_version=0 for update of p`);
        if (!student || password !== id) return;
        const updated = await adminClientOrThrow().auth.admin.updateUserById(
          String(student.id),
          {
            password: bootstrapPassword,
            ban_duration: "none",
          }
        );
        if (updated.error)
          throw new HTTPException(503, {
            message: "Could not start account setup. Try again.",
          });
        await tx.execute(sql`update public.profiles set activation_pending=false, first_id_login_required=false,
          must_change_password=true where id=${student.id}`);
        await tx.execute(
          sql`update public.roster_credentials set code_hash=null, expires_at=null where user_id=${student.id}`
        );
      });
      const [user] = await database()
        .execute(sql`select u.email,u.id,p.session_version,p.first_id_login_required,p.must_change_password,p.role from auth.users u join public.profiles p on p.id=u.id
      join public.roster_credentials r on r.user_id=p.id where lower(r.login_id)=lower(${id}) and not p.activation_pending and p.archived_at is null`);
      if (!user) throw invalidLogin();
      const auth = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        { auth: { persistSession: false, autoRefreshToken: false } }
      );
      const { data, error } = await auth.auth.signInWithPassword({
        email: String(user.email),
        password:
          user.role === "student" &&
          user.must_change_password &&
          password === id
            ? bootstrapPassword
            : password,
      });
      if (error || !data.session || data.user.id !== user.id)
        throw invalidLogin();
      if (user.first_id_login_required) {
        const active = await database()
          .execute(sql`update public.profiles set first_id_login_required=false where id=${user.id}
          and session_version=${user.session_version} and not activation_pending and archived_at is null returning id`);
        if (!active.length) throw invalidLogin();
      }
      await database().execute(
        sql`update public.login_attempts set attempts=greatest(0,attempts-1) where bucket = ${ipBucket}`
      );
      c.header("Cache-Control", "no-store");
      return c.json({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
    }
  );
}
