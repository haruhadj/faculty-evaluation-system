# Faculty Evaluation System

A production-hosted academic demonstration for Our Lady of Assumption College Inc. Student evaluations, faculty results, and administrator management use Next.js App Router, React, Hono, Supabase Auth/Postgres, Zod, Tailwind CSS, and Drizzle ORM. Results are not official institutional evaluations.

See [production readiness and verification](docs/production-readiness.md) for the current release evidence and deployment procedure.

## Local workflow

Use Node.js 24 and the pnpm version pinned in `package.json`.

```bash
pnpm install --frozen-lockfile
cp .env.example .env
# Fill in the project's environment values before starting.
pnpm dev
```

The app runs at `http://localhost:3000`, with Hono mounted under `/api`.

```bash
pnpm check
pnpm lint
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
pnpm audit --prod --audit-level=high
pnpm build
pnpm start
```

Browser tests use a mock Supabase hostname and synthetic sessions. The unit suite also runs all database migrations and authorization cases inside ephemeral PostgreSQL via PGlite. Hosted Supabase verification remains separate.

## Supabase setup

`.env.example` describes the supported variables:

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: browser and server authentication. Set these before building.
- `SUPABASE_SERVICE_ROLE_KEY`: **server only**, required for account/password management, monitoring, and filtered reporting.
- `DATABASE_URL`: **server only**, required at runtime for transactional submissions, resets, and person updates, as well as migrations. Use the project's Supabase pooler connection.
- `ROSTER_ACTIVATION_SECRET`: **server only**, at least 32 characters of random secret material, required for hashing one-time roster activation codes.

Apply all checked-in migrations, currently `0000` through `0024`, before deploying the corresponding application. Do not reset or reseed an existing shared database.

```bash
pnpm db:migrate
```

`pnpm db:generate` is for creating migrations during development; production rollout uses reviewed, checked-in migrations.

## First administrator

Create the first user in Supabase Auth, then insert its profile with the Auth user's UUID:

```sql
insert into public.profiles (id, full_name, role)
values ('AUTH_USER_UUID', 'Administrator name', 'admin');
```

Hono derives every workspace from the authenticated profile. Changing the URL cannot grant another role. Administrators can then provision accounts, manage questionnaires and periods, assign students, monitor completion, and release results by closing a period.

## Synthetic staging verification

Use a separate Supabase project and an ignored `.env.staging`. Configure all runtime variables, the six `VERIFY_*_EMAIL` / `VERIFY_*_PASSWORD` account values, and `VERIFY_STAGING_CONFIRM=synthetic-only`. Never copy staging verification credentials into production.

```bash
DOTENV_CONFIG_PATH=.env.staging pnpm db:migrate
DOTENV_CONFIG_PATH=.env.staging pnpm seed:verification-fixtures
DOTENV_CONFIG_PATH=.env.staging pnpm verify:db
DOTENV_CONFIG_PATH=.env.staging pnpm verify:concurrency
DOTENV_CONFIG_PATH=.env.staging pnpm verify:reports
DOTENV_CONFIG_PATH=.env.staging pnpm verify:password-reset-sessions
DOTENV_CONFIG_PATH=.env.staging pnpm verify:submission
DOTENV_CONFIG_PATH=.env.staging pnpm verify:api
```

The fixture seed creates the configured accounts and an open verification period if needed. API verification expects existing synthetic response rows for meaningful direct-RLS checks. On a fresh disposable staging project, `pnpm seed:staging-responses` (with the same environment prefix) supplies them and changes the test period; run the fixture seed again afterward to ensure an open submission assignment.

These commands write synthetic data/settings: password verification changes and restores the fixture password while advancing its session version; submission verification creates and resets a test form; API verification toggles reporting and records audit events. Database, concurrency, and threshold transaction fixtures roll back. They must not be run against a real-user production project.

Set `VERIFY_API_URL=https://your-staging-host/api` for `verify:api` and `verify:submission` to exercise the hosted Next.js boundary. Without it, they exercise Hono locally against hosted staging services. A locally built production server can also be checked this way.

## Reporting and confidentiality

Scores and comments release only for closed periods with at least three responses, while reporting is enabled. Faculty may see live aggregate completion counts. Historical calculations use the questionnaire snapshot saved when the period opened. Comments omit student names and submission times; their wording may still identify an author.

PDF reports embed licensed fonts for extended Latin, Greek, Cyrillic, and Chinese text. Unsupported characters return an export error recommending CSV, which preserves the original text.

## Architecture

- `server/app.ts` — Hono routes, validation, role gates, and report aggregation.
- `server/administration.ts` — administrator workflows.
- `server/supabase.ts`, `server/db.ts`, `server/passwords.ts` — authentication, transaction identity, and session invalidation.
- `shared/schemas.ts` — shared Zod request contracts.
- `drizzle/schema.ts`, `drizzle/*.sql` — schema, migrations, RLS, and atomic submission routines.
- `features/auth/auth-context.tsx` — authenticated session/profile and private cache lifecycle.
- `features/student`, `features/faculty`, `features/admin` — role workspaces.
- `PRODUCT.md`, `DESIGN.md` — product and interface decisions.
- `.github/workflows/verify.yml` — automated release checks without production secrets.
