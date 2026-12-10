# Authentication, Confidentiality, and Real-User Testing Hardening (v4)

## Roster activation rollout

Apply migration 0024 and configure the server-only `ROSTER_ACTIVATION_SECRET` before deploying the roster UI. Resolve any case-insensitive student/faculty ID collisions reported by the unique index before retrying the migration. The migration preserves existing account UUIDs and credentials.

Admins add approved students individually or by CSV with full name, student ID, course and year. Faculty creation requires a name and generates a faculty ID when needed. In the student directory select course and year to issue class setup codes. Give each code privately to its owner. The recipient opens `/activate`, confirms the record, sets a password and signs in with their ID. Google linking is available after sign-in. For recovery, verify the person and issue an individual recovery code.

Keep public signup disabled and enable manual identity linking in Supabase. Before production, verify provisioning, password sign-in, Google linking and session revocation against test-faculty. If rollout is paused, stop issuing codes and preserve roster data and activation checks until all pending accounts are reconciled.



> Current release evidence: [2026-10-07 production readiness](docs/production-readiness.md). The history below describes earlier work and deployments; it does not establish that the latest source is deployed.

## Revision history

V1 established the original recommendations. V2 added threat modeling, adversarial tests, backup analysis, staging, and rollout sequencing. V3 corrected session-revocation claims, threat boundaries, reset-note handling, email correction, Google identity matching, and comment de-identification. V4 adds live database enforcement for forced password changes, a distinct frozen evaluation state, and synthetic-only staging. This saved version also resolves the remaining implementation details for those changes.

## Implementation status (staging verification and production rollout — 2026-09-26)

This records repository evidence, completed checks in the separate `test-faculty` staging project, and production database migrations applied through `0020`. A passing health check confirms the production API responds; it does not replace production role-based security verification or a real first-time-password onboarding check.

Status key: **Implemented in source** means code/migration/UI is present. **Partial** means part is present but at least one stated requirement is missing. **Not implemented** means the planned feature was not found in the repository. **Verify operationally** means source inspection cannot establish the live Supabase/deployment state. **Test pending** means the requirement may be implemented but has no adequate current verification evidence.

