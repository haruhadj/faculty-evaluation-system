# Faculty Evaluation System — implementation plan

## Roster activation rollout

Apply migration 0024 and configure the server-only `ROSTER_ACTIVATION_SECRET` before deploying the roster UI. Resolve any case-insensitive student/faculty ID collisions reported by the unique index before retrying the migration. The migration preserves existing account UUIDs and credentials.

Admins add approved students individually or by CSV with full name, student ID, course and year. Faculty creation requires a name and generates a faculty ID when needed. In the student directory select course and year to issue class setup codes. Give each code privately to its owner. The recipient opens `/activate`, confirms the record, sets a password and signs in with their ID. Google linking is available after sign-in. For recovery, verify the person and issue an individual recovery code.

Keep public signup disabled and enable manual identity linking in Supabase. Before production, verify provisioning, password sign-in, Google linking and session revocation against test-faculty. If rollout is paused, stop issuing codes and preserve roster data and activation checks until all pending accounts are reconciled.



Overall status: **Implementation delivered; acceptance verification in progress. Not DONE.**

The existing test accounts use non-deliverable `.local` addresses. A real recipient and user-completed password setup are required to verify the invitation/recovery flow. An email-address request is pending. Do not mistake implemented controls or passing automated checks for this final acceptance evidence.

Source of truth: [init-prompt.xml](init-prompt.xml). This is a progress ledger, not a declaration that the application is complete.

## Decisions and constraints

- Keep Next.js App Router, Hono, Supabase Auth/Postgres, Tailwind, shared Zod schemas, and Drizzle migrations.
- Email/password only. Preserve the configured-account password-reset guard and existing Supabase testing accounts and data.
- Archive removed faculty/students: disable access and new assignments but retain evaluation history. Support restoration.
- Preserve the institutional visual style; use accessible forms, dialogs, and tables.
- Use additive migrations. Never reset or reseed the shared database for verification.
- Question weights are whole-number relative weights from 1 to 3, not percentages required to sum to 100.
- Snapshot questions and weights when a period opens. Subsequent edits affect future periods only.
- Optional period due dates determine overdue/late status; submissions remain allowed until the period closes.
- Export CSV and PDF through authenticated streaming endpoints; persistent Storage copies are optional.

## Requirement ledger

Statuses: Pending, Implemented (code exists, verification incomplete), Verified (record evidence), Blocked (record exact dependency).

