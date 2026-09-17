create table public.evaluation_assignment_rules (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.faculty(id) on delete cascade,
  period_id uuid not null references public.evaluation_periods(id) on delete cascade,
  student_course text,
  year_level smallint check (year_level between 1 and 6),
  course_code text,
  rule_key text generated always as
    (coalesce(student_course, '') || '|' || coalesce(year_level::text, '') || '|' || coalesce(course_code, '')) stored,
  created_at timestamptz not null default now(),
  unique (faculty_id, period_id, rule_key)
);

create index assignment_rules_period_faculty_idx
  on public.evaluation_assignment_rules(period_id, faculty_id);

alter table public.evaluation_assignment_rules enable row level security;
create policy "assignment rules managed by admin"
  on public.evaluation_assignment_rules for all to authenticated
  using (public.current_profile_role() = 'admin')
  with check (public.current_profile_role() = 'admin');
grant select, insert, update, delete on public.evaluation_assignment_rules to authenticated;

create or replace function public.apply_assignment_rules_to_student()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into faculty_assignments(faculty_id, student_id, period_id, course_code)
  select r.faculty_id, new.id, r.period_id, r.course_code
  from evaluation_assignment_rules r
  join evaluation_periods p on p.id = r.period_id and p.is_active
  where (r.student_course is null or r.student_course = new.course)
    and (r.year_level is null or r.year_level = new.year_level)
  on conflict (faculty_id, student_id, period_id) do nothing;
  return new;
end $$;

create trigger apply_assignment_rules
  after insert on public.students
  for each row execute function public.apply_assignment_rules_to_student();

create trigger record_activity
  after insert or update or delete on public.evaluation_assignment_rules
  for each row execute function public.record_admin_activity();
