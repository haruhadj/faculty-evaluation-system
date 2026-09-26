-- Administrators may permanently remove a person and all records that depend
-- on that account. Archive remains the reversible option for suspending access.
create or replace function public.delete_account(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(721942);
  if public.current_profile_role() is distinct from 'admin' then
    raise exception 'Administrator access required';
  end if;
  if p_id = auth.uid() then
    raise exception 'You cannot delete your own account';
  end if;
  if not exists (select 1 from public.profiles where id = p_id) then
    return;
  end if;
  if exists (
    select 1 from public.profiles
    where id = p_id and role = 'admin' and archived_at is null
  ) and (
    select count(*) from public.profiles
    where role = 'admin' and archived_at is null
  ) < 2 then
    raise exception 'The last active administrator cannot be deleted';
  end if;

  delete from public.admin_activity
  where actor_id = p_id or target_id = p_id;
  delete from public.evaluation_forms
  where faculty_id = p_id or student_id = p_id;
  delete from public.faculty_assignments
  where faculty_id = p_id or student_id = p_id;
  delete from public.evaluation_assignment_rules where faculty_id = p_id;
  delete from public.faculty where id = p_id;
  delete from public.students where id = p_id;
  delete from public.profiles where id = p_id;
end $$;

revoke all on function public.delete_account(uuid) from public;
grant execute on function public.delete_account(uuid) to authenticated;