| Requirement                                     | Status      | Evidence / remaining work                                                                                                                                                                                                                                 |
| ----------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js App Router + Hono + Supabase foundation | Verified    | Production build and deployed API reads for all three roles passed September 12                                                                                                                                                                           |
| Role login, profile settings, password recovery | Implemented | Verify all three roles and invite acceptance                                                                                                                                                                                                              |
| Faculty creation and editing UI                 | Implemented | PersonEditor connected to POST/PATCH with shared validation; browser acceptance pending                                                                                                                                                                   |
| Student creation and editing UI                 | Implemented | PersonEditor connected; provisioning uses students table; browser acceptance pending                                                                                                                                                                      |
| Archive/restore faculty and students            | Implemented | RPC, restrictive RLS, middleware and dialogs; rollback integration verifies archive/restore and access restrictions                                                                                                                                       |
| Student CSV import                              | Implemented | Template, validation preview, within-file duplicates, row outcomes and retries; live invitation acceptance blocked on real mailbox                                                                                                                        |
| Administrator account management                | Implemented | Dashboard account administration, creation, archive/restore, invitation retry; last-admin DB guard verified                                                                                                                                               |
| Questionnaire category/question management      | Implemented | Add/edit dialogs, category ordering, active status, shared validation; browser acceptance pending                                                                                                                                                         |
| Period questionnaire snapshots                  | Verified    | Migration 0003 applied; nine active-period snapshots; rollback test confirms edits preserve saved weights                                                                                                                                                 |
| Period management                               | Implemented | Create/edit/open/close and due dates; browser rejects invalid form; DB closure test passed                                                                                                                                                                |
| Assignment management                           | Implemented | Add, edit course, remove; primary key prevents duplicates; DB trigger protects submitted assignments and rejects archived people                                                                                                                          |
| Evaluation monitor                              | Implemented | Period/status/search filters and Pending/Overdue/Submitted/Submitted late; live API and browser verified for existing assignment                                                                                                                          |
| Student pending dashboard                       | Implemented | History counts now scoped to active period; archived faculty excluded from pending list                                                                                                                                                                   |
| Evaluation form/review/history                  | Implemented | Verify immutable submissions, all criteria and role boundaries                                                                                                                                                                                            |
| Drizzle submission transaction                  | Implemented | Transaction sets authenticated DB role and subject, invokes validated submission function; valid/invalid/rollback paths tested at DB level                                                                                                                |
| Duplicate/rating constraints and atomicity      | Verified    | Invalid/missing/duplicate ratings leave no forms; repeated submission rejected; two-client test confirms serialization on assignment lock with both transactions rolled back                                                                              |
| Weighted scores and Likert bands                | Implemented | Hand-calculated fixtures and consistent summary/export calculations                                                                                                                                                                                       |
| Faculty own-results page                        | Implemented | Verify ownership and per-question/category breakdown                                                                                                                                                                                                      |
| Admin reports and filters                       | Implemented | Complete filter parity and empty states                                                                                                                                                                                                                   |
| CSV and PDF export                              | Verified    | Both deployed responses passed; CSV formula escaping tested. Embedded fonts render extended Latin, Greek, Cyrillic and Chinese text; sample visually inspected and extracted without substitutions. Unsupported glyphs return an actionable CSV fallback. |
| Dashboard recent activity                       | Implemented | DB triggers record entity/action/time only; admin-only API and live dashboard feed                                                                                                                                                                        |
| Shared schemas and typed API                    | Implemented | Extend to new routes and replace unchecked workflow casts                                                                                                                                                                                                 |
| RLS, server authorization, archive restrictions | Implemented | Role API checks and rollback tests for archived reads, individual-response privacy and immutable submissions pass; broader adversarial audit remains open                                                                                                 |
| Responsive/accessibility checks                 | Implemented | Desktop login, forms, monitor and validation checked; 390×844 student dialog, navigation and questionnaire controls inspected, squeezed question layout fixed                                                                                             |
| End-to-end acceptance and deployment            | Implemented | Production deployment of 5ea9463 confirmed on September 12; public page and anonymous API gate checked. Authenticated acceptance and mailbox/password setup remain open.                                                                                  |

## Implementation sequence

1. Establish baseline: inspect current source and deployed schema, map XML requirements to routes/UI/migrations, record discrepancies.
2. Restore faculty/student Add and Edit forms. Fix student provisioning, validate duplicates before invitations, refresh queries after writes. Add explicit invitation acceptance/password setup and actionable delivery/retry outcomes. Auth and database provisioning cannot share a transaction: compensate only newly created accounts.
3. Implement archive/restore and admin account management. Block archived accounts through middleware and RLS; retain historical results. Prevent disabling the final administrator. Do not silently convert faculty/student roles.
4. Implement CSV import with template and preview, shared validation, duplicate detection, confirmation, per-row results and retry of failed rows only.
5. Implement categories/questions and immutable period snapshots. Add period and assignment administration. An admin adds assignments, not completed student submissions. Protect submitted assignments from removal.
6. Finish monitor filters and Pending/Overdue/Submitted/Submitted late states. A period without a due date has no late classification. Do not store partial submissions.
7. Verify student dashboard, grouped ratings, comments, review, confirmation, history. Enforce exact required questions, valid ratings, eligible assignment, open period, active account. Use a Drizzle transaction with authenticated DB identity and RLS; retain uniqueness plus a friendly pre-check.
8. Unify scoring and interpretation, complete faculty summaries, report filters/charts and CSV/PDF parity. Add real recent activity. Invalidate relevant lists/dashboard/report queries after mutations.
9. Run acceptance checks, apply reviewed additive migrations before dependent deployment, push through existing GitHub/Vercel workflow, verify deployed behavior and update this ledger.

## API and data changes

- Extend faculty/student endpoints for archive/restore; replace destructive UI removal.
- Add import, category updates, period writes, assignment writes, administrator management and activity endpoints.
- Validate report/export period, department and format parameters.
- Add archive state, due dates, questionnaire snapshots and activity records through Drizzle migrations.
- Validate body, path and query inputs; enforce authenticated role/ownership on write routes and direct database access.
- Keep credentials server-only; never put tokens, passwords or evaluation answers in activity metadata.

## Verification gates

