-- The older routines predate the confidentiality hardening and used
-- search_path=public. Recreate them with a fixed path and qualified objects.

create or replace function public.snapshot_period()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_active and new.opened_at is null then
    if not exists (select 1 from public.criteria where is_active) then
      raise exception 'Add active questions before opening a period';
    end if;
    new.opened_at := now();
  end if;
  return new;
end $$;

create or replace function public.copy_period_questions()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_active and not exists (
    select 1 from public.period_questions where period_id = new.id
  ) then
    insert into public.period_questions
      select new.id, c.id, cc.id, cc.name, cc.order_index, c.description, c.weight
      from public.criteria c
      join public.criteria_categories cc on cc.id = c.category_id
      where c.is_active;
  end if;
  return new;
end $$;

create or replace function public.archive_account(p_id uuid, p_archive boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(721942);
  if public.current_profile_role() is distinct from 'admin' then
    raise exception 'Administrator access required';
  end if;
  if not exists (select 1 from public.profiles where id = p_id) then
    raise exception 'Account not found';
  end if;
  if p_archive and exists (
    select 1 from public.profiles
    where id = p_id and role = 'admin' and archived_at is null
  ) and (
    select count(*) from public.profiles
    where role = 'admin' and archived_at is null
  ) < 2 then
    raise exception 'The last active administrator cannot be archived';
  end if;
  update public.profiles
  set archived_at = case when p_archive then now() else null end
  where id = p_id;
end $$;

create or replace function public.guard_assignment()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' and exists (
    select 1 from public.evaluation_forms
    where faculty_id = old.faculty_id
      and student_id = old.student_id
      and period_id = old.period_id
  ) then
    raise exception 'Submitted assignments cannot be changed';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if not exists (
    select 1 from public.profiles
    where id = new.faculty_id and role = 'faculty' and archived_at is null
  ) or not exists (
    select 1 from public.profiles
    where id = new.student_id and role = 'student' and archived_at is null
  ) then
    raise exception 'Assignments require active faculty and student accounts';
  end if;
  return new;
end $$;

create or replace function public.record_admin_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.admin_activity(actor_id, entity, action)
  values (auth.uid(), tg_table_name, tg_op);
  return null;
end $$;

create or replace function public.apply_assignment_rules_to_student()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.faculty_assignments(faculty_id, student_id, period_id, course_code)
  select r.faculty_id, new.id, r.period_id, r.course_code
  from public.evaluation_assignment_rules r
  join public.evaluation_periods p on p.id = r.period_id and p.is_active
  where (r.student_course is null or r.student_course = new.course)
    and (r.year_level is null or r.year_level = new.year_level)
  on conflict (faculty_id, student_id, period_id) do nothing;
  return new;
end $$;

create or replace function public.submit_evaluation(
  p_faculty_id uuid,
  p_scores jsonb,
  p_overall_comment text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_student uuid := auth.uid();
  v_period uuid;
  v_form uuid;
begin
  if public.current_profile_role() is distinct from 'student' then
    raise exception 'Only active students can submit evaluations';
  end if;
  select id into v_period from public.evaluation_periods where is_active for share;
  if v_period is null then
    raise exception 'There is no active evaluation period';
  end if;
  perform 1 from public.profiles
  where id = p_faculty_id and role = 'faculty' and archived_at is null for share;
  if not found then
    raise exception 'Faculty account is inactive';
  end if;
  perform 1 from public.profiles
  where id = v_student and archived_at is null for share;
  if not found then
    raise exception 'Student account is inactive';
  end if;
  perform 1 from public.faculty_assignments
  where faculty_id = p_faculty_id and student_id = v_student and period_id = v_period
  for update;
  if not found then
    raise exception 'This faculty member is not assigned to you';
  end if;
  if exists (
    select 1 from public.evaluation_forms
    where faculty_id = p_faculty_id and student_id = v_student and period_id = v_period
  ) then
    raise exception 'This faculty member has already been evaluated';
  end if;
  if jsonb_typeof(p_scores) is distinct from 'array' or jsonb_array_length(p_scores) = 0 then
    raise exception 'Every question must be rated';
  end if;
  if jsonb_array_length(p_scores) <> (
    select count(*) from public.period_questions where period_id = v_period
  ) or (
    select count(distinct score ->> 'criteriaId')
    from jsonb_array_elements(p_scores) score
  ) <> jsonb_array_length(p_scores) or exists (
    select 1
    from jsonb_array_elements(p_scores) score
    left join public.period_questions question
      on question.period_id = v_period
      and question.criteria_id = (score ->> 'criteriaId')::uuid
    where question.criteria_id is null
      or score ->> 'rating' is null
      or (score ->> 'rating') not in ('1', '2', '3', '4')
  ) then
    raise exception 'Every period question must be rated exactly once from 1 to 4';
  end if;
  if length(p_overall_comment) > 2000 then
    raise exception 'Comment must not exceed 2000 characters';
  end if;
  insert into public.evaluation_forms(faculty_id, student_id, period_id, overall_comment)
  values (p_faculty_id, v_student, v_period, nullif(trim(p_overall_comment), ''))
  returning id into v_form;
  insert into public.evaluation_scores(form_id, criteria_id, rating)
  select v_form, (score ->> 'criteriaId')::uuid, (score ->> 'rating')::smallint
  from jsonb_array_elements(p_scores) score;
  return v_form;
exception when unique_violation then
  raise exception 'This faculty member has already been evaluated';
end $$;

revoke all on function public.snapshot_period() from public;
revoke all on function public.copy_period_questions() from public;
revoke all on function public.guard_assignment() from public;
revoke all on function public.record_admin_activity() from public;
revoke all on function public.apply_assignment_rules_to_student() from public;
revoke all on function public.archive_account(uuid, boolean) from public;
revoke all on function public.submit_evaluation(uuid, jsonb, text) from public;
grant execute on function public.archive_account(uuid, boolean) to authenticated;
grant execute on function public.submit_evaluation(uuid, jsonb, text) to authenticated;
