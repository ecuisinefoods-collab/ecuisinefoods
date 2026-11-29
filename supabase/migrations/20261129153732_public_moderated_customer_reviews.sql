-- Public moderated customer reviews. Existing verified-purchase rows retain their
-- customer/order references; new community reviews may be anonymous.
alter table public.customer_reviews
  alter column customer_id drop not null,
  alter column order_item_id drop not null;
create table if not exists public.review_submission_limits (
  ip_hash text primary key,
  window_started_at timestamptz not null default now(),
  submission_count integer not null default 0 check (submission_count >= 0),
  updated_at timestamptz not null default now()
);
alter table public.review_submission_limits enable row level security;
revoke all on table public.review_submission_limits from anon, authenticated;
grant all on table public.review_submission_limits to service_role;
create or replace function public.consume_review_submission_slot(p_ip_hash text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_count integer;
begin
  if p_ip_hash is null or length(p_ip_hash) <> 64 then return false; end if;
  delete from public.review_submission_limits where updated_at < now() - interval '30 days';
  insert into public.review_submission_limits (ip_hash, window_started_at, submission_count, updated_at)
  values (p_ip_hash, now(), 1, now())
  on conflict (ip_hash) do update
    set window_started_at = case when public.review_submission_limits.window_started_at <= now() - interval '24 hours' then now() else public.review_submission_limits.window_started_at end,
        submission_count = case when public.review_submission_limits.window_started_at <= now() - interval '24 hours' then 1 else public.review_submission_limits.submission_count + 1 end,
        updated_at = now()
  returning submission_count into v_count;
  return v_count <= 5;
end;
$$;
revoke all on function public.consume_review_submission_slot(text) from public, anon, authenticated;
grant execute on function public.consume_review_submission_slot(text) to service_role;
drop policy if exists "active admins can read all customer reviews" on public.customer_reviews;
create policy "active admins can read all customer reviews" on public.customer_reviews for select to authenticated
using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));
drop policy if exists "active admins can moderate customer reviews" on public.customer_reviews;
create policy "active admins can moderate customer reviews" on public.customer_reviews for update to authenticated
using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));
