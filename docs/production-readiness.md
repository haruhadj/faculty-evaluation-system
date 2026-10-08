# Production readiness — 2026-10-07

> 2026-10-09 security update: migration `0023_limit_assignment_visibility` is
> applied to staging and the main database. Staging verification used real
> administrator, faculty, and student Supabase sessions. The main database was
> checked with transaction-local authenticated role claims because production
> test-account credentials are not configured here. Its policy denies faculty
> assignment reads while preserving student and administrator access. The
> 2026-10-07 release evidence below remains a historical snapshot.

## Release scope and status

This release is a **production-hosted academic demonstration**, as confirmed by the project owner. It covers administrator account/questionnaire/period/assignment management, student evaluations, faculty results, monitoring, and exports. Existing academic-project and privacy notices remain applicable; results are not official institutional evaluations.

The source has been hardened and verified locally and against the restored `test-faculty` Supabase staging project. This audit has not published application changes or changed the production database. Production readiness applies to the tested release candidate and the workflows below, not a claim that every possible failure or deployment configuration has been tested.

## Findings resolved

| Area                           | Correction                                                                                                                                                                                                              |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Password/session authorization | Password changes atomically reserve a new session version; simultaneous changes conflict safely. Stale sessions fail API and database authorization. Auth update failures leave the account restricted and recoverable. |
| Transaction identity           | Person updates, submissions, and resets set complete authenticated JWT claims, including the current session version, before executing protected SQL.                                                                   |
| Authorization failures         | Removed permissive legacy-schema/development fallbacks. Protected responses use `Cache-Control: private, no-store`.                                                                                                     |
| Shared-browser privacy         | Account changes and sign-out clear private React Query data. Profile failures have a retry/sign-out state, and late identity-sync results cannot replace the new user's profile.                                        |
| Historical reporting           | Categories, labels, and weights come from the period's immutable questionnaire snapshot. Live template edits no longer change historical calculations.                                                                  |
| Faculty results                | Released criterion/category scores and de-identified comments now appear in the dashboard. Administrator detailed reports and print include feedback. Open/frozen periods do not release scores or comments.            |
| Large datasets                 | Monitoring, aggregation, exports, and bulk student assignment paginate with stable ordering and fail on incomplete reads, avoiding silent Supabase row-limit truncation.                                                |
| Submission integrity           | Requests carry their original period ID. The API locks and checks the active period so an old form cannot silently submit into a new term. Duplicate responses remain rejected.                                         |
| Submission usability           | Collapsed questions are removed from keyboard navigation. Browser tests cover review, failed submission, retained answers, and retry.                                                                                   |
| UI readability                 | The light-theme secondary text token was darkened to `#58698f`: computed contrast is 5.48:1 on white and 4.54:1 on the light information background.                                                                    |
| Dependency advisories          | Updated Next.js, Drizzle, source-map-js, and Sharp. The final production dependency audit reported no known vulnerabilities.                                                                                            |
| Release automation             | Added CI type/lint/test/audit/build/browser checks and synthetic-only verification guards; documented the actual runtime environment requirements.                                                                      |

