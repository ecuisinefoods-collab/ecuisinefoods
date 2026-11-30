alter table public.affiliate_program_applications
  add column if not exists referred_by_code text;

create table if not exists public.affiliate_program_recruitment_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_member_id uuid not null references public.affiliate_program_members(id) on delete restrict,
  referred_application_id uuid not null unique references public.affiliate_program_applications(id) on delete restrict,
  referred_member_id uuid not null unique references public.affiliate_program_members(id) on delete restrict,
  activated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint affiliate_program_recruitment_referrals_not_self
    check (referrer_member_id <> referred_member_id)
);

create index if not exists affiliate_program_recruitment_referrals_referrer_month_idx
  on public.affiliate_program_recruitment_referrals(referrer_member_id, activated_at);

alter table public.affiliate_program_recruitment_referrals enable row level security;
revoke all on public.affiliate_program_recruitment_referrals from anon, authenticated;

create or replace function public.affiliate_program_activate_application(
  p_application_id uuid,
  p_affiliate_code text,
  p_programme_start_date date
)
returns uuid
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_application public.affiliate_program_applications%rowtype;
  v_auth_user_id uuid;
  v_member_id uuid;
  v_referrer_member_id uuid;
  v_code text;
  v_referral_code text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.admin_profiles a
    where a.user_id = auth.uid() and a.role = 'owner' and a.is_active = true
  ) then
    raise exception 'Only the active account owner can activate affiliates.';
  end if;

  v_code := upper(trim(p_affiliate_code));
  if v_code !~ '^[A-Z0-9-]{4,24}$' then
    raise exception 'Affiliate code must be 4 to 24 letters, numbers or hyphens.';
  end if;
  if p_programme_start_date is null or p_programme_start_date > current_date then
    raise exception 'Enter a valid programme start date.';
  end if;

  select * into v_application
  from public.affiliate_program_applications
  where id = p_application_id
  for update;

  if not found or v_application.status <> 'approved' then
    raise exception 'Approve the application before activating the affiliate.';
  end if;
  if v_application.responsibilities_accepted is distinct from true
    or v_application.responsibilities_version is null
    or v_application.responsibilities_accepted_at is null then
    raise exception 'The applicant must submit the current Affiliate Responsibilities & Commitment before activation.';
  end if;

  select id into v_auth_user_id
  from auth.users
  where lower(email) = lower(v_application.email)
    and email_confirmed_at is not null
  limit 1;

  if v_auth_user_id is null then
    raise exception 'No confirmed sign-in account exists for this applicant. Invite them through Supabase Auth and ask them to accept the invitation first.';
  end if;

  if exists (select 1 from public.affiliate_program_members where user_id = v_auth_user_id)
    or exists (select 1 from public.affiliate_program_members where application_id = p_application_id) then
    raise exception 'This application or user already has an affiliate membership.';
  end if;

  insert into public.affiliate_program_members (
    user_id, application_id, affiliate_code, affiliate_model, level,
    status, programme_start_date, created_by
  ) values (
    v_auth_user_id, p_application_id, v_code, v_application.requested_model,
    'beginner', 'active', p_programme_start_date, auth.uid()
  ) returning id into v_member_id;

  v_referral_code := upper(trim(coalesce(v_application.referred_by_code, '')));
  if v_referral_code <> '' then
    select m.id into v_referrer_member_id
    from public.affiliate_program_members m
    where upper(m.affiliate_code) = v_referral_code
      and m.status = 'active'
      and m.id <> v_member_id
    limit 1;

    if v_referrer_member_id is not null then
      insert into public.affiliate_program_recruitment_referrals (
        referrer_member_id, referred_application_id, referred_member_id
      ) values (
        v_referrer_member_id, p_application_id, v_member_id
      )
      on conflict do nothing;
    end if;
  end if;

  insert into public.affiliate_program_audit_log (
    actor_user_id, entity_type, entity_id, action, after_data
  ) values (
    auth.uid(), 'affiliate_member', v_member_id, 'activated',
    jsonb_build_object(
      'application_id',p_application_id,'user_id',v_auth_user_id,
      'affiliate_code',v_code,'affiliate_model',v_application.requested_model,
      'programme_start_date',p_programme_start_date,
      'responsibilities_version',v_application.responsibilities_version,
      'responsibilities_accepted_at',v_application.responsibilities_accepted_at,
      'referred_by_code',nullif(v_referral_code,''),
      'recruitment_referral_credited',v_referrer_member_id is not null
    )
  );

  return v_member_id;
