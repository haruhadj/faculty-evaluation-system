-- Keep audit entries structurally safe. Generic triggers record only a known
-- table name and INSERT/UPDATE/DELETE; focused security events use this same
-- constrained action column without ever storing response content.
alter table public.admin_activity
  add constraint admin_activity_known_entity check (entity in (
    'profiles', 'students', 'faculty', 'criteria_categories', 'criteria',
    'evaluation_periods', 'faculty_assignments', 'evaluation_forms',
    'evaluation_assignment_rules', 'auth.users', 'security_controls'
  )) not valid,
  add constraint admin_activity_known_action check (action in (
    'INSERT', 'UPDATE', 'DELETE',
    'INVITATION_SENT', 'INVITATION_RESENT', 'EMAIL_CHANGED', 'PASSWORD_RESET',
    'ACCOUNT_ARCHIVED', 'ACCOUNT_RESTORED', 'SUBMISSION_RESET',
    'GOOGLE_LINKED', 'GOOGLE_UNLINKED', 'REPORTS_ENABLED', 'REPORTS_DISABLED'
  )) not valid;

alter table public.admin_activity
  validate constraint admin_activity_known_entity,
  validate constraint admin_activity_known_action;
