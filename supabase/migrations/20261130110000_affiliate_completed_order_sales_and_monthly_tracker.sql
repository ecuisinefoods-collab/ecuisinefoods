begin;

-- Record when an order actually enters Completed so affiliate credit belongs
-- to the month in which fulfilment was completed, not the month it was placed.
alter table public.orders
  add column if not exists completed_at timestamptz;

update public.orders
set completed_at = coalesce(updated_at, created_at, clock_timestamp())
where status = 'Completed'
  and completed_at is null;

create or replace function private.set_order_completed_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status = 'Completed' then
    if tg_op = 'INSERT' then
      new.completed_at := coalesce(new.completed_at, clock_timestamp());
    elsif old.status is distinct from 'Completed' then
      new.completed_at := clock_timestamp();
    else
      new.completed_at := coalesce(new.completed_at, old.completed_at, clock_timestamp());
    end if;
  else
    new.completed_at := null;
  end if;

  return new;
end;
$function$;

revoke all on function private.set_order_completed_at() from public, anon, authenticated;

drop trigger if exists orders_record_completed_at on public.orders;
create trigger orders_record_completed_at
before insert or update of status on public.orders
for each row
execute function private.set_order_completed_at();

create index if not exists orders_completed_at_idx
  on public.orders(completed_at)
  where status = 'Completed';

