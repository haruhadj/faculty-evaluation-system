alter table public.admin_activity
  add column target_id uuid,
  add column reason_category text
  check (reason_category is null or reason_category in (
    'technical_issue', 'accidental_submission', 'student_requested_reset',
    'authorized_test_reset', 'administrative_correction'
  ));

drop function public.admin_delete_evaluation(uuid);

create function public.admin_reset_evaluation(p_form_id uuid, p_reason_category text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_student_id uuid;
begin
  if public.current_profile_role() is distinct from 'admin' then
    raise exception 'Administrator access required';
  end if;
  if p_reason_category not in (
    'technical_issue', 'accidental_submission', 'student_requested_reset',
    'authorized_test_reset', 'administrative_correction'
  ) or p_reason_category is null then
    raise exception 'A valid reset reason is required';
  end if;
  select student_id into v_student_id from public.evaluation_forms where id = p_form_id;
  if v_student_id is null then
    raise exception 'Evaluation not found';
  end if;

  delete from public.evaluation_forms where id = p_form_id;
  insert into public.admin_activity(actor_id, target_id, entity, action, reason_category)
  values (auth.uid(), v_student_id, 'evaluation_forms', 'SUBMISSION_RESET', p_reason_category);
end $$;

revoke all on function public.admin_reset_evaluation(uuid, text) from public;
grant execute on function public.admin_reset_evaluation(uuid, text) to authenticated;
