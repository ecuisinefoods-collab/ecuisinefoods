drop policy if exists "review submission limits are server managed" on public.review_submission_limits;
create policy "review submission limits are server managed"
on public.review_submission_limits
for all
to anon, authenticated
using (false)
with check (false);
