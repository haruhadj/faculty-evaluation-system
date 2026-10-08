# Frontend audit — 2026-10-08

## Status

The audit has now exercised all three supplied accounts on the deployed app and a local production build. Full Access resolved the earlier network and Chromium restrictions. The local changes below are **not yet committed or deployed**.

Live checks were read-only: application writes were intercepted, and invitations, password resets, evaluations, account changes, and period transitions were not performed against real records. Authentication was exercised normally. Credentials and private browser artifacts are excluded from source control.

## Corrections

| Priority | Finding                                                                             | Change                                                                                                                                      |
| -------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| P1       | Directory query changes unmounted the search field with the page skeleton           | Keep filters mounted through loading and errors, retain previous results, debounce search, cancel stale requests, and make stale rows inert |
| P1       | Mobile drawer lacked modal focus containment and Escape behavior                    | Use the existing Radix Sheet, restore focus to its trigger, retain scrollable navigation, and close on navigation                           |
| P1       | Account settings used a custom dialog without a focus trap                          | Use the shared Radix Dialog; contain/restore focus and prevent dismissal or competing actions while saving/linking                          |
| P1       | A report could substitute another period's result when the selected period had none | Match the selected period exactly; show unavailable results with a return action                                                            |
| P1       | Reporting-control confirmation closed before failed mutations could be shown        | Keep confirmation open through pending/error states and allow retry                                                                         |
| P2       | Student failures appeared as animated loading screens without recovery              | Add explicit error/retry states for assignments, history, and the evaluation form; provide a return action for unavailable assignments      |
| P2       | Administrator and faculty data errors lacked recovery controls                      | Add a shared retry panel to dashboards, questionnaire, directories, and reports                                                             |
| P2       | Faculty tab state could disagree with navigation and browser history                | Use URL-backed links with the current-page state                                                                                            |
| P2       | Client navigation between faculty IDs could retain evaluation/report state          | Key those workflow components by faculty ID                                                                                                 |
| P2       | Small phone form controls could zoom the viewport or be difficult to tap            | Use 16px mobile input text and a 44px minimum for coarse-pointer buttons/comboboxes; adjust student filter grid for tablet widths           |
| P2       | Content started invisible despite the documented loading-transition convention      | Render route/list entrances already visible, retaining limited positional motion                                                            |
| P2       | CSV reading failures had no handled state                                           | Add reading/error states and prevent overlapping file selection/import                                                                      |
| P2       | Report metadata described the active period even for other filters                  | Label the selected period or all released periods; disable exports while loading, failed, or empty                                          |
| P2       | Questionnaire weight summary included inactive questions                            | Sum active question weights                                                                                                                 |
| P2       | Production error fallback exposed implementation stacks                             | Use task-oriented recovery copy; keep stacks development-only                                                                               |

Navigation now uses real Next.js links, includes accessible names when collapsed, and offers a skip-to-content link. The active-period header distinguishes a failed request from no active period. Faculty background polling pauses when the page is hidden.

Additional browser findings corrected:

- Directory searches failed with a PostgREST parse error when combining profile names with student/faculty fields. Both queries now use a separate empty profile embed for the name match, with quoted filter values. Hosted checks passed for names, numbers, courses/departments, no matches, and punctuation. This follows [PostgREST's documented cross-resource OR filtering](https://docs.postgrest.org/en/stable/references/api/resource_embedding.html#or-filtering-across-embedded-resources).
- Horizontal tables are keyboard-focusable and named; directories include a mobile scrolling hint.
- Dashboard completion indicators now expose valid progress semantics. The navigation progress bar no longer uses an invalid ARIA role.
- Dark primary panels and destructive/hover buttons use contrasting foreground/background pairs.

## Evidence

- Standard production build (`pnpm build`, Turbopack): passed after clearing generated output from the restricted session.
- TypeScript: passed. Unit/database suite: **75 passed**.
- ESLint: **0 errors, 47 existing warnings**.
- Browser suite: **36 cases passed across the full run and a targeted rerun** (34 passed initially; two new chart tests passed after correcting their period-select locator). Includes 20 new desktop/mobile interaction cases.
- All three accounts signed in successfully on the deployed app and local production build.
- Final local production route matrix: **20 views**, no uncaught page errors, no page-wide overflow, and **zero axe WCAG A/AA findings** in the scanned light-theme states.
- Touch/mobile drawer, dark workspace, account settings, and administrator form/dialog scans: zero axe findings in completed checks.
- Hosted directory queries: name, record number, course/department, no-match and punctuation searches passed for both students and faculty.
- The student identity-state POST was deliberately blocked by the read-only audit guard (409); it is not counted as an application failure.
- Final screenshot review found a clipped empty-history message inside a wide table. Empty tables now show a wrapping empty panel; this small follow-up is included in the final source checks.

Private screenshots and machine-readable results are local ignored artifacts under `.playwright/`; they are not public deliverables.

## Coverage and limits

Live desktop (1440 × 1000) and mobile (390 × 844) route matrix:

| Role          | Routes                                                                   |
| ------------- | ------------------------------------------------------------------------ |
| Student       | Dashboard, history                                                       |
| Faculty       | Overview, history                                                        |
| Administrator | Dashboard, faculty, students, questionnaire, evaluation monitor, reports |

Mobile touch checks cover the navigation drawer, themes, account settings, directory search, form validation/cancellation, account-action menus, invalid CSV preview, questionnaire and assignment/period dialogs, removal confirmation cancellation, and disabled exports for unreleased reports.

Synthetic browser tests cover failed requests/retries, report-period isolation, keyboard focus, student evaluation review/submission with preserved answers after failure, confidential cache clearing, reporting-control failure/retry, and released-report chart/period/print controls. These checks do not send real invitations, reset real passwords, or submit real evaluations.

Browser coverage uses Chromium and mobile emulation. Actual Safari/iOS, Firefox, assistive-technology testing, sustained production-load profiling, and destructive live workflows are not established by this audit. Automated accessibility scans are not a full WCAG certification. The academic-demonstration notices remain appropriate to the agreed scope.
