alter table public.faculty
  add column programs text[] not null default '{}'::text[];
