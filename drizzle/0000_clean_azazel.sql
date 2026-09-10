create extension if not exists pgcrypto;

create type public.profile_role as enum ('student', 'faculty', 'admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.profile_role not null,
  created_at timestamptz not null default now()
);

create table public.students (
  id uuid primary key references public.profiles(id) on delete cascade,
  student_number text not null unique,
  course text not null,
  year_level smallint not null check (year_level between 1 and 6)
);

create table public.faculty (
  id uuid primary key references public.profiles(id) on delete cascade,
  employee_number text not null unique,
  department text not null,
  position text not null
);
create index faculty_department_idx on public.faculty(department);

create table public.criteria_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  order_index smallint not null
);

create table public.criteria (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.criteria_categories(id) on delete restrict,
  description text not null,
  weight numeric(5,2) not null check (weight > 0),
  is_active boolean not null default true
);
create index criteria_category_idx on public.criteria(category_id);

create table public.evaluation_periods (
  id uuid primary key default gen_random_uuid(),
  school_year text not null,
  semester text not null,
  is_active boolean not null default true
);
create unique index one_active_evaluation_period on public.evaluation_periods(is_active) where is_active = true;

create table public.faculty_assignments (
  faculty_id uuid not null references public.faculty(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  period_id uuid not null references public.evaluation_periods(id) on delete cascade,
  course_code text,
  primary key (faculty_id, student_id, period_id)
);

create table public.evaluation_forms (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.faculty(id) on delete restrict,
  student_id uuid not null references public.students(id) on delete restrict,
  period_id uuid not null references public.evaluation_periods(id) on delete restrict,
  overall_comment text,
  submitted_at timestamptz not null default now(),
  unique (faculty_id, student_id, period_id)
);

create table public.evaluation_scores (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.evaluation_forms(id) on delete cascade,
  criteria_id uuid not null references public.criteria(id) on delete restrict,
  rating smallint not null check (rating between 1 and 4),
  unique (form_id, criteria_id)
);

insert into public.criteria_categories (name, order_index) values
  ('Academic Performance', 1),
  ('Learning Experience', 2),
  ('Student Attitude', 3);

insert into public.criteria (category_id, description, weight)
select category.id, seed.description, seed.weight
from (values
  ('Academic Performance', 'Explains lessons clearly and thoroughly', 13.34::numeric),
  ('Academic Performance', 'Demonstrates strong command of the subject matter', 13.33::numeric),
  ('Academic Performance', 'Provides fair and accurate assessment of student work', 13.33::numeric),
  ('Learning Experience', 'Uses class time effectively', 11.67::numeric),
  ('Learning Experience', 'Encourages questions and class participation', 11.67::numeric),
  ('Learning Experience', 'Provides helpful feedback on assignments', 11.66::numeric),
  ('Student Attitude', 'Treats students with respect and fairness', 8.34::numeric),
  ('Student Attitude', 'Is approachable and available for consultation', 8.33::numeric),
  ('Student Attitude', 'Manages the classroom in a professional manner', 8.33::numeric)
) as seed(category_name, description, weight)
join public.criteria_categories category on category.name = seed.category_name;

insert into public.evaluation_periods (school_year, semester, is_active)
values ('2026–2027', 'First semester', true);

create or replace function public.current_profile_role()
returns public.profile_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

alter table public.profiles enable row level security;
alter table public.students enable row level security;
alter table public.faculty enable row level security;
alter table public.criteria_categories enable row level security;
alter table public.criteria enable row level security;
alter table public.evaluation_periods enable row level security;
alter table public.faculty_assignments enable row level security;
alter table public.evaluation_forms enable row level security;
alter table public.evaluation_scores enable row level security;

create policy "profiles read own or admin" on public.profiles for select to authenticated
using (id = auth.uid() or public.current_profile_role() = 'admin');
create policy "faculty identities visible to signed in users" on public.profiles for select to authenticated
using (exists (select 1 from public.faculty f where f.id = profiles.id));
create policy "profiles managed by admin" on public.profiles for all to authenticated
using (public.current_profile_role() = 'admin') with check (public.current_profile_role() = 'admin');

create policy "students read own or admin" on public.students for select to authenticated
using (id = auth.uid() or public.current_profile_role() = 'admin');
create policy "students managed by admin" on public.students for all to authenticated
using (public.current_profile_role() = 'admin') with check (public.current_profile_role() = 'admin');

create policy "faculty readable by signed in users" on public.faculty for select to authenticated using (true);
create policy "faculty managed by admin" on public.faculty for all to authenticated
using (public.current_profile_role() = 'admin') with check (public.current_profile_role() = 'admin');

create policy "categories readable by signed in users" on public.criteria_categories for select to authenticated using (true);
create policy "categories managed by admin" on public.criteria_categories for all to authenticated
using (public.current_profile_role() = 'admin') with check (public.current_profile_role() = 'admin');
create policy "criteria readable by signed in users" on public.criteria for select to authenticated using (true);
create policy "criteria managed by admin" on public.criteria for all to authenticated
using (public.current_profile_role() = 'admin') with check (public.current_profile_role() = 'admin');
create policy "periods readable by signed in users" on public.evaluation_periods for select to authenticated using (true);
create policy "periods managed by admin" on public.evaluation_periods for all to authenticated
using (public.current_profile_role() = 'admin') with check (public.current_profile_role() = 'admin');

create policy "assignments visible to participant or admin" on public.faculty_assignments for select to authenticated
using (student_id = auth.uid() or faculty_id = auth.uid() or public.current_profile_role() = 'admin');
create policy "assignments managed by admin" on public.faculty_assignments for all to authenticated
using (public.current_profile_role() = 'admin') with check (public.current_profile_role() = 'admin');

create policy "forms visible to submitting student or admin" on public.evaluation_forms for select to authenticated
using (student_id = auth.uid() or public.current_profile_role() = 'admin');
create policy "forms managed by admin" on public.evaluation_forms for all to authenticated
using (public.current_profile_role() = 'admin') with check (public.current_profile_role() = 'admin');

create policy "scores visible through accessible form" on public.evaluation_scores for select to authenticated
using (exists (
  select 1 from public.evaluation_forms f
  where f.id = form_id
    and (f.student_id = auth.uid() or public.current_profile_role() = 'admin')
));

create or replace function public.submit_evaluation(
  p_faculty_id uuid,
  p_scores jsonb,
  p_overall_comment text default null
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_student_id uuid := auth.uid();
  v_period_id uuid;
  v_form_id uuid;
  v_active_count integer;
  v_score_count integer;
begin
  if v_student_id is null or public.current_profile_role() <> 'student' then
    raise exception 'Only students can submit evaluations';
  end if;

  select id into v_period_id from public.evaluation_periods where is_active = true;
  if v_period_id is null then raise exception 'There is no active evaluation period'; end if;

  if not exists (
    select 1 from public.faculty_assignments
    where faculty_id = p_faculty_id and student_id = v_student_id and period_id = v_period_id
  ) then raise exception 'This faculty member is not assigned to the student for the active period'; end if;

  if exists (
    select 1 from public.evaluation_forms
    where faculty_id = p_faculty_id and student_id = v_student_id and period_id = v_period_id
  ) then raise exception 'This faculty member has already been evaluated for the active period'; end if;

  select count(*) into v_active_count from public.criteria where is_active = true;
  select count(distinct (item->>'criteriaId')::uuid) into v_score_count from jsonb_array_elements(p_scores) item;
  if v_score_count <> v_active_count then raise exception 'Every active criterion must be rated exactly once'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_scores) item
    left join public.criteria c on c.id = (item->>'criteriaId')::uuid and c.is_active = true
    where c.id is null or (item->>'rating')::integer not between 1 and 4
  ) then raise exception 'The evaluation contains an invalid criterion or rating'; end if;

  insert into public.evaluation_forms(faculty_id, student_id, period_id, overall_comment)
  values (p_faculty_id, v_student_id, v_period_id, nullif(trim(p_overall_comment), ''))
  returning id into v_form_id;

  insert into public.evaluation_scores(form_id, criteria_id, rating)
  select v_form_id, (item->>'criteriaId')::uuid, (item->>'rating')::smallint
  from jsonb_array_elements(p_scores) item;

  return v_form_id;