| Plan area                                                                        | Status                                                         | Evidence and remaining work                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin-managed accounts; no custom email-verification workflow                    | **Production verified**                                        | Admin-provisioned accounts use the administrator-provided password directly. Public signup is disabled; Google/manual linking and SMTP were separately confirmed operational.                                                                                                                                                                                                                                                                                                         |
| Live forced-password gate                                                        | **Production verified**                                        | Migration `0022` adds a session-version authorization check to `current_profile_role()` and the Hono authenticator. The password-change gate remains available for recovery flows, while admin-managed passwords no longer force a second password page.                                                                                                                                                                                                                              |
| Self-service/admin password reset and session behavior                           | **Production verified**                                        | A disposable production student’s pre-reset token was denied by both the deployed API and direct RLS after an administrator reset. Signing in with the newly assigned password reached `/auth/me` with `password_change_required: false`.                                                                                                                                                                                                                                             |
| Supabase password strength / breached-password configuration                     | **Verify operationally**                                       | The app enforces a minimum of 8 characters; Supabase project-level strength and breached-password settings cannot be established from this repository.                                                                                                                                                                                                                                                                                                                                |
| Admin email correction                                                           | **Implemented in source**                                      | Double-entry schema, duplicate check, affected person/role confirmation copy, immediate `email_confirm: true`, and account activity logging are implemented (`shared/schemas.ts`, `features/admin/Administration.tsx`, `server/administration.ts`). Unit coverage exists.                                                                                                                                                                                                             |
| Archived accounts, account labels, and administrator-directed permanent deletion | **Production API verified**                                    | A disposable production account was permanently deleted through the deployed administrator API; its Auth identity and profile were confirmed absent afterward. Archive remains the reversible access-suspension option. Browser-confirmation coverage remains part of authenticated acceptance.                                                                                                                                                                                       |
| Optional Supabase Google identity (login, link, unlink, identity sync, audit/UI) | **Verified in staging**                                        | Google provider, manual linking, callbacks, linking, Google sign-in, unlinking, and password fallback were manually tested. An unknown Google account was denied without registration. Production requires its own provider credentials and verification.                                                                                                                                                                                                                             |
| Evaluation period lifecycle (`draft/open/frozen/closed`)                         | **Verified in staging**                                        | The migration, transition trigger, API schema, and UI are deployed. `pnpm verify:db` confirmed `open → frozen → open → closed` behavior and that frozen blocks submissions without releasing reports.                                                                                                                                                                                                                                                                                 |
| Direct RLS protection for identified responses                                   | **Production verified**                                        | Disposable administrator and faculty JWTs returned no identified evaluation-form rows through direct REST. The deployed API also enforced student/faculty/admin role boundaries and faculty-result ownership.                                                                                                                                                                                                                                                                         |
| Security-definer function hardening                                              | **Verified in staging**                                        | Migrations `0018` and `0019` are deployed. Staging checks exercised the protected RPC/trigger paths; functions use fixed search paths, schema-qualified references, and non-public execute grants. Re-run the checks after production deployment.                                                                                                                                                                                                                                     |
| Submission reset categories and safe audit event                                 | **Implemented in source**                                      | Strict fixed-category request schema, SQL validation, reset RPC, pending-state restoration by deleting the form, and category/actor/target audit record exist (`shared/schemas.ts`, `drizzle/0013_submission_reset.sql`, `server/app.ts`). Unit tests reject free-text notes and invalid categories.                                                                                                                                                                                  |
| Thresholded reporting and comment envelope                                       | **Implemented in source; adversarial threshold tests pending** | The safe summary function gates on `closed` plus at least three responses and returns comment text without response IDs, student IDs, timestamps, or stable order. Admin list/export queries also require closed periods and `response_count >= 3`. The current test suite does not prove 1–2 suppression, 3-response release parity, or forged-parameter behavior against a real database. Comment wording can still self-identify; the privacy notice documents that residual risk. |
| Monitoring counts during open/frozen periods                                     | **Production browser verified**                                 | Faculty monitoring refreshes every 30 seconds and exposes only aggregate assigned/submitted completion progress while the period is open or frozen. It withholds scores, categories, criteria, comments, and interpretations until release. This creates an accepted small-cohort inference risk without revealing any respondent identity.                                                                                                                                                    |
| Report availability API states and report/export confidentiality                 | **Implemented in source; real-database verification pending**  | The faculty summary RPC returns lifecycle and availability states. The faculty-performance list and report overview return explicit `reportAvailability` metadata, while retaining their existing availability fields for compatible clients. The report register explains `period_open` and `below_threshold`. CSV/PDF exports are aggregate, formula-escaped, and include a confidentiality/use-limitation notice. Verify every state against a real database.                      |
| Account-security and generic audit logs                                          | **Verified in staging**                                        | Audits contain event/actor/target/safe fields only; `0019` is deployed and constrains known events without free-text details.                                                                                                                                                                                                                                                                                                                                                         |
| Privacy notice and testing guide                                                 | **Partial — backup wording removed from this release**         | The scripted/non-official scope, employment-use prohibition, external consent/survey, and prepared-comment guidance remain. Do not make any promise about provider-managed backup expiry; backup retention/restore work is deliberately out of scope on the Free plan.                                                                                                                                                                                                                |
| Purge script with dry run                                                        | **Verified in staging**                                        | `pnpm purge:pilot-data` ran in dry-run mode against the designated staging cohort and reported the scoped row counts. It remains dry-run by default and requires explicit confirmation before any deletion.                                                                                                                                                                                                                                                                           |
| Backup ownership, pre-test backup, restore drill, retention window               | **Dropped from this release**                                  | This requires paid-plan backup capabilities and is not part of the Free-plan thesis release. The project makes no all-copies-by-a-date promise.                                                                                                                                                                                                                                                                                                                                       |
| Staging isolation and separated credentials                                      | **Verified with documented exception**                         | A separate `test-faculty` project and separate credentials were used; migrations and tests ran there. Fixtures are otherwise synthetic. The user-approved Gmail account used for OAuth/SMTP testing is a deliberate, limited exception and must be purged with the test cohort.                                                                                                                                                                                                       |
| SMTP sender, templates, redirects, spam placement                                | **Verified in staging**                                        | Resend SMTP was configured and a password-reset email to the staging test account was accepted by Supabase and received. Recheck sender/domain and delivery after production configuration.                                                                                                                                                                                                                                                                                           |
| Report/export kill switch                                                        | **Production verified**                                        | The reporting control was disabled through the deployed API, report access returned `503`, and the control was restored to enabled before cleanup.                                                                                                                                                                                                                                                                                                                                    |
| Migration rollout and recovery                                                   | **Runbook documented; production migration verified**          | Production migrations through `0022` are applied, including session-version authorization. The [production fix-forward and recovery runbook](docs/production-fix-forward-recovery.md) records safe containment and recovery steps. Never restore the old insecure administrator response policies.                                                                                                                                                                                    |
| Verification suite required by this plan                                         | **Production checks substantially complete**                   | Local checks pass: `pnpm check`, `pnpm test` (43 tests), and `pnpm test:e2e` (10 browser checks). Production has verified administrator-password onboarding, stale-token and direct-REST denial, role boundaries, reporting kill switch, permanent deletion, and faculty progress-only browser behavior. Thresholded reporting still requires an isolated real-database period; broader authenticated faculty/student workflow acceptance and pilot/purge work remain.                         |