Dependency advisory references: [Next.js](https://github.com/advisories/GHSA-vcvr-r3jv-pc5j), [Drizzle](https://github.com/advisories/GHSA-gpj5-g38j-94v9), [source-map-js](https://github.com/advisories/GHSA-68fv-2mgg-jv7q), and [Sharp](https://github.com/advisories/GHSA-wq5f-xc86-pv6w).

## Verification evidence

| Check                                  | Result                                                                                                                                                                                 |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                           | Passed                                                                                                                                                                                 |
| `pnpm test`                            | 75 tests passed across 16 files, including 15 ephemeral PostgreSQL migration/RLS cases                                                                                                 |
| `pnpm test:e2e`                        | 16 Chromium desktop/mobile tests passed                                                                                                                                                |
| `pnpm lint`                            | No errors; 47 existing warnings, primarily explicit `any` types and image guidance                                                                                                     |
| Production build                       | Passed with Next.js 16.3.8                                                                                                                                                             |
| `pnpm audit --prod --audit-level=high` | No known vulnerabilities after dependency updates                                                                                                                                      |
| Hosted migrations                      | Staging was brought from `0020` through `0022`; production was not migrated                                                                                                            |
| `verify:db`                            | Hosted lifecycle, questionnaire immutability, archive authorization, frozen-period rejection, complete/duplicate submission and confidentiality checks passed; transaction rolled back |
| `verify:concurrency`                   | Two concurrent transactions serialized on the assignment lock; both rolled back                                                                                                        |
| `verify:password-reset-sessions`       | Forced-password gate, administrator reset, fresh login, self-service reset, and stale API/REST denial passed; original fixture password restored                                       |
| `verify:reports`                       | Open-period suppression, one/two-response suppression, three-response release, and reporting switch passed; transaction rolled back                                                    |
| `verify:api`                           | Administrator, student, and faculty role/API/direct-RLS checks passed through the production-built Next.js server against hosted staging                                               |
| `verify:submission`                    | Passed through a production-built Next.js server against staging: stale-period rejection, complete submission, duplicate rejection, student receipt, and audited administrator reset   |
| Visual review                          | Faculty desktop/mobile light/dark results and student evaluation screenshots reviewed; changed UI detector reported no findings                                                        |

The browser suite uses mocked synthetic authentication to reproduce account-switch and network-failure cases deterministically. Hosted scripts separately use real Supabase Auth, Postgres, REST, and RLS. These checks complement each other. Screenshot review and contrast checks are not a full accessibility certification.

## Preserved confidentiality boundaries

- Faculty may see aggregate live completion counts during an open/frozen period. Individual response data, scores, and comments are not exposed through that progress path.
- Scores/comments require a closed period, at least three responses, and enabled reporting. Thresholds reduce disclosure risk; they do not guarantee anonymity.
- Comments omit names and submission times. The text can still identify its author; both student guidance and report copy communicate this limitation.
- Administrator and faculty callers cannot read identified forms/scores through direct RLS access. Server-side service-role report handlers are privileged and enforce filtering before responding.
- Password/session-version checks revoke application/database authorization. They do not erase an already downloaded report or local screenshot.
- Infrastructure operators with database/service credentials remain trusted. Keep those values server-only.

## Deploying this release

1. Use Node.js 24 and the pinned pnpm version. Install with `pnpm install --frozen-lockfile`; run the CI checks.
2. Set the target's public Supabase URL/key **before building**. Next.js embeds these public values in the build; changing only the runtime environment cannot retarget an existing build. Supply server-only service-role and database credentials to the runtime.
3. Check the target migration journal and apply any missing checked-in migrations through `0023` using that target's `DATABASE_URL`. Do not run seeds, fixture commands, `db:push`, or purge scripts against the live project.
4. Publish the matching application build. Verify the login, first administrator session, and expected workspace on the actual hostname. Keep Google callback/redirect and recovery URLs aligned with that hostname.
5. Confirm the target's existing Google and SMTP configuration with its intended operator accounts. These external provider flows were not reverified in this audit; historical manual evidence is recorded separately in the hardening plan.
6. Keep synthetic verification scripts confined to staging. The API script toggles reporting and the password/submission scripts change fixture state; they are not read-only production smoke tests.

For a reporting incident, an administrator can disable reporting/exports and freeze the affected period. Closing a period releases eligible results and must not be used to pause collection. Restore reporting only after resolving the incident. A code rollback must use an application version compatible with the applied database migrations; do not undo confidentiality migrations to accommodate an old build.

## Remaining limits

- This release has not been deployed by this audit, so its production hostname, provider configuration, and post-deployment role behavior are not claimed verified here.
- Large-result pagination is tested, but no school-scale load/capacity benchmark or uptime guarantee is claimed.
- The 47 lint warnings remain nonblocking maintenance debt. Existing font coverage limits PDF export for some writing systems; CSV preserves unsupported text.
- No official institutional adoption, legal approval, or new retention promise is implied by the academic demonstration launch.
