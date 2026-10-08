-- Faculty progress is served as aggregate counts by the application. Direct
-- assignment reads would reveal the students behind those counts.
drop policy "assignments visible to participant or admin" on public.faculty_assignments;
create policy "assignments visible to student or admin"
  on public.faculty_assignments for select to authenticated
  using (
    student_id = auth.uid()
    or public.current_profile_role() = 'admin'
  );
