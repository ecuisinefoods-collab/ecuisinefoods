begin;

create table if not exists public.affiliate_program_benchmark_periods (
  id uuid primary key default gen_random_uuid(),
  start_date date not null,
  end_date date not null,
  status text not null default 'active' check (status in ('active','archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  reset_note text,
  constraint affiliate_program_benchmark_period_dates check (end_date >= start_date)
);

create unique index if not exists affiliate_program_one_active_benchmark
  on public.affiliate_program_benchmark_periods(status)
  where status = 'active';

create index if not exists affiliate_program_benchmark_history
  on public.affiliate_program_benchmark_periods(start_date desc, created_at desc);

alter table public.affiliate_program_benchmark_periods enable row level security;
revoke all on public.affiliate_program_benchmark_periods from public, anon, authenticated;

insert into public.affiliate_program_benchmark_periods(start_date,end_date,status,reset_note)
select
  date_trunc('quarter', now() at time zone 'Africa/Lagos')::date,
  (date_trunc('quarter', now() at time zone 'Africa/Lagos') + interval '3 months' - interval '1 day')::date,
  'active',
  'Initial three-month benchmark'
where not exists (
  select 1 from public.affiliate_program_benchmark_periods where status='active'
);

-- Private calculation core. It is deliberately not executable through the Data API.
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
  with sales as (
    select
      s.member_id,
      count(distinct s.id)::bigint as approved_sales_count,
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

create or replace function public.get_affiliate_program_period_leaderboard(
  p_period_start date,
  p_period_end date
)
returns table(
  rank_position bigint,
  affiliate_code text,
  display_name text,
  level text,
  activity_count bigint,
  recruitment_referrals bigint,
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
begin
  if auth.uid() is null or not exists (
    select 1 from public.affiliate_program_members m
    where m.user_id = auth.uid() and m.status = 'active'
  ) then
    raise exception 'An active affiliate account is required to view the leaderboard.';
  end if;

  return query
  select
    d.rank_position,
    d.affiliate_code,
    d.display_name,
    d.level,
    d.activity_count,
    d.recruitment_referrals,
    d.approved_sales_amount,
    d.approved_units,
    d.target_assigned,
    d.target_achieved,
    d.points_total,
    d.social_points,
    d.whatsapp_points,
    d.community_points,
    d.referral_points,
    d.sale_points
  from private.get_affiliate_program_period_leaderboard_data(p_period_start,p_period_end) d;
end;
$function$;

revoke all on function public.get_affiliate_program_period_leaderboard(date,date) from public, anon;
grant execute on function public.get_affiliate_program_period_leaderboard(date,date) to authenticated;

drop function if exists public.get_affiliate_program_points_leaderboard(date);
create function public.get_affiliate_program_points_leaderboard(
  p_period_month date default date_trunc('month', current_date)::date
)
returns table(
  rank_position bigint,
  affiliate_code text,
  display_name text,
  level text,
  activity_count bigint,
  recruitment_referrals bigint,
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
begin
  if p_period_month is null or extract(day from p_period_month) <> 1 then
    raise exception 'Choose the first day of a calendar month.';
  end if;

  return query
  select *
  from public.get_affiliate_program_period_leaderboard(
    p_period_month,
    (p_period_month + interval '1 month' - interval '1 day')::date
  );
end;
$function$;

revoke all on function public.get_affiliate_program_points_leaderboard(date) from public, anon;
grant execute on function public.get_affiliate_program_points_leaderboard(date) to authenticated;

create or replace function public.get_affiliate_program_manager_period_leaderboard(
  p_period_start date,
  p_period_end date
)
returns table(
  rank_position bigint,
  member_id uuid,
  affiliate_code text,
  display_name text,
  member_status text,
  activity_count bigint,
  referral_count bigint,
  approved_sales_count bigint,
  points_total numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.has_admin_role(array['owner','affiliate_manager']) then
    raise exception 'Only the owner or assigned Affiliate Sales & Growth Manager may view this leaderboard.';
  end if;

  return query
  select
    d.rank_position,
    d.member_id,
    d.affiliate_code,
    d.display_name,
    d.member_status,
    d.activity_count,
    d.recruitment_referrals,
    d.approved_sales_count,
    d.points_total
  from private.get_affiliate_program_period_leaderboard_data(p_period_start,p_period_end) d;
end;
$function$;

revoke all on function public.get_affiliate_program_manager_period_leaderboard(date,date) from public, anon;
grant execute on function public.get_affiliate_program_manager_period_leaderboard(date,date) to authenticated;

drop function if exists public.get_affiliate_program_manager_points_leaderboard(date);
create function public.get_affiliate_program_manager_points_leaderboard(
  p_period_month date default date_trunc('month', now() at time zone 'Africa/Lagos')::date
)
returns table(
  rank_position bigint,
  member_id uuid,
  affiliate_code text,
  display_name text,
  member_status text,
  activity_count bigint,
  referral_count bigint,
  approved_sales_count bigint,
  points_total numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if p_period_month is null or extract(day from p_period_month) <> 1 then
    raise exception 'Choose the first day of a calendar month.';
  end if;

  return query
  select *
  from public.get_affiliate_program_manager_period_leaderboard(
    p_period_month,
    (p_period_month + interval '1 month' - interval '1 day')::date
  );
end;
$function$;

revoke all on function public.get_affiliate_program_manager_points_leaderboard(date) from public, anon;
grant execute on function public.get_affiliate_program_manager_points_leaderboard(date) to authenticated;

create or replace function public.get_affiliate_program_current_benchmark()
returns table(start_date date, end_date date, created_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_start date;
  v_end date;
begin
  if auth.uid() is null or not (
    exists (
      select 1 from public.affiliate_program_members m
      where m.user_id = auth.uid() and m.status = 'active'
    )
    or private.has_admin_role(array['owner','affiliate_manager'])
  ) then
    raise exception 'An active affiliate or authorised programme manager account is required.';
  end if;

  select p.start_date,p.end_date into v_start,v_end
  from public.affiliate_program_benchmark_periods p
  where p.status='active'
  order by p.created_at desc
  limit 1;

  if v_start is null then
    v_start := date_trunc('quarter', now() at time zone 'Africa/Lagos')::date;
    v_end := (v_start + interval '3 months' - interval '1 day')::date;
    insert into public.affiliate_program_benchmark_periods(start_date,end_date,status,reset_note)
    values(v_start,v_end,'active','Automatically created benchmark');
  end if;

  while v_end < v_today loop
    update public.affiliate_program_benchmark_periods
    set status='archived',archived_at=now()
    where status='active';

    v_start := v_end + 1;
    v_end := (v_start + interval '3 months' - interval '1 day')::date;
    insert into public.affiliate_program_benchmark_periods(start_date,end_date,status,reset_note)
    values(v_start,v_end,'active','Automatically rolled forward after the previous three-month period ended');
  end loop;

  return query
  select p.start_date,p.end_date,p.created_at
  from public.affiliate_program_benchmark_periods p
  where p.status='active'
  order by p.created_at desc
  limit 1;
end;
$function$;

revoke all on function public.get_affiliate_program_current_benchmark() from public, anon;
grant execute on function public.get_affiliate_program_current_benchmark() to authenticated;

create or replace function public.affiliate_program_owner_reset_benchmark(p_reason text)
returns table(start_date date, end_date date, created_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_start date := (now() at time zone 'Africa/Lagos')::date;
  v_end date := (v_start + interval '3 months' - interval '1 day')::date;
begin
  if auth.uid() is null or not private.has_admin_role(array['owner']) then
    raise exception 'Only the account owner can start a new three-month benchmark.';
  end if;
  if nullif(trim(p_reason),'') is null then
    raise exception 'Add a short reason for starting a new benchmark.';
  end if;

  update public.affiliate_program_benchmark_periods
  set status='archived',
      archived_at=now(),
      reset_note=trim(p_reason)
  where status='active';

  insert into public.affiliate_program_benchmark_periods(
    start_date,end_date,status,created_by,reset_note
  )
  values(v_start,v_end,'active',auth.uid(),trim(p_reason));

  return query
  select p.start_date,p.end_date,p.created_at
  from public.affiliate_program_benchmark_periods p
  where p.status='active'
  order by p.created_at desc
  limit 1;
end;
$function$;

revoke all on function public.affiliate_program_owner_reset_benchmark(text) from public, anon;
grant execute on function public.affiliate_program_owner_reset_benchmark(text) to authenticated;

commit;
