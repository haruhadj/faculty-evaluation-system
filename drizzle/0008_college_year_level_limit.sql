do $$
begin
  if exists (select 1 from public.students where year_level > 4) then
    raise exception 'Cannot apply the college year-level limit: move students in Years 5–6 to Years 1–4 first';
  end if;
  if exists (
    select 1
    from public.evaluation_assignment_rules
    where year_level > 4
  ) then
    raise exception 'Cannot apply the college year-level limit: update assignment rules in Years 5–6 first';
  end if;
end $$;

alter table public.students
  drop constraint if exists students_year_level_check;
alter table public.students
  add constraint students_year_level_check check (year_level between 1 and 4);

alter table public.evaluation_assignment_rules
  drop constraint if exists evaluation_assignment_rules_year_level_check;
alter table public.evaluation_assignment_rules
  add constraint evaluation_assignment_rules_year_level_check
  check (year_level is null or year_level between 1 and 4);
