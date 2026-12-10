-- Existing profiles are active by default. Roster secrets are accessible only
-- to the database server connection.
alter table public.profiles add column roster_managed boolean not null default false, add column first_id_login_required boolean not null default false, add column activation_pending boolean not null default false;
create table public.roster_credentials (
  user_id uuid primary key references public.profiles on delete cascade,
  login_id text not null,
  code_hash text,
  expires_at timestamptz,
  attempts integer not null default 0
);
create unique index roster_login_unique on public.roster_credentials(lower(login_id));
create table public.login_attempts (
  bucket text primary key,
  attempts integer not null,
  expires_at timestamptz not null
);
alter table public.roster_credentials enable row level security;
alter table public.login_attempts enable row level security;
revoke all on public.roster_credentials, public.login_attempts from public, anon, authenticated;
alter table public.faculty alter column department set default '', alter column position set default '';
create or replace function public.current_profile_role()
returns public.profile_role language sql stable security definer set search_path='' as $$
  select p.role from public.profiles p where p.id=auth.uid() and p.archived_at is null
    and not p.first_id_login_required and not p.activation_pending and not p.must_change_password
    and coalesce((auth.jwt()->'app_metadata'->>'session_version')::integer,0)=p.session_version
$$;
-- Keep ID changes in sync, including records created by legacy clients.
create function public.sync_roster_login() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.roster_credentials(user_id,login_id)
  values(new.id, to_jsonb(new)->>tg_argv[0])
  on conflict(user_id) do update set login_id=excluded.login_id;
  return new;
end $$;
revoke all on function public.sync_roster_login() from public;
insert into public.roster_credentials(user_id,login_id)
select id,student_number from public.students union all select id,employee_number from public.faculty;
create trigger sync_student_login after insert or update of student_number on public.students
for each row execute function public.sync_roster_login('student_number');
create trigger sync_faculty_login after insert or update of employee_number on public.faculty
for each row execute function public.sync_roster_login('employee_number');

alter table public.admin_activity drop constraint admin_activity_known_action, add constraint admin_activity_known_action check (action in (
    'INSERT', 'UPDATE', 'DELETE',
    'INVITATION_SENT', 'INVITATION_RESENT', 'EMAIL_CHANGED', 'PASSWORD_RESET',
    'ACCOUNT_ARCHIVED', 'ACCOUNT_RESTORED', 'SUBMISSION_RESET',
    'ROSTER_IMPORTED','ACTIVATION_ISSUED','ACCOUNT_ACTIVATED','ACTIVATION_LOCKED','GOOGLE_LINKED', 'GOOGLE_UNLINKED', 'REPORTS_ENABLED', 'REPORTS_DISABLED'
  )) ;
create index login_attempts_expiry on public.login_attempts(expires_at);

-- Persist the random Auth address before the external provisioning call.
-- A timeout and retry use the same address even if Auth finishes late.
create table public.roster_provisioning (
  login_id text primary key,
  token uuid not null unique default gen_random_uuid()
);
alter table public.roster_provisioning enable row level security;
revoke all on public.roster_provisioning from public, anon, authenticated;