**Overall:** production password, stale-token, direct-RLS, role-boundary, reporting-switch, deletion, migration, and faculty progress-only monitoring checks are complete. The remaining work is deliberately isolated-period acceptance: test report thresholds without touching the currently open operational period; complete broader authenticated faculty/student workflow acceptance; complete the thesis pilot; then run the explicitly confirmed live-data purge. Backup retention and restoration are explicitly **dropped** from this Free-plan release.

**Local checks run for this audit:** `pnpm check` passed; `pnpm test` passed (10 files, 43 tests); `pnpm test:e2e` passed (10 browser checks). `pnpm build` did not complete: Next.js/Turbopack failed while processing `app/globals.css` because it could not create a helper process (`Operation not permitted`). Treat the build as **unverified**, not as a passing check or a confirmed source-code defect. Repository-wide `pnpm format:check` still reports pre-existing formatting drift in unrelated pages; all files changed for this implementation were formatted.

## Goals and threat model

Prepare the system for controlled school testing while preserving administrator-managed accounts.

- Protect individual evaluation content from administrators and faculty using either the application or Supabase directly with their own authenticated JWTs.
- Protect accounts from unauthorized creation and prevent test-cohort personal data from spreading across production and staging.
- Infrastructure operators with the Supabase `service_role` key, SQL Editor, Postgres console, or equivalent privileged access can bypass RLS. Restrict and document that access; application-layer controls cannot protect against it.
- MFA, institutional SSO, and physical/device security are deferred.

## Authentication and account lifecycle

