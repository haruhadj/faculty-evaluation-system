-- Submissions are written only by the validated transactional function.
revoke insert, update, delete on public.evaluation_forms from authenticated;
revoke insert, update, delete on public.evaluation_scores from authenticated;
revoke delete on public.profiles from authenticated;
revoke delete on public.students from authenticated;
revoke delete on public.faculty from authenticated;
