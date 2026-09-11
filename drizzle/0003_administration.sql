alter table public.profiles add column archived_at timestamptz;
alter table public.evaluation_periods add column due_at timestamptz;
alter table public.evaluation_periods add column opened_at timestamptz;

create or replace function public.current_profile_role()
returns public.profile_role language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() and archived_at is null $$;

do $$ declare t text; begin
  foreach t in array array['profiles','students','faculty','criteria_categories','criteria','evaluation_periods','faculty_assignments','evaluation_forms','evaluation_scores'] loop
    execute format('create policy "active account required" on public.%I as restrictive for all to authenticated using (public.current_profile_role() is not null) with check (public.current_profile_role() is not null)', t);
  end loop;
end $$;

create table public.period_questions (
  period_id uuid not null references public.evaluation_periods(id),
  criteria_id uuid not null references public.criteria(id),
  category_id uuid not null,
  category_name text not null,
  category_order smallint not null,
  description text not null,
  weight numeric(5,2) not null check (weight > 0),
  primary key(period_id, criteria_id)
);
alter table public.period_questions enable row level security;
create policy "active users read snapshots" on public.period_questions for select to authenticated using (public.current_profile_role() is not null);
grant select on public.period_questions to authenticated;
revoke insert, update, delete on public.period_questions from authenticated;

insert into public.period_questions
select p.id, c.id, cc.id, cc.name, cc.order_index, c.description, c.weight
from public.evaluation_periods p cross join public.criteria c
join public.criteria_categories cc on cc.id=c.category_id
where (p.is_active and c.is_active) or exists (select 1 from public.evaluation_forms f join public.evaluation_scores s on s.form_id=f.id where f.period_id=p.id and s.criteria_id=c.id);
update public.evaluation_periods set opened_at=now() where is_active or exists(select 1 from public.evaluation_forms f where f.period_id=evaluation_periods.id);

create function public.snapshot_period() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.is_active and new.opened_at is null then
    if not exists(select 1 from criteria where is_active) then raise exception 'Add active questions before opening a period'; end if;
    new.opened_at := now();
  end if;
  return new;
end $$;
create trigger prepare_period before insert or update on public.evaluation_periods for each row execute function public.snapshot_period();
create function public.copy_period_questions() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.is_active and not exists(select 1 from period_questions where period_id=new.id) then
    insert into period_questions select new.id,c.id,cc.id,cc.name,cc.order_index,c.description,c.weight from criteria c join criteria_categories cc on cc.id=c.category_id where c.is_active;
  end if;
  return new;
end $$;
create trigger populate_period after insert or update on public.evaluation_periods for each row execute function public.copy_period_questions();

create function public.archive_account(p_id uuid, p_archive boolean) returns void
language plpgsql security definer set search_path=public as $$
begin
  perform pg_advisory_xact_lock(721942);
  if current_profile_role() is distinct from 'admin' then raise exception 'Administrator access required'; end if;
  if not exists(select 1 from profiles where id=p_id) then raise exception 'Account not found'; end if;
  if p_archive and exists(select 1 from profiles where id=p_id and role='admin' and archived_at is null)
     and (select count(*) from profiles where role='admin' and archived_at is null)<2 then
    raise exception 'The last active administrator cannot be archived';
  end if;
  update profiles set archived_at=case when p_archive then now() else null end where id=p_id;
end $$;
revoke all on function public.archive_account(uuid,boolean) from public;
grant execute on function public.archive_account(uuid,boolean) to authenticated;

create function public.guard_assignment() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op <> 'INSERT' and exists(select 1 from evaluation_forms where faculty_id=old.faculty_id and student_id=old.student_id and period_id=old.period_id) then raise exception 'Submitted assignments cannot be changed'; end if;
  if tg_op='DELETE' then return old; end if;
  if not exists(select 1 from profiles where id=new.faculty_id and role='faculty' and archived_at is null)
    or not exists(select 1 from profiles where id=new.student_id and role='student' and archived_at is null) then raise exception 'Assignments require active faculty and student accounts'; end if;
  return new;
end $$;
create trigger protect_assignment before insert or update or delete on public.faculty_assignments for each row execute function public.guard_assignment();

create table public.admin_activity (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  entity text not null,
  action text not null,
  created_at timestamptz not null default now()
);
alter table public.admin_activity enable row level security;
create policy "admin activity read" on public.admin_activity for select to authenticated using(current_profile_role()='admin');
grant select on public.admin_activity to authenticated;
create function public.record_admin_activity() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into admin_activity(actor_id,entity,action) values(auth.uid(),tg_table_name,tg_op);
  return null;
end $$;
do $$ declare t text; begin
foreach t in array array['profiles','students','faculty','criteria_categories','criteria','evaluation_periods','faculty_assignments','evaluation_forms'] loop
execute format('create trigger record_activity after insert or update or delete on public.%I for each row execute function public.record_admin_activity()',t);
end loop;
end $$;