- People: creation/editing, duplicate numbers/email, provisioning failure compensation, invitations, archive/restore, last-admin protection, CSV preview/retry.
- Questionnaire/period: ordering, positive weights, snapshots stable after edits, one active period, due dates, closure, duplicate and submitted assignment protections.
- Submission: missing/duplicate/invalid criteria, unassigned faculty, closed periods, archived accounts, concurrent duplicates and transaction rollback.
- Scoring: unequal weights, multiple forms, empty sets, interpretation boundaries; filtered exports must match displayed results.
- Security: anonymous/wrong-role/cross-user requests through API and direct Supabase; no privileged credentials in client bundles.
- UI: desktop/mobile and keyboard workflows, loading/error states, double-submit prevention and recovery after failure.
- Tests must use isolated fixtures. Do not send real test invitations without an explicit action. Preserve the existing testing dataset.
- Run type check, meaningful tests and production build. Record deployment status separately from feature acceptance.

## Work log

- Implementation started: graph metadata is older than current admin source; direct source inspection used for affected files. Confirmed student provisioning currently targets the nonexistent `student` table. No data changed.
- First implementation increment: restored faculty/student Add/Edit dialogs, shared validation, pending/error states and query refresh. Fixed student provisioning table, duplicate number/email prechecks, and account-lookup failure handling. No live invitations or database writes performed during verification.
- Validation for this increment: `bun run check`, `bun run test` (5 tests), `bun run build`, and `git diff --check` passed. New mocked API tests cover the students-table regression, duplicate-number rejection before invitation, and wrong-role rejection. These do not establish live invitation delivery or full browser acceptance. Changes remain local and are not deployed.

Full completion requires every requirement to be Verified or an explicitly approved deviation to be recorded here.

### Administration completion increment

- Applied additive migrations 0003 and 0004 to Supabase. Existing test accounts, assignment and submitted-data state were preserved. No seed/reset was run.
- Added archive/restore, last-admin protection, period snapshots/deadlines, assignment protections, activity records and submission immutability at database level.
- Added account administration, invitation retry, CSV import, period/assignment controls, filtered monitoring, and filtered CSV/PDF reports.
- Submission and person edits now use Drizzle transactions under the authenticated database role/subject. Question edits apply to templates for future periods; old API-only used-question guard was superseded by snapshots.
- Corrected active-period student counts, archived-account counts and faculty snapshot-based breakdowns; removed the fake sidebar badge/countdown.
- `scripts/verify-administration.ts` runs live DB checks inside a transaction and rolls every write back. It verifies archive RLS, last-admin protection, frozen weights, invalid rating rollback, closed-period rejection, valid submission, duplicate rejection, faculty privacy, summary score and immutable forms.
- `scripts/verify-live-api.ts` signs in the three existing test accounts and checks 13 authenticated read endpoints including both exports; wrong-role access is rejected. It does not create records or send invitations.
- Automated suite: 14 tests pass. Type check and production build passed before final cleanup; final check/deployment results are recorded separately below.
- Remaining acceptance gaps: real invitation/recovery delivery and user password setup, two-client concurrency scenario, comprehensive mobile interactions, and broader adversarial/RLS coverage. PDF currently uses a Latin-1 font and substitutes unsupported characters; a Unicode font is required before claiming arbitrary-name export fidelity.

### Final verification pass

- Two-client serialization check passed (`scripts/verify-concurrency.ts`): the competing submission waits on the same assignment lock. Both transactions were rolled back; this complements the sequential duplicate-rejection test rather than claiming two committed requests were tested.
- All three live-role API checks passed. Student Add and period forms rejected invalid input before sending requests. Mobile checks covered the student dialog, navigation and questionnaire controls; question rows were fixed to avoid squeezed text and horizontal overflow.
- Faculty/student updates now run atomically so failed number changes cannot leave partial profile edits. Active directory counts exclude archived profiles.
- Production already has DATABASE_URL and the required Supabase variables. No secret values were printed or changed.
- Current completion blockers/limitations: invitation and recovery delivery/password setup require a real mailbox and user participation; PDF non-Latin-1 names are substituted; broader end-to-end scenarios such as import delivery/partial Auth failures have mocked rather than live coverage. The plan remains explicitly not DONE.

### Resumed verification — September 12, 2026

