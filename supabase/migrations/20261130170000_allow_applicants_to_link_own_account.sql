-- Allow signed-in applicants to attach their own verified account to a new application.
-- Anonymous submissions retain the existing column-level permissions.
grant insert (user_id) on public.affiliate_program_applications to authenticated;