create or replace function public.submit_evaluation(p_faculty_id uuid,p_scores jsonb,p_overall_comment text default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_student uuid:=auth.uid(); v_period uuid; v_form uuid;
begin
  if current_profile_role() is distinct from 'student' then raise exception 'Only active students can submit evaluations'; end if;
  select id into v_period from evaluation_periods where is_active for share;
  if v_period is null then raise exception 'There is no active evaluation period'; end if;
  perform 1 from profiles where id=p_faculty_id and role='faculty' and archived_at is null for share;
  if not found then raise exception 'Faculty account is inactive'; end if;
  perform 1 from profiles where id=v_student and archived_at is null for share;
  if not found then raise exception 'Student account is inactive'; end if;
  perform 1 from faculty_assignments where faculty_id=p_faculty_id and student_id=v_student and period_id=v_period for update;
  if not found then raise exception 'This faculty member is not assigned to you'; end if;
  if exists(select 1 from evaluation_forms where faculty_id=p_faculty_id and student_id=v_student and period_id=v_period) then raise exception 'This faculty member has already been evaluated'; end if;
  if jsonb_typeof(p_scores) is distinct from 'array' or jsonb_array_length(p_scores)=0 then raise exception 'Every question must be rated'; end if;
  if jsonb_array_length(p_scores)<>(select count(*) from period_questions where period_id=v_period)
    or (select count(distinct s->>'criteriaId') from jsonb_array_elements(p_scores) s)<>jsonb_array_length(p_scores)
    or exists(select 1 from jsonb_array_elements(p_scores) s left join period_questions q on q.period_id=v_period and q.criteria_id=(s->>'criteriaId')::uuid where q.criteria_id is null or s->>'rating' is null or (s->>'rating') not in ('1','2','3','4')) then
    raise exception 'Every period question must be rated exactly once from 1 to 4';
  end if;
  if length(p_overall_comment)>2000 then raise exception 'Comment must not exceed 2000 characters'; end if;
  insert into evaluation_forms(faculty_id,student_id,period_id,overall_comment) values(p_faculty_id,v_student,v_period,nullif(trim(p_overall_comment),'')) returning id into v_form;
  insert into evaluation_scores(form_id,criteria_id,rating) select v_form,(s->>'criteriaId')::uuid,(s->>'rating')::smallint from jsonb_array_elements(p_scores) s;
  return v_form;
exception when unique_violation then raise exception 'This faculty member has already been evaluated';
end $$;

create or replace view public.faculty_performance_summary with(security_invoker=true) as
with form_scores as (
 select f.id,f.faculty_id,f.period_id,sum(s.rating*q.weight)/nullif(sum(q.weight),0) as weighted_score
 from evaluation_forms f join evaluation_scores s on s.form_id=f.id join period_questions q on q.period_id=f.period_id and q.criteria_id=s.criteria_id group by f.id,f.faculty_id,f.period_id
)
select fs.faculty_id,fs.period_id,p.full_name as faculty_name,f.department,f.position,count(*)::integer as response_count,round(avg(fs.weighted_score),2) as overall_score,
case when avg(fs.weighted_score)>=3.25 then 'Strongly Agree' when avg(fs.weighted_score)>=2.50 then 'Agree' when avg(fs.weighted_score)>=1.75 then 'Disagree' else 'Strongly Disagree' end as interpretation
from form_scores fs join faculty f on f.id=fs.faculty_id join profiles p on p.id=f.id group by fs.faculty_id,fs.period_id,p.full_name,f.department,f.position;

create or replace function public.faculty_evaluation_summary(p_faculty_id uuid,p_period_id uuid default null) returns jsonb
language sql stable security definer set search_path=public as $$
with scores as (
select f.id as form_id,q.criteria_id as id,q.description,q.category_name as category,q.weight,s.rating
from evaluation_forms f join evaluation_scores s on s.form_id=f.id join period_questions q on q.period_id=f.period_id and q.criteria_id=s.criteria_id
where f.faculty_id=p_faculty_id and (p_period_id is null or f.period_id=p_period_id)
and current_profile_role() is not null and (auth.uid()=p_faculty_id or current_profile_role()='admin')
), form_scores as (select form_id,sum(rating*weight)/sum(weight) as score from scores group by form_id), overall as(select avg(score) as score from form_scores)
select jsonb_build_object('overallScore',round(overall.score,2),'interpretation',case when overall.score is null then null when overall.score>=3.25 then 'Strongly Agree' when overall.score>=2.5 then 'Agree' when overall.score>=1.75 then 'Disagree' else 'Strongly Disagree' end,
'criteria',coalesce((select jsonb_agg(row_to_json(x)) from (select id,description,category,round(avg(rating),2) as score from scores group by id,description,category order by category,description) x),'[]'::jsonb)) from overall;
$$;
