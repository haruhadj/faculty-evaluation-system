create or replace function public.faculty_evaluation_summary(
  p_faculty_id uuid,
  p_period_id uuid default null
) returns jsonb
language sql volatile security definer set search_path = '' as $$
with authorized as (
  select public.reports_enabled() and (
    (public.current_profile_role() = 'faculty' and auth.uid() = p_faculty_id)
    or public.current_profile_role() = 'admin'
  ) as permitted
), eligible_periods as (
  select ep.id
  from public.evaluation_periods ep
  join public.evaluation_forms ef on ef.period_id = ep.id and ef.faculty_id = p_faculty_id
  where ep.state = 'closed'
    and (p_period_id is null or ep.id = p_period_id)
    and (select permitted from authorized)
  group by ep.id
  having count(ef.id) >= 3
), scores as (
  select ef.id as form_id, pq.criteria_id as id, pq.description,
    pq.category_name as category, pq.weight, es.rating
  from public.evaluation_forms ef
  join eligible_periods ep on ep.id = ef.period_id
  join public.evaluation_scores es on es.form_id = ef.id
  join public.period_questions pq on pq.period_id = ef.period_id and pq.criteria_id = es.criteria_id
), form_scores as (
  select form_id, sum(rating * weight) / nullif(sum(weight), 0) as score
  from scores group by form_id
), overall as (select avg(score) as score from form_scores),
state as (
  select ep.state from public.evaluation_periods ep where ep.id = p_period_id
)
select jsonb_build_object(
  'availability', case
    when not (select permitted from authorized) then 'not_released'
    when p_period_id is not null and (select state from state) is distinct from 'closed' then 'not_released'
    when not exists (select 1 from eligible_periods) then 'below_threshold'
    else 'available'
  end,
  'periodState', (select state from state),
  'overallScore', round(overall.score, 2),
  'interpretation', case
    when overall.score is null then null
    when overall.score >= 3.25 then 'Strongly Agree'
    when overall.score >= 2.50 then 'Agree'
    when overall.score >= 1.75 then 'Disagree'
    else 'Strongly Disagree'
  end,
  'criteria', coalesce((
    select jsonb_agg(row_to_json(x)) from (
      select id, description, category, round(avg(rating), 2) as score
      from scores group by id, description, category order by category, description
    ) x
  ), '[]'::jsonb),
  'comments', coalesce((
    select jsonb_agg(ef.overall_comment order by random())
    from public.evaluation_forms ef
    join eligible_periods ep on ep.id = ef.period_id
    where nullif(trim(ef.overall_comment), '') is not null
  ), '[]'::jsonb)
)
from overall;
$$;

revoke all on function public.faculty_evaluation_summary(uuid, uuid) from public;
grant execute on function public.faculty_evaluation_summary(uuid, uuid) to authenticated;
