# Auth and confidentiality hardening: implementation status

This is an un-deployed hardening implementation. Do not use it for the school pilot until the staging and hosted-Supabase checks listed below are completed.

## Implemented locally

- Live `profiles.must_change_password` gate, server password endpoint, protected account provisioning/reset flow, and password-change sign-out.
- Double-entry administrator email correction and truthful account-state labels.
- Routine hard deletion blocked for accounts with assignment or evaluation history.
- `draft`, `open`, `frozen`, `closed` period states with transition checks. Freezing stops submissions without releasing reports.
- Removal of administrator individual-response detail UI/API. Submission reset now requires a fixed category and records only safe metadata.
- A database-backed reporting switch; a closed-period, minimum-three-response faculty-summary function; and a migration dropping direct administrator form/score policies.
- Application report paths filter closed periods and cohorts with at least three responses. Open/frozen faculty dashboards return no counts or scores.
- Revised privacy copy distinguishing live-data removal from backup expiry.
- Google login, connected-account link/unlink controls, server-derived identity-state synchronization, and link/unlink audit events. The hosted provider/manual-linking/signup settings still need verification.
- A dry-run-first pilot purge command (`pnpm purge:pilot-data`) with explicit cohort and period scope checks.
- An administrator-facing, confirmed and audited reporting/export emergency control.
- Hardened legacy security-definer routines in migration `0018_harden_security_definer_functions.sql`.
- Schema-constrained audit entity/action values in migration `0019_constrain_audit_events.sql`.

## Still required before a pilot

1. Run all migrations against a synthetic-only Supabase staging project, then test direct REST/RPC calls with admin, faculty, student, and flagged-user JWTs. SQL migrations have **not** been executed in this workspace.
2. Configure and test Google identity linking in the hosted project. Verify the provider, manual linking, allowed redirects, disabled public signups, and that unknown Google users cannot create accounts.
3. Run the dry-run-first pilot purge workflow against synthetic staging data and inspect the hosted project's managed backup retention. Do not promise all backup copies expire by day 30 without checking.
4. Add a synthetic staging fixture set, hosted SMTP/OAuth preflight, two-session reset test, migration recovery procedure, and adversarial tests. None can be inferred from passing unit tests.
5. Finish de-identified comment presentation in detailed reports and CSV/PDF/print; verify metadata and formula-injection behavior end to end.
6. Exercise the reporting/export kill switch in staging and confirm safe audit presentation for all event types.
7. Confirm password policy, leaked-password feature availability, manual linking, disabled public signups, and JWT expiry in the actual Supabase project.

## Verification performed

- TypeScript type check: passed.
- Unit suite: 40 tests passed.
- Production build: not verified. Turbopack tried to bind a sandbox-forbidden port during CSS processing; webpack reported a TypeScript-config parser error in this temporary clone.
- Database migration/adversarial checks: not run; no usable local Postgres/Supabase instance was available.

## Operational notes

- Apply migrations `0010`–`0019` and a compatible application together in a maintenance window, then apply `0016_confidential_response_policies.sql` before allowing real users back in. Do not claim confidentiality while the old permissive policies remain.
- The reporting kill switch is available in the administrator dashboard and stores `public.security_controls.reports_enabled`; in an incident, disable reports/exports and transition the affected period to `frozen`, never `closed` as a freeze mechanism.
- The application uses the server-only service-role client for monitoring and for some filtered reports. Restrict that key to infrastructure operators and treat these handlers as a high-priority audit surface.