exception when unique_violation then
  raise exception 'This faculty member has already been evaluated for the active period';
end;
$$;

create or replace view public.faculty_performance_summary with (security_invoker = true) as
with form_scores as (
  select f.id, f.faculty_id, f.period_id,
    sum(s.rating * c.weight) / nullif(sum(c.weight), 0) as weighted_score
  from public.evaluation_forms f
  join public.evaluation_scores s on s.form_id = f.id
  join public.criteria c on c.id = s.criteria_id
  group by f.id, f.faculty_id, f.period_id
)
select fs.faculty_id, fs.period_id, p.full_name as faculty_name, f.department, f.position,
  count(*)::integer as response_count,
  round(avg(fs.weighted_score), 2) as overall_score,
  case
    when avg(fs.weighted_score) >= 3.25 then 'Strongly Agree'
    when avg(fs.weighted_score) >= 2.50 then 'Agree'
    when avg(fs.weighted_score) >= 1.75 then 'Disagree'
    else 'Strongly Disagree'
  end as interpretation
from form_scores fs
join public.faculty f on f.id = fs.faculty_id
join public.profiles p on p.id = f.id
group by fs.faculty_id, fs.period_id, p.full_name, f.department, f.position;

create or replace function public.faculty_evaluation_summary(p_faculty_id uuid, p_period_id uuid default null)
returns jsonb
language sql stable security definer set search_path = public
as $$
  with scores as (
    select c.id, c.description, cc.name as category, c.weight, s.rating
    from public.evaluation_forms f
    join public.evaluation_scores s on s.form_id = f.id
    join public.criteria c on c.id = s.criteria_id
    join public.criteria_categories cc on cc.id = c.category_id
    where f.faculty_id = p_faculty_id
      and (p_period_id is null or f.period_id = p_period_id)
      and (auth.uid() = p_faculty_id or public.current_profile_role() = 'admin')
  ), overall as (
    select round(sum(rating * weight) / nullif(sum(weight), 0), 2) score from scores
  )
  select jsonb_build_object(
    'overallScore', overall.score,
    'interpretation', case when overall.score >= 3.25 then 'Strongly Agree' when overall.score >= 2.50 then 'Agree' when overall.score >= 1.75 then 'Disagree' else 'Strongly Disagree' end,
    'criteria', coalesce((select jsonb_agg(row_to_json(x)) from (
      select id, description, category, round(avg(rating), 2) as score from scores group by id, description, category order by category, description
    ) x), '[]'::jsonb)
  ) from overall;
$$;

grant execute on function public.submit_evaluation(uuid, jsonb, text) to authenticated;
grant execute on function public.faculty_evaluation_summary(uuid, uuid) to authenticated;
