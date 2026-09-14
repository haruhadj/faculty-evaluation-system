# Faculty Evaluation System

A role-aware faculty evaluation platform for Our Lady of Assumption College Inc. The active stack is Next.js App Router, React, Hono, Supabase Auth/Postgres, Zod, Tailwind CSS, and Drizzle ORM.

## Local workflow

```bash
pnpm install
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

To verify the deployed API with three private, runtime-only accounts:

```bash
DOTENV_CONFIG_PATH=.env.local VERIFY_API_URL=https://faculty-evaluation-system-zeta.vercel.app/api bun run verify:api
```

Set `VERIFY_ADMIN_EMAIL`, `VERIFY_ADMIN_PASSWORD`, `VERIFY_STUDENT_EMAIL`, `VERIFY_STUDENT_PASSWORD`, `VERIFY_FACULTY_EMAIL`, and `VERIFY_FACULTY_PASSWORD` in the ignored environment file first. Vercel may redact sensitive production variables when pulling the environment. Such placeholders cannot run the local database verification scripts. The API check uses caller authentication and performs no record writes or invitations.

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

For disposable verification fixtures, add the server-only `SUPABASE_SERVICE_ROLE_KEY` and the `VERIFY_*` values from `.env.example` to an ignored environment file, then run `bun run seed:verification-fixtures`. It creates only the configured student and faculty records plus their assignment, and never prints passwords.

The one-time client handoff uses `bun run admin:convert` to convert the legacy administrator into `admin@faculty-evaluation.local`. It requires `LEGACY_ADMIN_EMAIL`, `ADMIN_DISPLAY_NAME`, and `ADMIN_INITIAL_PASSWORD` only in the ignored environment file. The local-only administrator cannot receive password-reset mail; transfer its generated password securely and use an operator-led password rotation when required.

## Architecture

- `server/app.ts` — Hono API routes, validation, and role gates.
- `server/supabase.ts` — JWT verification and caller-scoped Supabase clients.
- `shared/schemas.ts` — Zod request contracts shared across boundaries.
- `drizzle/schema.ts` — typed PostgreSQL schema.
- `drizzle/0000_clean_azazel.sql` — database constraints, RLS, reports, and atomic evaluation submission.
- `features/auth/auth-context.tsx` — Supabase login/session-to-profile bridge.
- `PRODUCT.md` and `DESIGN.md` — durable product and interface decisions extracted from the XML briefs.

The old Manus scaffold files under `server/_core` and unused demo components are not part of the active build. They can be removed once no generated references are needed for comparison.
