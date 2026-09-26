create table public.security_controls (
  id boolean primary key default true check (id),
  reports_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.security_controls(id, reports_enabled) values (true, true);
alter table public.security_controls enable row level security;
revoke all on public.security_controls from anon, authenticated;

create function public.reports_enabled() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select sc.reports_enabled from public.security_controls sc where sc.id = true), false)
$$;
revoke all on function public.reports_enabled() from public;
grant execute on function public.reports_enabled() to authenticated;
