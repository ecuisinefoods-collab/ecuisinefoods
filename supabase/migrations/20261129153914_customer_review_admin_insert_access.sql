drop policy if exists "active admins can add collected customer reviews" on public.customer_reviews;
create policy "active admins can add collected customer reviews"
on public.customer_reviews for insert to authenticated
with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));
