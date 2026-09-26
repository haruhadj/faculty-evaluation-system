create table public.auth_provider_states (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  google_email text,
  updated_at timestamptz not null default now()
);

alter table public.auth_provider_states enable row level security;
revoke all on public.auth_provider_states from anon, authenticated;
