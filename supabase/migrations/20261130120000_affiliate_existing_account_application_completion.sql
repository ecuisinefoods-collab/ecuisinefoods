-- Allow a verified, signed-in account to finish an application when Auth was
-- created successfully but the first application insert did not complete.
drop policy if exists "affiliate_program_applications_submit_public" on public.affiliate_program_applications;
create policy "affiliate_program_applications_submit_public"
on public.affiliate_program_applications
for insert
to anon, authenticated
with check (
  user_id is null
  or (auth.uid() is not null and user_id = auth.uid())
);
