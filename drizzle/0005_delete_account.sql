create or replace function public.delete_account(p_id uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
  perform pg_advisory_xact_lock(721942);
  if current_profile_role() is distinct from 'admin' then
    raise exception 'Administrator access required';
  end if;
  if p_id = auth.uid() then
    raise exception 'You cannot delete your own account';
  end if;
  if not exists(select 1 from profiles where id=p_id) then
    return;
  end if;
  if exists(select 1 from profiles where id=p_id and role='admin' and archived_at is null)
     and (select count(*) from profiles where role='admin' and archived_at is null)<2 then
    raise exception 'The last active administrator cannot be deleted';
  end if;

  delete from evaluation_forms where faculty_id=p_id or student_id=p_id;
  delete from faculty_assignments where faculty_id=p_id or student_id=p_id;
  delete from admin_activity where actor_id=p_id;
  delete from faculty where id=p_id;
  delete from students where id=p_id;
  delete from profiles where id=p_id;
end $$;
revoke all on function public.delete_account(uuid) from public;
grant execute on function public.delete_account(uuid) to authenticated;
