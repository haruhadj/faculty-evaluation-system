-- Admin-managed passwords are immediately usable. A version in the signed JWT
-- still prevents a pre-reset session from using RLS, RPCs, or API role gates.
alter table public.profiles
  add column session_version integer not null default 0
  check (session_version >= 0);

create or replace function public.current_profile_role()
returns public.profile_role
language sql stable security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
    and p.archived_at is null
    and not p.must_change_password
    and coalesce((auth.jwt() -> 'app_metadata' ->> 'session_version')::integer, 0) = p.session_version
$$;

revoke all on function public.current_profile_role() from public;
grant execute on function public.current_profile_role() to authenticated;