- Keep mixed onboarding: individually created students/faculty receive temporary passwords; bulk imports and administrators receive invitations. Do not add a custom email-verification workflow.
- Store `must_change_password` in a protected `profiles` column, writable only through server/service-role operations. It is the authorization source of truth; `app_metadata` may mirror it for display but must not be trusted for access decisions.
- Make `current_profile_role()` perform a live database lookup and return `NULL` when the account is archived or requires a password change. Existing restrictive RLS policies must then deny role-gated direct REST/RPC access, including requests using already-issued JWTs.
- Route `GET /auth/me` and `PATCH /auth/password` through verified-token-aware server handlers using the server-only service-role client. Derive the user ID only from the verified JWT; never accept it from the request. Do not use a self-read RLS exception, since the restrictive policy would still deny the request.
- While the flag is set, permit only `/auth/me` and `/auth/password`; all other Hono endpoints return a structured `PASSWORD_CHANGE_REQUIRED` error. In the password handler, update the Auth password first, then clear the database flag. If clearing fails, keep access restricted and return a recoverable error.
- Migrate existing flagged accounts with a one-time script, temporarily recognizing the legacy metadata flag. Remove legacy support after migration is verified.
- After voluntary or recovery password changes, globally sign out the user's sessions and require login again. For an administrator-provisioned temporary password, clear the live database gate and keep the current verified session so the user can proceed directly to their role dashboard. If Supabase reports a voluntary-change session is already gone, clear local state and treat that as success.
- Do not promise admin-triggered revocation of a target user's sessions. Supabase's documented admin sign-out requires that user's JWT, and revoked refresh tokens do not invalidate access JWTs before expiry. Keep access-token expiry reasonably short and rely on the live database gate for immediate authorization changes. Test two simultaneous sessions during an administrator reset.
- Configure a suitable minimum password length and verify Supabase settings explicitly. Use breached-password protection if the current plan supports it; Supabase currently limits that feature to Pro and above. Consider reauthentication/current-password verification for voluntary password changes. Application rate limiting on `/auth/password` is optional defense-in-depth, not a release blocker.
- For administrator email correction, require the new address to be entered twice, identify the affected user's name and role in the confirmation, and state that the address becomes the sign-in and recovery destination immediately. Keep the change audit-logged and set `email_confirm: true`; do not imply that this verifies mailbox ownership.
- Preserve archived-account checks as a single live database authorization rule; do not duplicate state through Supabase bans.
- Show truthful account states: `Invitation pending`, `Admin-provisioned — never signed in`, `Active`, `Password change required`, and `Archived`. Never label admin-provisioned addresses as verified.
- Offer archive as the reversible access-suspension option. Administrators may permanently delete another account, including its assignments, evaluation forms/scores, assignment rules, profile, and Auth identity, after an explicit irreversible confirmation. Never allow self-deletion or deletion of the last active administrator.

## Optional Google identity

- Enable Supabase manual identity linking and disable public Auth signups in project settings.
- Add Google sign-in only for accounts with an already-linked Google identity.
- Add Connect/Disconnect Google controls to Account Settings using `linkIdentity` and `unlinkIdentity`. Keep email/password sign-in available for every account.
- Permit linking for all roles only after forced password setup is complete.
- Allow the linked Google email to differ from the primary school email. Show both addresses to the user and a non-alarming `Google linked — different address` indicator to administrators. Never replace the recovery/sign-in address implicitly.
- Synchronize identity state by inspecting the authenticated Supabase user's actual identities on the server. Ignore client-submitted linked-state claims; audit only verified state transitions.
- Log Google link and unlink events without storing provider tokens.

## Evaluation confidentiality and period lifecycle

### Period states and transitions

Replace the overloaded active/inactive interpretation with `draft`, `open`, `frozen`, and `closed` states:

- `draft`: configured but not available for submissions or reports.
- `open`: accepts submissions; reports remain hidden.
- `frozen`: submissions are stopped and reports remain hidden; used for incident response or a temporary pause.
- `closed`: submissions are stopped; reports may be released when the response threshold is met.

Allowed transitions are `draft → open`, `open → frozen | closed`, and `frozen → open | closed`. `closed` is terminal. Enforce at most one operational period in `open` or `frozen` state. Migrate existing rows as follows: `is_active = true` becomes `open`; inactive rows with `opened_at IS NOT NULL` become `closed`; inactive rows without `opened_at` become `draft`. Submission functions require `open`; report functions require `closed`.

### Response access and release