-- The member and manager period leaderboards share this private calculation.
-- Customer-link orders are credited automatically when Completed. Reseller
-- form submissions remain separate and count only after owner approval/payment.
create or replace function private.get_affiliate_program_period_leaderboard_data(
  p_period_start date,
  p_period_end date
)
returns table(
  rank_position bigint,
  member_id uuid,
  affiliate_code text,
  display_name text,
  member_status text,
  level text,
  activity_count bigint,
  recruitment_referrals bigint,
  approved_sales_count bigint,
  approved_sales_amount numeric,
  approved_units bigint,
  target_assigned boolean,
  target_achieved boolean,
  points_total numeric,
  social_points bigint,
  whatsapp_points bigint,
  community_points bigint,
  referral_points bigint,
  sale_points numeric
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
  v_sale numeric;
begin
  if p_period_start is null or p_period_end is null or p_period_end < p_period_start then
    raise exception 'Choose a valid reporting period.';
  end if;

  select ps.points_config into v_settings
  from public.affiliate_program_portal_settings ps
  where ps.id = 'default';

  v_social := greatest(0, coalesce(nullif(v_settings->>'social_media_engagement','')::integer, 1));
  v_whatsapp := greatest(0, coalesce(nullif(v_settings->>'whatsapp_status','')::integer, 1));
  v_community := greatest(0, coalesce(nullif(v_settings->>'affiliate_group_participation','')::integer, 1));
  v_referral := greatest(0, coalesce(nullif(v_settings->>'referral','')::integer, 1));
  v_sale := greatest(0, coalesce(nullif(v_settings->>'sale','')::numeric, 3));

  return query
  with manual_sales as (
    select
      s.member_id,
      count(distinct s.id)::bigint as sales_count,
      coalesce(sum(i.quantity * i.unit_selling_price), 0)::numeric(14,2) as sales_amount,
      coalesce(sum(i.quantity), 0)::bigint as units,
      coalesce(sum(
        i.quantity *
        case
          when lower(coalesce(pv.pack_size,'')) like '%kg%'
            then coalesce(nullif(regexp_replace(lower(pv.pack_size),'[^0-9.]','','g'),'' )::numeric,0)
          when lower(coalesce(pv.pack_size,'')) like '%g%'
            then coalesce(nullif(regexp_replace(lower(pv.pack_size),'[^0-9.]','','g'),'' )::numeric,0) / 1000
          else 0
        end
      ), 0)::numeric as total_kg
    from public.affiliate_program_sales s
    left join public.affiliate_program_sale_items i on i.sale_id = s.id
    left join public.product_variants pv on pv.id = i.variant_id
    where s.sale_date >= p_period_start
      and s.sale_date <= p_period_end
      and s.status = 'approved'
      and s.payment_status = 'paid'
    group by s.member_id
  ),
  referred_orders as (
    select
      oa.member_id,
      count(distinct ord.id)::bigint as sales_count,
      coalesce(sum(oi.line_total), 0)::numeric(14,2) as sales_amount,
      coalesce(sum(oi.quantity), 0)::bigint as units,
      coalesce(sum(
        oi.quantity *
        case
          when lower(coalesce(oi.pack_size,'')) like '%kg%'
            then coalesce(nullif(regexp_replace(lower(oi.pack_size),'[^0-9.]','','g'),'' )::numeric,0)
          when lower(coalesce(oi.pack_size,'')) like '%g%'
            then coalesce(nullif(regexp_replace(lower(oi.pack_size),'[^0-9.]','','g'),'' )::numeric,0) / 1000
          else 0
        end
      ), 0)::numeric as total_kg
    from public.affiliate_program_order_attributions oa
    join public.orders ord on ord.order_number = oa.order_number
    left join public.order_items oi on oi.order_id = ord.id
    where ord.status = 'Completed'
      and ord.completed_at >= (p_period_start::timestamp at time zone 'Africa/Lagos')
      and ord.completed_at < ((p_period_end + 1)::timestamp at time zone 'Africa/Lagos')
    group by oa.member_id
  ),
  sales_union as (
    select ms.member_id, ms.sales_count, ms.sales_amount, ms.units, ms.total_kg
    from manual_sales ms
    union all
    select ro.member_id, ro.sales_count, ro.sales_amount, ro.units, ro.total_kg
    from referred_orders ro
  ),
  sales as (
    select
      su.member_id,
      sum(su.sales_count)::bigint as approved_sales_count,
      sum(su.sales_amount)::numeric(14,2) as sales_amount,
      sum(su.units)::bigint as units,
      sum(su.total_kg)::numeric as total_kg
    from sales_union su
    group by su.member_id
  ),
  activities as (
    select
      l.member_id,
      count(*)::bigint as activity_count,
      count(*) filter (where l.activity_type='social_media_engagement')::bigint as social_count,
      count(*) filter (where l.activity_type='whatsapp_status')::bigint as whatsapp_count,
      count(*) filter (where l.activity_type='affiliate_group_participation')::bigint as community_count
    from public.affiliate_program_participation_log l
    where l.activity_date >= p_period_start
      and l.activity_date <= p_period_end
      and l.participation_status = 'completed'
    group by l.member_id
  ),
  referrals as (
    select
      r.referrer_member_id as member_id,
      count(*)::bigint as recruitment_referrals
    from public.affiliate_program_recruitment_referrals r
    where r.activated_at >= (p_period_start::timestamp at time zone 'Africa/Lagos')
      and r.activated_at < ((p_period_end + 1)::timestamp at time zone 'Africa/Lagos')
    group by r.referrer_member_id
  ),
  ranked as (
    select
      m.id as member_id,
      m.affiliate_code,
      coalesce(app.full_name,'Affiliate')::text as display_name,
      m.status::text as member_status,
      m.level::text as level,
      coalesce(a.activity_count,0)::bigint as activity_count,
      coalesce(r.recruitment_referrals,0)::bigint as recruitment_referrals,
      coalesce(s.approved_sales_count,0)::bigint as approved_sales_count,
      coalesce(s.sales_amount,0)::numeric(14,2) as sales_amount,
      coalesce(s.units,0)::bigint as units,
      (coalesce(a.social_count,0)::bigint * v_social)::bigint as social_points,
      (coalesce(a.whatsapp_count,0)::bigint * v_whatsapp)::bigint as whatsapp_points,
      (coalesce(a.community_count,0)::bigint * v_community)::bigint as community_points,
      (coalesce(r.recruitment_referrals,0)::bigint * v_referral)::bigint as referral_points,
      (coalesce(s.total_kg,0)::numeric * v_sale)::numeric as sale_points
    from public.affiliate_program_members m
    left join public.affiliate_program_applications app on app.id = m.application_id
    left join sales s on s.member_id = m.id
    left join activities a on a.member_id = m.id
    left join referrals r on r.member_id = m.id
    where m.status = 'active'
  )
  select
    row_number() over (
      order by
        (r.social_points + r.whatsapp_points + r.community_points + r.referral_points + r.sale_points) desc,
        r.sales_amount desc,
        r.units desc,
        r.affiliate_code
    )::bigint,
    r.member_id,
    r.affiliate_code,
    r.display_name,
    r.member_status,
    r.level,
    r.activity_count,
    r.recruitment_referrals,
    r.approved_sales_count,
    r.sales_amount,
    r.units,
    false,
    false,
    (r.social_points + r.whatsapp_points + r.community_points + r.referral_points + r.sale_points)::numeric,
    r.social_points,
    r.whatsapp_points,
    r.community_points,
    r.referral_points,
    r.sale_points
  from ranked r
  order by
    (r.social_points + r.whatsapp_points + r.community_points + r.referral_points + r.sale_points) desc,
    r.sales_amount desc,
    r.units desc,
    r.affiliate_code;
end;
$function$;

revoke all on function private.get_affiliate_program_period_leaderboard_data(date,date) from public, anon, authenticated;

commit;
