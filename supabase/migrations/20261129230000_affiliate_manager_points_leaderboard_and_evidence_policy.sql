
create or replace function public.get_affiliate_program_manager_points_leaderboard(
  p_period_month date default (date_trunc('month', (now() at time zone 'Africa/Lagos'))::date)
)
returns table (
  rank_position bigint,
  member_id uuid,
  affiliate_code text,
  display_name text,
  member_status text,
  engagement_count bigint,
  referral_count bigint,
  approved_sales_count bigint,
  points_total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_settings jsonb;
  v_social integer;
  v_whatsapp integer;
  v_community integer;
  v_referral integer;
  v_sale integer;
begin
  if auth.uid() is null or not private.has_admin_role(array['owner','affiliate_manager']) then
    raise exception 'Only the owner or assigned Affiliate Sales & Growth Manager may view this leaderboard.';
  end if;

  if p_period_month is null or extract(day from p_period_month) <> 1 then
    raise exception 'Choose the first day of a calendar month.';
  end if;

  select ps.points_config into v_settings
  from public.affiliate_program_portal_settings ps
  where ps.id = 'default';

  v_social := greatest(0, coalesce(nullif(v_settings->>'social_media_engagement','')::integer, 1));
  v_whatsapp := greatest(0, coalesce(nullif(v_settings->>'whatsapp_status','')::integer, 1));
  v_community := greatest(0, coalesce(nullif(v_settings->>'affiliate_group_participation','')::integer, 1));
  v_referral := greatest(0, coalesce(nullif(v_settings->>'referral','')::integer, 1));
  v_sale := greatest(0, coalesce(nullif(v_settings->>'sale','')::integer, 3));

  return query
  with sales as (
    select
      s.member_id,
      count(distinct s.id)::bigint as approved_sales_count
    from public.affiliate_program_sales s
    where s.sale_date >= p_period_month
      and s.sale_date < (p_period_month + interval '1 month')::date
      and s.status = 'approved'
      and s.payment_status = 'paid'
    group by s.member_id
  ),
  activities as (
    select
      l.member_id,
      count(*) filter (where l.activity_type = 'social_media_engagement')::bigint as social_count,
      count(*) filter (where l.activity_type = 'whatsapp_status')::bigint as whatsapp_count,
      count(*) filter (where l.activity_type = 'affiliate_group_participation')::bigint as community_count
    from public.affiliate_program_participation_log l
    where l.activity_date >= p_period_month
      and l.activity_date < (p_period_month + interval '1 month')::date
      and l.participation_status = 'completed'
    group by l.member_id
  ),
  referrals as (
    select
      oa.member_id,
      count(distinct ca.id)::bigint as successful_referrals
    from public.affiliate_program_customer_attributions ca
    join public.affiliate_program_order_attributions oa
      on oa.customer_attribution_id = ca.id
    join public.orders ord
      on ord.order_number = oa.order_number
    where ord.status = 'Completed'
      and ord.payment_status = 'paid'
      and ord.created_at >= (p_period_month::timestamp at time zone 'Africa/Lagos')
      and ord.created_at < ((p_period_month + interval '1 month')::timestamp at time zone 'Africa/Lagos')
    group by oa.member_id
  ),
  ranked as (
    select
      m.id as member_id,
      m.affiliate_code,
      coalesce(app.full_name, 'Affiliate')::text as display_name,
      m.status::text as member_status,
      (
        coalesce(a.social_count,0)::bigint
        + coalesce(a.whatsapp_count,0)::bigint
        + coalesce(a.community_count,0)::bigint
      ) as engagement_count,
      coalesce(r.successful_referrals,0)::bigint as referral_count,
      coalesce(s.approved_sales_count,0)::bigint as approved_sales_count,
      (
        coalesce(a.social_count,0)::bigint * v_social
        + coalesce(a.whatsapp_count,0)::bigint * v_whatsapp
        + coalesce(a.community_count,0)::bigint * v_community
        + coalesce(r.successful_referrals,0)::bigint * v_referral
        + coalesce(s.approved_sales_count,0)::bigint * v_sale
      )::bigint as points_total
    from public.affiliate_program_members m
    left join public.affiliate_program_applications app on app.id = m.application_id
    left join sales s on s.member_id = m.id
    left join activities a on a.member_id = m.id
    left join referrals r on r.member_id = m.id
    where m.status = 'active'
  )
  select
    row_number() over (
      order by r.points_total desc, r.approved_sales_count desc, r.referral_count desc, r.affiliate_code
    )::bigint,
    r.member_id,
    r.affiliate_code,
    r.display_name,
    r.member_status,
    r.engagement_count,
    r.referral_count,
    r.approved_sales_count,
    r.points_total
  from ranked r
  order by r.points_total desc, r.approved_sales_count desc, r.referral_count desc, r.affiliate_code;
end;
$function$;

revoke all on function public.get_affiliate_program_manager_points_leaderboard(date) from public, anon;
grant execute on function public.get_affiliate_program_manager_points_leaderboard(date) to authenticated;

drop policy if exists affiliate_program_participation_manager_insert on public.affiliate_program_participation_log;
create policy affiliate_program_participation_manager_insert
on public.affiliate_program_participation_log
for insert
to authenticated
with check (
  recorded_by = (select auth.uid())
  and (
    participation_status <> 'completed'
    or nullif(btrim(evidence_reference), '') is not null
  )
  and exists (
    select 1
    from public.admin_profiles a
    where a.user_id = (select auth.uid())
      and a.is_active = true
      and a.role = any (array['owner','affiliate_manager']::text[])
  )
);

comment on function public.get_affiliate_program_manager_points_leaderboard(date)
is 'Owner and affiliate-manager-only monthly view of affiliate engagement, successful referrals, approved paid sales and points; excludes payout and customer personal data.';