- Remove administrator individual-response viewing from the UI and application API.
- Revoke direct administrator `SELECT` access to identified `evaluation_forms` and `evaluation_scores` rows through Supabase. PostgreSQL combines permissive RLS policies with OR, so old policies must be explicitly dropped before confidentiality tests can pass.
- Replace direct access with narrowly scoped security-definer functions that expose only identified assignment/completion status, reset eligibility, thresholded aggregates, and de-identified comment batches.
- Each security-definer function must derive identity and role inside the function from `auth.uid()` and live database state; never trust client-supplied user or role parameters. Pin a fixed `search_path`, schema-qualify referenced objects, revoke execute from `PUBLIC`, and grant execute only to required roles.
- Require a fixed submission-reset category: `technical_issue`, `accidental_submission`, `student_requested_reset`, `authorized_test_reset`, or `administrative_correction`. Do not accept free-text notes. Confirm the reset, restore the assignment to pending, and log only the category, actor, target, and time.
- Release scores and comments only when the period is `closed` and at least three responses exist for that faculty-period. Apply the same threshold to faculty and administrators.
- While a period is `open` or `frozen`, administrators may see exact completion status for monitoring; faculty may see only aggregate assigned/submitted completion progress, never respondent identities, individual responses, scores, category/criterion averages, comments, or interpretations. Document the accepted small-cohort inference risk.
- Report APIs return separate lifecycle and availability values:

  ```ts
  periodState: "draft" | "open" | "frozen" | "closed";
  availability: "not_released" | "below_threshold" | "available";
  ```

  Use distinct UI messages for draft, open, frozen, closed below threshold, and available results.

- Return comments in batches without student identity, response ID, timestamp, or submission-order metadata. These fields de-identify the envelope, not necessarily the text. Do not call comments anonymous. For scripted thesis testing, use prepared non-identifying comments and explain that comments are confidential with identity fields removed. Any future real-cohort comment policy requires a separate decision about warnings, accepted residual risk, or moderation.
- Include the same de-identified comment batches in detailed screens, CSV, generated PDF, and print output, with a confidentiality notice. Keep CSV formula-injection protections.

## Audit, retention, and operations

- Account-security audit entries contain event type, actor, target, timestamp, and schema-constrained safe details. Record invitation send/resend, email change, password reset, archive/restore, Google link/unlink, and submission reset.
- Never record passwords, tokens, individual scores, or comments. Generic mutation triggers may record entity and action only; never store row snapshots or old/new evaluation values.
- The privacy notice and testing guide state that responses are scripted and non-official, cannot inform employment decisions, and use external consent/software-evaluation forms. Identifiable data is removed from live pilot tables within 30 days after the defense. Do not promise a provider-managed backup-expiry date.
- Provide a purge script with a dry-run mode that reports row counts by table for review. Preserve questionnaire configuration and one designated administrator; remove test people, assignments, periods, responses, and test audit data.
- Backup ownership, pre-test backup, restoration drills, and retention-window verification are explicitly dropped from this Free-plan release. They require a separate paid-plan operational decision.
- Validate the configured SMTP sender, templates, redirect links, delivery, and spam placement before importing users.
- Use staging data that is synthetic by default: invented names/emails, scripted non-identifying comments, diacritics, and varied comment lengths. Never clone production data. Keep service-role keys, OAuth redirect URLs, and other environment credentials separate from production. The one user-approved personal Gmail OAuth/SMTP test account is an exception and must be included in the pilot purge scope.
- Use local Supabase for migrations, RLS/RPC adversarial tests, period transitions, and purge dry runs. Also perform a hosted preflight with disposable synthetic accounts for Google OAuth/linking, disabled signups, SMTP delivery, Auth session behavior, and project-level password settings.

## Interfaces and data changes

- `GET /auth/me`: returns live password-change status and verified linked-provider details.
- `PATCH /auth/password`: performs server-controlled Auth password update and clears the protected database flag.
- Add an authenticated identity-state synchronization endpoint that derives linked identities from Supabase server-side.
- `GET /admin/accounts`: returns derived access state, invitation/sign-in metadata, password-change state, and linked-provider indicators.
- `GET /admin/activity`: returns readable actor, target, event, safe structured details, and timestamp.
- Replace `DELETE /evaluations/:id` with `POST /evaluations/:id/reset` accepting `{ reason_category }` from the fixed category set.
- Remove administrator access to `GET /evaluations/:id` individual response content.
- Add period-state transitions and report fields described above.
- Add ordered migrations for the password gate, period lifecycle, safe reporting/monitoring functions, tightened RLS, audit fields, reset categories, and hard-delete restrictions.