- Recovered the interrupted session from `last-session-cut.txt` and commit `5ea9463` (`codex-last-uncomplete-work`). GitHub deployment 6396278087 reports successful Production deployment of that exact commit at 2026-09-11 15:27:42 UTC. No redeployment was needed.
- Re-ran the suite under Node: all 14 tests passed, `bun run check` passed, and `bun run build` completed successfully, including Next.js type checks and route generation. Running Vitest with Bun's runtime initially failed importing Zod; standard Node execution passed.
- Verified the repository's configured public homepage, https://faculty-evaluation-system-zeta.vercel.app/: HTTP 200 with the OLAC application title. Anonymous `/api/admin/accounts` returns HTTP 401 with `Sign in to continue`. The deployment-specific URL requires Vercel SSO; the shorter non-zeta hostname is unrelated and is not acceptance evidence.
- This checkout contains no local Supabase/DB environment configuration. The live API, rollback DB, and concurrency scripts were therefore not re-run; their earlier results remain historical evidence. No invitations or database mutations were performed.
- Corrected README instructions from Vite to Next.js, the test command to `bun run test`, and migration guidance to include later migrations.
- Still open: real-mailbox invitation/recovery and password setup, Unicode PDF fidelity, and broader authenticated browser/security acceptance. Overall status remains not DONE. The older Questionnaire increment below is historical; its pending statements are superseded by the Administration completion increment above.

### Vercel-connected completion pass — September 12, 2026

- Linked the existing Vercel project and pulled production configuration into ignored `.env.local`. Vercel redacts `DATABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as sensitive placeholders; no attempt was made to bypass that restriction. Local rollback DB/concurrency verification still requires actual credentials.
- Added `VERIFY_API_URL` to `scripts/verify-live-api.ts` to verify the deployed API without retrieving privileged secrets. All 13 authenticated reads passed for administrator, student and faculty, including CSV/PDF. Expanded checks passed for anonymous access, seven admin-only routes for each non-admin role, cross-faculty summaries, direct admin-activity privacy, faculty individual-response privacy, and student ownership of direct submission reads. Empty test data limits the strength of direct-row privacy evidence; prior rollback fixtures complement it.
- One intermediate administrator request reported an unavailable profile; a direct database read confirmed the active administrator and a subsequent full deployed pass succeeded. Cause was not established. Browser verification was performed separately from scripted sign-ins.
- Browser verified administrator login/dashboard, student directory, and required-field validation on Add student; no student was created by these checks.
- Replaced PDF character substitution with embedded DejaVu and Droid fallback fonts, included their licenses and serverless tracing rules, and added multilingual, pagination and unsupported-glyph tests. Visual rendering caught invisible subsetted CJK outlines; retaining the full fallback font corrected it. Extracted and rendered sample preserves `José Łukasz Nguyễn 王明` and Greek/Cyrillic department text. This is tested script coverage, not a claim of universal Unicode support. Unsupported glyphs produce HTTP 422 with CSV guidance.
- All 17 tests, type check, whitespace check and production build passed. Pinned the Vercel install command to Bun 1.4.2 with `--frozen-lockfile`: the previous default Bun 1.3.14 ignored lockfile v3 and re-resolved versions. Final Vercel build used locked Next.js 16.3.4 and reported READY: `dpl_2Aug1ao9JzzTUhp32v9n81ADTs6D`, https://faculty-evaluation-system-zeta.vercel.app/.
- User supplied a real mailbox for acceptance. Invitation returned 409 because its Auth account exists; configured-account recovery check repeatedly returned 404, so no email was sent and no existing account was modified. Awaiting choice to configure that existing account as a student test account or use a different address, then user-completed password setup. Fresh-account invitation delivery remains unverified.
- Implementation and deployment have advanced; the plan remains not DONE while email acceptance and the previously recorded broader acceptance gaps remain unresolved.

### Questionnaire increment (historical)

- Added category creation/editing and question creation/editing dialogs. Category order and question active state are editable. Corrected percentage labels to relative weights.
- Added category PATCH endpoint and path/body validation for questionnaire updates; empty question updates are rejected.
- Interim API protection rejects edits to questions/categories with submitted scores. This is not a transactional snapshot guarantee: concurrent submissions and direct database writes still require the planned snapshot migration. Do not mark historical stability Verified yet.
- Next work: period snapshots and transaction-level guards, then period/assignment administration; archive/import/account management remain pending in the ledger.
- Validation: type check, all 12 API tests, production build, and whitespace check passed. Tests cover wrong-role access, invalid/empty edits, used-question rejection and category updates. No live Supabase writes or invitations were made. Browser acceptance and deployment are pending.
