create policy "profiles update own name" on public.profiles for update to authenticated
using (id = auth.uid()) with check (id = auth.uid());