## Tests and rollout

- Verify a flagged account's still-valid JWT cannot read role-gated REST data or invoke role-gated RPC functions directly; verify only `/auth/me` and `/auth/password` work through the application.
- Test password-reset ordering and failure: if Auth password update succeeds but clearing the database flag fails, the account remains blocked. Test two simultaneous sessions after an admin reset and record that JWT validity persists until expiry while database authorization is already denied.
- Verify invitations/resends, double-entry email correction, archived-account denial, and truthful access-state labels.
- Verify Google link/login/unlink, unknown-user rejection, mismatched-email display, and that client-forged identity-state values are ignored.
- Using admin JWTs, test direct REST attempts to read forms, scores, and comments. Test security-definer functions with forged/mismatched parameters and confirm they use the caller's identity.
- Verify every allowed and rejected period transition; only `open` accepts submissions, `frozen` stops submissions without releasing reports, and only `closed` can release results.
- Verify closed periods with one or two responses remain suppressed and three responses unlock identical safe results for faculty and administrators. Verify exact admin completion status and broad faculty progress while open/frozen.
- Verify comments and exports omit identities, IDs, timestamps, and ordering metadata; test varied lengths, diacritics, identifying scripted phrases, and CSV formula injection.
- Verify reset accepts only a fixed reason category, rejects free text, returns the assignment to pending, and emits a safe audit record.
- Verify permanent deletion removes all targeted account records while preserving self-delete and last-active-administrator protections; inspect purge dry-run counts before destructive execution.
- Run the full suite (`bun run check`, `bun run test`, `bun run build`) and the existing database/API/concurrency verification against staging before production.

### Deployment sequence

1. Confirm Vercel is serving the latest `main` commit and test production temporary-password sign-in through dashboard arrival for each role.
2. In a controlled production smoke check, verify admin direct REST reads cannot expose identified forms/scores and a flagged user's still-valid token cannot access role-gated data.
3. Verify closed periods with one or two responses remain suppressed and three responses expose only the intended aggregate; exercise the reporting/export kill switch and restore its enabled state.
4. Confirm production disabled-signup/manual-linking settings and Google OAuth / Resend SMTP behavior, using only disposable or approved test accounts.
5. Document a fix-forward procedure for migration/application incidents without restoring insecure response policies.
6. Run the pilot with at least three student accounts per demonstrated faculty member. Keep responses scripted, close the period only when results should be released, then administer the external software-evaluation survey.
7. After the agreed retention window, inspect the purge dry run, approve its counts, and run the live-data purge. The Free-plan release makes no separate managed-backup retention commitment.

## Incident response

- On suspected exposure, transition the affected period from `open` to `frozen`; do not close it, since `closed` may release thresholded results.
- Add a database-backed reporting/export kill switch and make report/export endpoints check it. This switch is part of the release; it does not currently exist.
- Use the safe audit log to scope exposed operations, notify the adviser, patch, and rerun adversarial tests in staging before resuming. Reopen a frozen period only after resolution; move it to `closed` only when results are intended for release.

## Assumptions and deferred work

- Google OAuth and custom SMTP are already configured in Supabase; manual linking still needs to be enabled.
- Users may use personal or mixed-provider email addresses.
- MFA is deferred until after the defense. Supabase handles login throttling and provider-level authentication audit data.
- Leaked-password protection is plan-dependent; confirm plan eligibility before relying on it.
- Institutional SSO is future work. No official faculty-evaluation data is collected during thesis testing.
- The existing visual system remains in place; new states follow its accessible text-plus-color treatment.
- The Impeccable design sidecar may be regenerated separately; it is outside this plan.
