with legacy_bounds as (
  select min(weight) as minimum_weight, max(weight) as maximum_weight
  from public.criteria
  where not (weight between 1 and 3 and weight = trunc(weight))
)
update public.criteria as criteria
set weight = case
  when legacy_bounds.minimum_weight = legacy_bounds.maximum_weight then 1
  else round(
    1 + 2 * (
      (criteria.weight - legacy_bounds.minimum_weight)
      / nullif(legacy_bounds.maximum_weight - legacy_bounds.minimum_weight, 0)
    )
  )
end
from legacy_bounds
where not (criteria.weight between 1 and 3 and criteria.weight = trunc(criteria.weight));

alter table public.criteria
  drop constraint if exists criteria_weight_positive;

alter table public.criteria
  add constraint criteria_weight_range
  check (weight between 1 and 3 and weight = trunc(weight));
