-- Apply only after the compatible application is deployed; old permissive policies
-- must not coexist with these policies in a live pilot.
drop policy "forms visible to submitting student or admin" on public.evaluation_forms;
drop policy "forms managed by admin" on public.evaluation_forms;
create policy "students read own forms" on public.evaluation_forms
  for select to authenticated using (
    student_id = auth.uid() and public.current_profile_role() = 'student'
  );

drop policy "scores visible through accessible form" on public.evaluation_scores;
create policy "students read own scores" on public.evaluation_scores
  for select to authenticated using (
    exists (
      select 1 from public.evaluation_forms f
      where f.id = form_id and f.student_id = auth.uid()
    ) and public.current_profile_role() = 'student'
  );
