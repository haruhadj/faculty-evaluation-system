create or replace function public.admin_delete_evaluation(p_form_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.current_profile_role() is distinct from 'admin' then
    raise exception 'Administrator access required';
  end if;

  if not exists (select 1 from public.evaluation_forms where id = p_form_id) then
    raise exception 'Evaluation not found';
  end if;

  delete from public.evaluation_forms where id = p_form_id;
end;
$$;

revoke all on function public.admin_delete_evaluation(uuid) from public;
grant execute on function public.admin_delete_evaluation(uuid) to authenticated;