end;
$function$;

create or replace function public.get_affiliate_program_own_recruitment_referrals()
returns table(referral_count bigint)
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_member_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in is required.';
  end if;

  select m.id into v_member_id
  from public.affiliate_program_members m
  where m.user_id = auth.uid() and m.status = 'active'
  limit 1;

  if v_member_id is null then
    raise exception 'An active affiliate account is required.';
  end if;

  return query
  select count(*)::bigint
  from public.affiliate_program_recruitment_referrals r
  where r.referrer_member_id = v_member_id;
end;
$function$;

revoke all on function public.get_affiliate_program_own_recruitment_referrals() from public;
grant execute on function public.get_affiliate_program_own_recruitment_referrals() to authenticated;

drop function if exists public.get_affiliate_program_points_leaderboard(date);
create function public.get_affiliate_program_points_leaderboard(
  p_period_month date default date_trunc('month', current_date)::date
)
returns table(
  rank_position bigint,
  affiliate_code text,
  display_name text,
  level text,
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
set search_path to ''
as $function$
declare
  v_settings jsonb;
  v_social integer;
  v_whatsapp integer;
  v_community integer;
  v_referral integer;
  v_sale numeric;
begin
  if auth.uid() is null or not exists (
    select 1 from public.affiliate_program_members m
    where m.user_id = auth.uid() and m.status = 'active'
  ) then
    raise exception 'An active affiliate account is required to view the leaderboard.';
  end if;
  if p_period_month is null or extract(day from p_period_month) <> 1 then
    raise exception 'Choose the first day of a calendar month.';
  end if;

  select points_config into v_settings
  from public.affiliate_program_portal_settings where id = 'default';

  v_social := greatest(0,coalesce((v_settings->>'social_media_engagement')::integer,1));
  v_whatsapp := greatest(0,coalesce((v_settings->>'whatsapp_status')::integer,1));
  v_community := greatest(0,coalesce((v_settings->>'affiliate_group_participation')::integer,1));
  v_referral := greatest(0,coalesce((v_settings->>'referral')::integer,1));
  v_sale := greatest(0,coalesce((v_settings->>'sale')::numeric,3));

  return query
  with sales as (
    select s.member_id,
      count(distinct s.id)::bigint sale_count,
      coalesce(sum(i.quantity * i.unit_selling_price),0)::numeric(14,2) sales_amount,
      coalesce(sum(i.quantity),0)::bigint units,
      coalesce(sum(
        i.quantity *
        case
          when lower(coalesce(pv.pack_size,'')) like '%kg%'
            then coalesce(nullif(regexp_replace(lower(pv.pack_size),'[^0-9.]','','g'),'' )::numeric,0)
          when lower(coalesce(pv.pack_size,'')) like '%g%'
            then coalesce(nullif(regexp_replace(lower(pv.pack_size),'[^0-9.]','','g'),'' )::numeric,0) / 1000
          else 0
        end
      ),0)::numeric total_kg
    from public.affiliate_program_sales s
    left join public.affiliate_program_sale_items i on i.sale_id=s.id
    left join public.product_variants pv on pv.id=i.variant_id
    where s.sale_date >= p_period_month
      and s.sale_date < (p_period_month + interval '1 month')::date
      and s.status='approved' and s.payment_status='paid'
    group by s.member_id
  ),
  activity as (
    select l.member_id,
      count(*) filter(where l.activity_type='social_media_engagement')::bigint social_count,
      count(*) filter(where l.activity_type='whatsapp_status')::bigint whatsapp_count,
      count(*) filter(where l.activity_type='affiliate_group_participation')::bigint community_count
    from public.affiliate_program_participation_log l
    where l.activity_date >= p_period_month
      and l.activity_date < (p_period_month + interval '1 month')::date
      and l.participation_status='completed'
    group by l.member_id
  ),
  referrals as (
    select r.referrer_member_id member_id, count(*)::bigint referral_count
    from public.affiliate_program_recruitment_referrals r
    where r.activated_at >= (p_period_month::timestamp at time zone 'Africa/Lagos')
      and r.activated_at < ((p_period_month + interval '1 month')::timestamp at time zone 'Africa/Lagos')
    group by r.referrer_member_id
  ),
  ranked as (
    select m.id,m.affiliate_code,coalesce(app.full_name,'Affiliate')::text display_name,m.level,
      coalesce(s.sales_amount,0)::numeric(14,2) sales_amount,
      coalesce(s.units,0)::bigint units,
      (target.id is not null) target_assigned,
      case when target.id is null then false else
        (target.target_sales_amount is null or target.target_sales_amount=0 or coalesce(s.sales_amount,0)>=target.target_sales_amount)
        and (target.target_units is null or target.target_units=0 or coalesce(s.units,0)>=target.target_units)
      end target_achieved,
      coalesce(a.social_count,0)::bigint * v_social social_points,
      coalesce(a.whatsapp_count,0)::bigint * v_whatsapp whatsapp_points,
      coalesce(a.community_count,0)::bigint * v_community community_points,
      coalesce(r.referral_count,0)::bigint * v_referral referral_points,
      coalesce(s.sale_count,0)::bigint sale_count,
      coalesce(s.total_kg,0)::numeric * v_sale sale_points
    from public.affiliate_program_members m
    left join public.affiliate_program_applications app on app.id=m.application_id
    left join sales s on s.member_id=m.id
    left join activity a on a.member_id=m.id
    left join referrals r on r.member_id=m.id
    left join public.affiliate_program_monthly_targets target
      on target.member_id=m.id and target.period_month=p_period_month
    where m.status='active'
  )
  select row_number() over(order by
      (r.social_points+r.whatsapp_points+r.community_points+r.referral_points+r.sale_points) desc,
      r.sales_amount desc,r.units desc,r.affiliate_code),
    r.affiliate_code,r.display_name,r.level,r.sales_amount,r.units,
    r.target_assigned,r.target_achieved,
    (r.social_points+r.whatsapp_points+r.community_points+r.referral_points+r.sale_points)::numeric,
    r.social_points,r.whatsapp_points,r.community_points,r.referral_points,r.sale_points
  from ranked r
  order by (r.social_points+r.whatsapp_points+r.community_points+r.referral_points+r.sale_points) desc,
    r.sales_amount desc,r.units desc,r.affiliate_code;
end;
$function$;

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
  engagement_count bigint,
  referral_count bigint,
  approved_sales_count bigint,
  points_total numeric
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_settings jsonb;
  v_social integer;
  v_whatsapp integer;
  v_community integer;
  v_referral integer;
  v_sale numeric;
begin
  if auth.uid() is null or not private.has_admin_role(array['owner','affiliate_manager']) then
    raise exception 'Only the owner or assigned Affiliate Sales & Growth Manager may view this leaderboard.';
  end if;
  if p_period_month is null or extract(day from p_period_month) <> 1 then
    raise exception 'Choose the first day of a calendar month.';
  end if;

  select ps.points_config into v_settings
  from public.affiliate_program_portal_settings ps where ps.id='default';

  v_social := greatest(0,coalesce(nullif(v_settings->>'social_media_engagement','')::integer,1));
  v_whatsapp := greatest(0,coalesce(nullif(v_settings->>'whatsapp_status','')::integer,1));
  v_community := greatest(0,coalesce(nullif(v_settings->>'affiliate_group_participation','')::integer,1));
  v_referral := greatest(0,coalesce(nullif(v_settings->>'referral','')::integer,1));
  v_sale := greatest(0,coalesce(nullif(v_settings->>'sale','')::numeric,3));

  return query
  with sales as (
    select s.member_id,count(distinct s.id)::bigint approved_sales_count,
      coalesce(sum(
        i.quantity *
        case
          when lower(coalesce(pv.pack_size,'')) like '%kg%'
            then coalesce(nullif(regexp_replace(lower(pv.pack_size),'[^0-9.]','','g'),'' )::numeric,0)
          when lower(coalesce(pv.pack_size,'')) like '%g%'
            then coalesce(nullif(regexp_replace(lower(pv.pack_size),'[^0-9.]','','g'),'' )::numeric,0) / 1000
          else 0
        end
      ),0)::numeric total_kg
    from public.affiliate_program_sales s
    left join public.affiliate_program_sale_items i on i.sale_id=s.id
    left join public.product_variants pv on pv.id=i.variant_id
    where s.sale_date >= p_period_month
      and s.sale_date < (p_period_month + interval '1 month')::date
      and s.status='approved' and s.payment_status='paid'
    group by s.member_id
  ),
  activities as (
    select l.member_id,
      count(*) filter(where l.activity_type='social_media_engagement')::bigint social_count,
      count(*) filter(where l.activity_type='whatsapp_status')::bigint whatsapp_count,
      count(*) filter(where l.activity_type='affiliate_group_participation')::bigint community_count
    from public.affiliate_program_participation_log l
    where l.activity_date >= p_period_month
      and l.activity_date < (p_period_month + interval '1 month')::date
      and l.participation_status='completed'
    group by l.member_id
  ),
  referrals as (
    select r.referrer_member_id member_id,count(*)::bigint successful_referrals
    from public.affiliate_program_recruitment_referrals r
    where r.activated_at >= (p_period_month::timestamp at time zone 'Africa/Lagos')
      and r.activated_at < ((p_period_month + interval '1 month')::timestamp at time zone 'Africa/Lagos')
    group by r.referrer_member_id
  ),
  ranked as (
    select m.id member_id,m.affiliate_code,
      coalesce(app.full_name,'Affiliate')::text display_name,m.status::text member_status,
      (coalesce(a.social_count,0)+coalesce(a.whatsapp_count,0)+coalesce(a.community_count,0))::bigint engagement_count,
      coalesce(r.successful_referrals,0)::bigint referral_count,
      coalesce(s.approved_sales_count,0)::bigint approved_sales_count,
      (coalesce(a.social_count,0)::numeric*v_social
       + coalesce(a.whatsapp_count,0)::numeric*v_whatsapp
       + coalesce(a.community_count,0)::numeric*v_community
       + coalesce(r.successful_referrals,0)::numeric*v_referral
       + coalesce(s.total_kg,0)::numeric*v_sale)::numeric points_total
    from public.affiliate_program_members m
    left join public.affiliate_program_applications app on app.id=m.application_id
    left join sales s on s.member_id=m.id
    left join activities a on a.member_id=m.id
    left join referrals r on r.member_id=m.id
    where m.status='active'
  )
  select row_number() over(order by r.points_total desc,r.approved_sales_count desc,r.referral_count desc,r.affiliate_code),
    r.member_id,r.affiliate_code,r.display_name,r.member_status,
    r.engagement_count,r.referral_count,r.approved_sales_count,r.points_total
  from ranked r
  order by r.points_total desc,r.approved_sales_count desc,r.referral_count desc,r.affiliate_code;
end;
$function$;

revoke all on function public.get_affiliate_program_points_leaderboard(date) from public;
grant execute on function public.get_affiliate_program_points_leaderboard(date) to authenticated;
revoke all on function public.get_affiliate_program_manager_points_leaderboard(date) from public;
grant execute on function public.get_affiliate_program_manager_points_leaderboard(date) to authenticated;
