# Auth and confidentiality hardening: implementation status

This branch is an isolated, un-deployed implementation draft of `AUTHENTICATION-CONFIDENTIALITY-PLAN.md` in the main workspace. Do not use it for the school pilot yet.

## Implemented locally

- Live `profiles.must_change_password` gate, server password endpoint, protected account provisioning/reset flow, and password-change sign-out.
- Double-entry administrator email correction and truthful account-state labels.
- Routine hard deletion blocked for accounts with assignment or evaluation history.
- `draft`, `open`, `frozen`, `closed` period states with transition checks. Freezing stops submissions without releasing reports.
- Removal of administrator individual-response detail UI/API. Submission reset now requires a fixed category and records only safe metadata.
- A database-backed reporting switch; a closed-period, minimum-three-response faculty-summary function; and a migration dropping direct administrator form/score policies.
- Application report paths filter closed periods and cohorts with at least three responses. Open/frozen faculty dashboards return no counts or scores.
- Revised privacy copy distinguishing live-data removal from backup expiry.

## Still required before a pilot

1. Run all migrations against a synthetic-only Supabase staging project, then test direct REST/RPC calls with admin, faculty, student, and flagged-user JWTs. SQL migrations have **not** been executed in this workspace.
2. Complete and test Google identity linking. Supabase may automatically link a verified matching-email OAuth identity; a login button alone does not guarantee “previously manually linked only.” Keep Google login disabled until the hosted project settings and an allowlist/registry design are verified.
3. Add the dry-run-first pilot purge workflow with explicit cohort targeting, and inspect the hosted project's managed backup retention. Do not promise all backup copies expire by day 30 without checking.
4. Add a synthetic staging fixture set, hosted SMTP/OAuth preflight, two-session reset test, migration recovery procedure, and adversarial tests. None can be inferred from passing unit tests.
5. Finish de-identified comment presentation in detailed reports and CSV/PDF/print; verify metadata and formula-injection behavior end to end.
6. Verify the reporting/export kill switch at the database RPC layer and in deployed routes, and confirm safe audit presentation for all event types.
7. Confirm password policy, leaked-password feature availability, manual linking, disabled public signups, and JWT expiry in the actual Supabase project.

## Verification performed

- TypeScript type check: passed.
- Unit suite: 39 tests passed.
- Production build: not verified. Turbopack tried to bind a sandbox-forbidden port during CSS processing; webpack reported a TypeScript-config parser error in this temporary clone.
- Database migration/adversarial checks: not run; no usable local Postgres/Supabase instance was available.

## Operational notes

- Apply migrations `0010`–`0015` and a compatible application together in a maintenance window, then apply `0016_confidential_response_policies.sql` before allowing real users back in. Do not claim confidentiality while the old permissive policies remain.
- The reporting kill switch is `public.security_controls.reports_enabled`; in an incident, set it to `false` and transition the affected period to `frozen`, never `closed` as a freeze mechanism.
- The application uses the server-only service-role client for monitoring and for some filtered reports. Restrict that key to infrastructure operators and treat these handlers as a high-priority audit surface.
