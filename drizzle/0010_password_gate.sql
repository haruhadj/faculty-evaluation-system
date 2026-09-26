-- A live database state check closes the stale-JWT bypass for all role-gated RLS/RPC access.
alter table public.profiles
  add column must_change_password boolean not null default false;

update public.profiles p
set must_change_password = true
from auth.users u
where u.id = p.id
  and (u.raw_user_meta_data ->> 'force_password_change') = 'true';

revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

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
$$;

revoke all on function public.current_profile_role() from public;
grant execute on function public.current_profile_role() to authenticated;
