# Production fix-forward and recovery

Use this runbook only with a named incident owner and an approved maintenance
window. Preserve the affected records and audit trail; do not restore the old
administrator response policies or weaken RLS to recover service.

## Immediate containment

1. If evaluation-response confidentiality or report correctness is in doubt,
   disable **Reporting emergency control** in Administration and move any
   affected `open` period to `frozen`. Do not close a period as a substitute
   for freezing it: closed periods can release thresholded aggregates.
2. Record the time, affected deployment, period IDs, operator, and observed
   symptom in the incident record. Keep secrets, response text, scores, and
   access tokens out of that record.
3. Verify the deployed API health endpoint and use administrator activity only
   to scope actions; it is not a substitute for direct RLS/RPC verification.

## Fix forward

1. Reproduce against synthetic staging accounts first. Run the relevant
   `pnpm verify:*` checks and the targeted role/RLS checks.
2. Prepare an additive, ordered Drizzle migration. Review its SQL for
   schema-qualified security-definer references, a fixed `search_path`,
   explicit grants, and RLS policies that cannot reveal identified forms or
   scores.
3. Deploy the application and its required migrations together during the
   maintenance window. Apply migrations in order; do not reset, reseed, or
   restore a shared production database.
4. Run the production smoke checks with disposable role accounts: health,
   stale-token denial, direct REST/RPC denial, reporting kill-switch,
   threshold behavior, and the affected UI workflow.
5. Re-enable reporting only after those checks pass and the incident owner
   records the deployment identifier and results. Reopen a frozen period only
   when submissions may safely resume.

## Failed migration or deployment

- Stop at the first failed migration. Capture the migration name and the
  database error without copying sensitive values into tickets.
- Prefer a reviewed follow-up migration or application patch that moves the
  schema forward. Do not edit an already-applied migration.
- If the application is incompatible but data access remains safe, roll back
  only the application deployment to the last compatible version, keep reports
  disabled, then prepare the fix-forward migration.
- Escalate any suspected exposure or irreversible data loss to the adviser and
  project owner before further production changes. Managed-backup restoration
  is outside this Free-plan release and must not be promised by this runbook.

## Exit criteria

The incident is closed only after affected role workflows work, all required
security checks pass in production, reporting is deliberately in its intended
state, and the incident record contains the fix-forward migration/deployment
and verification evidence.
