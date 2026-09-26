alter table public.evaluation_periods
  add column state text not null default 'draft'
  check (state in ('draft', 'open', 'frozen', 'closed'));

update public.evaluation_periods
set state = case
  when is_active then 'open'
  when opened_at is not null then 'closed'
  else 'draft'
end;

drop index public.one_active_evaluation_period;
create unique index one_operational_evaluation_period
  on public.evaluation_periods ((true))
  where state in ('open', 'frozen');

create function public.enforce_period_state() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.state <> 'draft' then
    raise exception 'New evaluation periods must start as draft';
  end if;
  if tg_op = 'UPDATE' and new.state is distinct from old.state then
    if not (
      (old.state = 'draft' and new.state = 'open') or
      (old.state = 'open' and new.state in ('frozen', 'closed')) or
      (old.state = 'frozen' and new.state in ('open', 'closed'))
    ) then
      raise exception 'Invalid evaluation period transition from % to %', old.state, new.state;
    end if;
  end if;
  new.is_active := new.state = 'open';
  return new;
end $$;

create trigger enforce_period_state
  before insert or update on public.evaluation_periods
  for each row execute function public.enforce_period_state();
