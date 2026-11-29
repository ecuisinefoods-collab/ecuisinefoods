-- Affiliate engagement scoring and owner-managed community links.
begin;
create table if not exists public.affiliate_program_portal_settings (
  id text primary key default 'default' check (id = 'default'),
  community_links jsonb not null default '[]'::jsonb check (jsonb_typeof(community_links) = 'array'),
  points_config jsonb not null default '{"social_media_engagement":0,"whatsapp_status":0,"affiliate_group_participation":0,"referral":0,"sale":0}'::jsonb check (jsonb_typeof(points_config) = 'object'),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
insert into public.affiliate_program_portal_settings(id) values ('default') on conflict (id) do nothing;
alter table public.affiliate_program_portal_settings enable row level security;
grant select, insert, update on public.affiliate_program_portal_settings to authenticated;
drop policy if exists affiliate_program_portal_settings_active_read on public.affiliate_program_portal_settings;
create policy affiliate_program_portal_settings_active_read on public.affiliate_program_portal_settings for select to authenticated
using (exists (select 1 from public.affiliate_program_members m where m.user_id=(select auth.uid()) and m.status='active') or private.has_admin_role(array['owner']));
drop policy if exists affiliate_program_portal_settings_owner_insert on public.affiliate_program_portal_settings;
create policy affiliate_program_portal_settings_owner_insert on public.affiliate_program_portal_settings for insert to authenticated with check (private.has_admin_role(array['owner']));
drop policy if exists affiliate_program_portal_settings_owner_update on public.affiliate_program_portal_settings;
create policy affiliate_program_portal_settings_owner_update on public.affiliate_program_portal_settings for update to authenticated using (private.has_admin_role(array['owner'])) with check (private.has_admin_role(array['owner']));
create or replace function public.get_affiliate_program_points_leaderboard(p_period_month date default date_trunc('month',current_date)::date)
returns table(rank_position bigint,affiliate_code text,display_name text,level text,approved_sales_amount numeric,approved_units bigint,target_assigned boolean,target_achieved boolean,points_total bigint,social_points bigint,whatsapp_points bigint,community_points bigint,referral_points bigint,sale_points bigint)
language plpgsql stable security definer set search_path=''
as $$
declare v_settings jsonb; v_social integer; v_whatsapp integer; v_community integer; v_referral integer; v_sale integer;
begin
 if auth.uid() is null or not exists(select 1 from public.affiliate_program_members m where m.user_id=auth.uid() and m.status='active') then raise exception 'An active affiliate account is required to view the leaderboard.'; end if;
 if p_period_month is null or extract(day from p_period_month)<>1 then raise exception 'Choose the first day of a calendar month.'; end if;
 select points_config into v_settings from public.affiliate_program_portal_settings where id='default';
 v_social:=greatest(0,coalesce((v_settings->>'social_media_engagement')::integer,0));
 v_whatsapp:=greatest(0,coalesce((v_settings->>'whatsapp_status')::integer,0));
 v_community:=greatest(0,coalesce((v_settings->>'affiliate_group_participation')::integer,0));
 v_referral:=greatest(0,coalesce((v_settings->>'referral')::integer,0));
 v_sale:=greatest(0,coalesce((v_settings->>'sale')::integer,0));
 return query
 with sales as (
  select s.member_id,count(distinct s.id)::bigint sale_count,coalesce(sum(i.quantity*i.unit_selling_price),0)::numeric(14,2) sales_amount,coalesce(sum(i.quantity),0)::bigint units
  from public.affiliate_program_sales s left join public.affiliate_program_sale_items i on i.sale_id=s.id
  where s.sale_date>=p_period_month and s.sale_date<(p_period_month+interval '1 month')::date and s.status='approved' and s.payment_status='paid' group by s.member_id
 ), activity as (
  select l.member_id,count(*) filter(where l.activity_type='social_media_engagement')::bigint social_count,
   count(*) filter(where l.activity_type='whatsapp_status')::bigint whatsapp_count,
   count(*) filter(where l.activity_type='affiliate_group_participation')::bigint community_count
  from public.affiliate_program_participation_log l where l.activity_date>=p_period_month and l.activity_date<(p_period_month+interval '1 month')::date and l.participation_status='completed' group by l.member_id
 ), referrals as (
  select a.member_id,count(distinct a.id)::bigint referral_count from public.affiliate_program_customer_attributions a
  where a.referred_at>=p_period_month::timestamptz and a.referred_at<(p_period_month+interval '1 month')::timestamptz group by a.member_id
 ), ranked as (
  select m.id,m.affiliate_code,coalesce(app.full_name,'Affiliate')::text display_name,m.level,
   coalesce(s.sales_amount,0)::numeric(14,2) sales_amount,coalesce(s.units,0)::bigint units,
   (target.id is not null) target_assigned,
   case when target.id is null then false else (target.target_sales_amount is null or target.target_sales_amount=0 or coalesce(s.sales_amount,0)>=target.target_sales_amount) and (target.target_units is null or target.target_units=0 or coalesce(s.units,0)>=target.target_units) end target_achieved,
   coalesce(a.social_count,0)::bigint*v_social social_points,coalesce(a.whatsapp_count,0)::bigint*v_whatsapp whatsapp_points,
   coalesce(a.community_count,0)::bigint*v_community community_points,coalesce(r.referral_count,0)::bigint*v_referral referral_points,
   coalesce(s.sale_count,0)::bigint*v_sale sale_points
  from public.affiliate_program_members m left join public.affiliate_program_applications app on app.id=m.application_id
  left join sales s on s.member_id=m.id left join activity a on a.member_id=m.id left join referrals r on r.member_id=m.id
  left join public.affiliate_program_monthly_targets target on target.member_id=m.id and target.period_month=p_period_month where m.status='active'
 )
 select row_number() over(order by (r.social_points+r.whatsapp_points+r.community_points+r.referral_points+r.sale_points) desc,r.sales_amount desc,r.units desc,r.affiliate_code),
  r.affiliate_code,r.display_name,r.level,r.sales_amount,r.units,r.target_assigned,r.target_achieved,
  (r.social_points+r.whatsapp_points+r.community_points+r.referral_points+r.sale_points)::bigint,
  r.social_points,r.whatsapp_points,r.community_points,r.referral_points,r.sale_points
 from ranked r order by (r.social_points+r.whatsapp_points+r.community_points+r.referral_points+r.sale_points) desc,r.sales_amount desc,r.units desc,r.affiliate_code limit 20;
end; $$;
revoke all on function public.get_affiliate_program_points_leaderboard(date) from public,anon;
grant execute on function public.get_affiliate_program_points_leaderboard(date) to authenticated;
commit;