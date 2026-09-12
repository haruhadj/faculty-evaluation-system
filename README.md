# Faculty Evaluation System

A role-aware faculty evaluation platform for Our Lady of Assumption College Inc. The active stack is Next.js App Router, React, Hono, Supabase Auth/Postgres, Zod, Tailwind CSS, and Drizzle ORM.

## Local workflow

```bash
bun install
bun run dev
```

The web app runs at `http://localhost:3000`, with Hono mounted under `/api`. Install Node.js as well as Bun: package scripts use Node for Next.js, TypeScript, and Vitest.

Useful checks:

```bash
bun run check
bun run test
bun run build
bun run start
```

To verify the deployed API against the existing testing accounts without a local service-role key:

```bash
DOTENV_CONFIG_PATH=.env.local VERIFY_API_URL=https://faculty-evaluation-system-zeta.vercel.app/api bun run verify:api
```

Vercel may redact sensitive production variables when pulling the environment. Such placeholders cannot run the local database verification scripts. The API check uses caller authentication and performs no record writes or invitations.

PDF reports embed licensed fonts for extended Latin, Greek, Cyrillic and Chinese text. Characters outside the bundled fonts return an export error recommending CSV, which preserves the original text.

## Supabase setup

The checked-in `.env.example` describes the supported environment variables. The existing public Supabase URL and publishable key are enough for authentication and caller-scoped API access. Keep the service-role key server-only; it is needed only when an administrator invites a new student or faculty Auth account through the API.

Apply the checked-in Drizzle migrations in order before deploying dependent application changes. Later migrations add administration, period snapshots, and immutable submissions; the initial migration alone is insufficient. Do not reset or reseed an existing shared database.

To use Drizzle CLI directly, add the Supabase pooler connection string as `DATABASE_URL`, then run:

```bash
bun run db:generate
bun run db:migrate
```

## First administrator

Create the first user in Supabase Auth, then insert its profile using the Auth user's UUID:

```sql
insert into public.profiles (id, full_name, role)
values ('AUTH_USER_UUID', 'Administrator name', 'admin');
```

After that, the Hono middleware derives every workspace from `profiles.role`; changing the URL cannot grant another role.

For a disposable local test setup, add the server-only `SUPABASE_SERVICE_ROLE_KEY` to `.env` and run `bun run seed:test-accounts`. It creates one admin, one student, one faculty account, and a student-to-faculty assignment. The command prints the credentials and is intentionally unavailable with the publishable key alone.

## Architecture

- `server/app.ts` — Hono API routes, validation, and role gates.
- `server/supabase.ts` — JWT verification and caller-scoped Supabase clients.
- `shared/schemas.ts` — Zod request contracts shared across boundaries.
- `drizzle/schema.ts` — typed PostgreSQL schema.
- `drizzle/0000_clean_azazel.sql` — database constraints, RLS, reports, and atomic evaluation submission.
- `client/src/contexts/AuthContext.tsx` — Supabase login/session-to-profile bridge.
- `PRODUCT.md` and `DESIGN.md` — durable product and interface decisions extracted from the XML briefs.

The old Manus scaffold files under `server/_core` and unused demo components are not part of the active build. They can be removed once no generated references are needed for comparison.
