alter table public.criteria
  drop constraint if exists criteria_weight_positive;

alter table public.criteria
  add constraint criteria_weight_range
  check (weight between 1 and 3 and weight = trunc(weight));
