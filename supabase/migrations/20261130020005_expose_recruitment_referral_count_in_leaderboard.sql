drop function if exists public.get_affiliate_program_points_leaderboard(date);
drop function if exists public.get_affiliate_program_points_leaderboard(date);
create function public.get_affiliate_program_points_leaderboard(p_period_month date default date_trunc('month',current_date)::date)
returns table(rank_position bigint,affiliate_code text,display_name text,level text,approved_sales_amount numeric,approved_units bigint,target_assigned boolean,target_achieved boolean,points_total numeric,social_points bigint,whatsapp_points bigint,community_points bigint,referral_points bigint,recruitment_referrals bigint,sale_points numeric)
language plpgsql stable security definer set search_path to ''
as $function$
declare v_settings jsonb; v_social integer; v_whatsapp integer; v_community integer; v_referral integer; v_sale numeric;
begin
 if auth.uid() is null or not exists(select 1 from public.affiliate_program_members m where m.user_id=auth.uid() and m.status='active') then raise exception 'An active affiliate account is required to view the leaderboard.'; end if;
 if p_period_month is null or extract(day from p_period_month)<>1 then raise exception 'Choose the first day of a calendar month.'; end if;
 select points_config into v_settings from public.affiliate_program_portal_settings where id='default';
 v_social:=greatest(0,coalesce((v_settings->>'social_media_engagement')::integer,1));
 v_whatsapp:=greatest(0,coalesce((v_settings->>'whatsapp_status')::integer,1));
 v_community:=greatest(0,coalesce((v_settings->>'affiliate_group_participation')::integer,1));
 v_referral:=greatest(0,coalesce((v_settings->>'referral')::integer,1));
 v_sale:=greatest(0,coalesce((v_settings->>'sale')::numeric,3));
 return query
 with manual_sales as (
  select s.member_id,count(distinct s.id)::bigint sale_count,
   coalesce(sum(i.quantity*i.unit_selling_price),0)::numeric(14,2) sales_amount,
   coalesce(sum(i.quantity),0)::bigint units,
   coalesce(sum(i.quantity*case
    when lower(coalesce(pv.pack_size,'')) like '%kg%' then coalesce(nullif(regexp_replace(lower(pv.pack_size),'[^0-9.]','','g'),'' )::numeric,0)
    when lower(coalesce(pv.pack_size,'')) like '%g%' then coalesce(nullif(regexp_replace(lower(pv.pack_size),'[^0-9.]','','g'),'' )::numeric,0)/1000
    else 0 end),0)::numeric total_kg
  from public.affiliate_program_sales s
  left join public.affiliate_program_sale_items i on i.sale_id=s.id
  left join public.product_variants pv on pv.id=i.variant_id
  where s.sale_date>=p_period_month and s.sale_date<(p_period_month+interval '1 month')::date and s.status='approved' and s.payment_status='paid'
  group by s.member_id
 ),
 online_sales as (
  select oa.member_id,count(distinct ord.id)::bigint sale_count,
   coalesce(sum(oi.line_total),0)::numeric(14,2) sales_amount,
   coalesce(sum(oi.quantity),0)::bigint units,
   coalesce(sum(oi.quantity*case
    when lower(coalesce(oi.pack_size,'')) like '%kg%' then coalesce(nullif(regexp_replace(lower(oi.pack_size),'[^0-9.]','','g'),'' )::numeric,0)
    when lower(coalesce(oi.pack_size,'')) like '%g%' then coalesce(nullif(regexp_replace(lower(oi.pack_size),'[^0-9.]','','g'),'' )::numeric,0)/1000
    else 0 end),0)::numeric total_kg
  from public.affiliate_program_order_attributions oa
  join public.orders ord on ord.order_number=oa.order_number
  join public.order_items oi on oi.order_id=ord.id
  where ord.status='Completed' and lower(coalesce(ord.payment_status,''))='paid'
   and ord.created_at >= (p_period_month::timestamp at time zone 'Africa/Lagos')
   and ord.created_at < ((p_period_month+interval '1 month')::timestamp at time zone 'Africa/Lagos')
  group by oa.member_id
 ),
 sales as (
  select coalesce(m.member_id,o.member_id) member_id,
   coalesce(m.sale_count,0)+coalesce(o.sale_count,0) sale_count,
   coalesce(m.sales_amount,0)+coalesce(o.sales_amount,0) sales_amount,
   coalesce(m.units,0)+coalesce(o.units,0) units,
   coalesce(m.total_kg,0)+coalesce(o.total_kg,0) total_kg
  from manual_sales m full outer join online_sales o on o.member_id=m.member_id
 ),
 activity as (
  select l.member_id,count(*) filter(where l.activity_type='social_media_engagement')::bigint social_count,
   count(*) filter(where l.activity_type='whatsapp_status')::bigint whatsapp_count,
   count(*) filter(where l.activity_type='affiliate_group_participation')::bigint community_count
  from public.affiliate_program_participation_log l
  where l.activity_date>=p_period_month and l.activity_date<(p_period_month+interval '1 month')::date and l.participation_status='completed'
  group by l.member_id
 ),
 referrals as (
  select r.referrer_member_id member_id,count(*)::bigint referral_count from public.affiliate_program_recruitment_referrals r
  where r.activated_at>=(p_period_month::timestamp at time zone 'Africa/Lagos')
   and r.activated_at<((p_period_month+interval '1 month')::timestamp at time zone 'Africa/Lagos')
  group by r.referrer_member_id
 ),
 ranked as (
  select m.id,m.affiliate_code,coalesce(app.full_name,'Affiliate')::text display_name,m.level,
   coalesce(s.sales_amount,0)::numeric(14,2) sales_amount,coalesce(s.units,0)::bigint units,
   (target.id is not null) target_assigned,
   case when target.id is null then false else
    (target.target_sales_amount is null or target.target_sales_amount=0 or coalesce(s.sales_amount,0)>=target.target_sales_amount)
    and (target.target_units is null or target.target_units=0 or coalesce(s.units,0)>=target.target_units) end target_achieved,
   coalesce(a.social_count,0)::bigint*v_social social_points,
   coalesce(a.whatsapp_count,0)::bigint*v_whatsapp whatsapp_points,
   coalesce(a.community_count,0)::bigint*v_community community_points,
   coalesce(r.referral_count,0)::bigint*v_referral referral_points,
   coalesce(r.referral_count,0)::bigint recruitment_referrals,
   coalesce(s.total_kg,0)::numeric*v_sale sale_points
  from public.affiliate_program_members m
  left join public.affiliate_program_applications app on app.id=m.application_id
  left join sales s on s.member_id=m.id left join activity a on a.member_id=m.id left join referrals r on r.member_id=m.id
  left join public.affiliate_program_monthly_targets target on target.member_id=m.id and target.period_month=p_period_month
  where m.status='active'
 )
 select row_number() over(order by (r.social_points+r.whatsapp_points+r.community_points+r.referral_points+r.sale_points) desc,r.sales_amount desc,r.units desc,r.affiliate_code),
  r.affiliate_code,r.display_name,r.level,r.sales_amount,r.units,r.target_assigned,r.target_achieved,
  (r.social_points+r.whatsapp_points+r.community_points+r.referral_points+r.sale_points)::numeric,
  r.social_points,r.whatsapp_points,r.community_points,r.referral_points,r.recruitment_referrals,r.sale_points
 from ranked r order by (r.social_points+r.whatsapp_points+r.community_points+r.referral_points+r.sale_points) desc,r.sales_amount desc,r.units desc,r.affiliate_code;
end;
$function$;
revoke all on function public.get_affiliate_program_points_leaderboard(date) from public;
revoke execute on function public.get_affiliate_program_points_leaderboard(date) from anon;
grant execute on function public.get_affiliate_program_points_leaderboard(date) to authenticated;

drop function if exists public.get_affiliate_program_manager_points_leaderboard(date);
create function public.get_affiliate_program_manager_points_leaderboard(p_period_month date default date_trunc('month',now() at time zone 'Africa/Lagos')::date)
returns table(rank_position bigint,member_id uuid,affiliate_code text,display_name text,member_status text,engagement_count bigint,referral_count bigint,approved_sales_count bigint,points_total numeric)
language plpgsql stable security definer set search_path to ''
as $function$
declare v_settings jsonb; v_social integer; v_whatsapp integer; v_community integer; v_referral integer; v_sale numeric;
begin
 if auth.uid() is null or not private.has_admin_role(array['owner','affiliate_manager']) then raise exception 'Only the owner or assigned Affiliate Sales & Growth Manager may view this leaderboard.'; end if;
 if p_period_month is null or extract(day from p_period_month)<>1 then raise exception 'Choose the first day of a calendar month.'; end if;
 select ps.points_config into v_settings from public.affiliate_program_portal_settings ps where ps.id='default';
 v_social:=greatest(0,coalesce(nullif(v_settings->>'social_media_engagement','')::integer,1));
 v_whatsapp:=greatest(0,coalesce(nullif(v_settings->>'whatsapp_status','')::integer,1));
 v_community:=greatest(0,coalesce(nullif(v_settings->>'affiliate_group_participation','')::integer,1));
 v_referral:=greatest(0,coalesce(nullif(v_settings->>'referral','')::integer,1));
 v_sale:=greatest(0,coalesce(nullif(v_settings->>'sale','')::numeric,3));
 return query
 with manual_sales as (
  select s.member_id,count(distinct s.id)::bigint approved_sales_count,
   coalesce(sum(i.quantity*case
    when lower(coalesce(pv.pack_size,'')) like '%kg%' then coalesce(nullif(regexp_replace(lower(pv.pack_size),'[^0-9.]','','g'),'' )::numeric,0)
    when lower(coalesce(pv.pack_size,'')) like '%g%' then coalesce(nullif(regexp_replace(lower(pv.pack_size),'[^0-9.]','','g'),'' )::numeric,0)/1000
    else 0 end),0)::numeric total_kg
  from public.affiliate_program_sales s
  left join public.affiliate_program_sale_items i on i.sale_id=s.id
  left join public.product_variants pv on pv.id=i.variant_id
  where s.sale_date>=p_period_month and s.sale_date<(p_period_month+interval '1 month')::date and s.status='approved' and s.payment_status='paid'
  group by s.member_id
 ),
 online_sales as (
  select oa.member_id,count(distinct ord.id)::bigint approved_sales_count,
   coalesce(sum(oi.quantity*case
    when lower(coalesce(oi.pack_size,'')) like '%kg%' then coalesce(nullif(regexp_replace(lower(oi.pack_size),'[^0-9.]','','g'),'' )::numeric,0)
    when lower(coalesce(oi.pack_size,'')) like '%g%' then coalesce(nullif(regexp_replace(lower(oi.pack_size),'[^0-9.]','','g'),'' )::numeric,0)/1000
    else 0 end),0)::numeric total_kg
  from public.affiliate_program_order_attributions oa
  join public.orders ord on ord.order_number=oa.order_number
  join public.order_items oi on oi.order_id=ord.id
  where ord.status='Completed' and lower(coalesce(ord.payment_status,''))='paid'
   and ord.created_at >= (p_period_month::timestamp at time zone 'Africa/Lagos')
   and ord.created_at < ((p_period_month+interval '1 month')::timestamp at time zone 'Africa/Lagos')
  group by oa.member_id
 ),
 sales as (
  select coalesce(m.member_id,o.member_id) member_id,
   coalesce(m.approved_sales_count,0)+coalesce(o.approved_sales_count,0) approved_sales_count,
   coalesce(m.total_kg,0)+coalesce(o.total_kg,0) total_kg
  from manual_sales m full outer join online_sales o on o.member_id=m.member_id
 ),
 activities as (
  select l.member_id,count(*) filter(where l.activity_type='social_media_engagement')::bigint social_count,
   count(*) filter(where l.activity_type='whatsapp_status')::bigint whatsapp_count,
   count(*) filter(where l.activity_type='affiliate_group_participation')::bigint community_count
  from public.affiliate_program_participation_log l
  where l.activity_date>=p_period_month and l.activity_date<(p_period_month+interval '1 month')::date and l.participation_status='completed'
  group by l.member_id
 ),
 referrals as (
  select r.referrer_member_id member_id,count(*)::bigint referral_count from public.affiliate_program_recruitment_referrals r
  where r.activated_at>=(p_period_month::timestamp at time zone 'Africa/Lagos')
   and r.activated_at<((p_period_month+interval '1 month')::timestamp at time zone 'Africa/Lagos')
  group by r.referrer_member_id
 ),
 ranked as (
  select m.id member_id,m.affiliate_code,coalesce(app.full_name,'Affiliate')::text display_name,m.status::text member_status,
   (coalesce(a.social_count,0)+coalesce(a.whatsapp_count,0)+coalesce(a.community_count,0))::bigint engagement_count,
   coalesce(r.referral_count,0)::bigint referral_count,coalesce(s.approved_sales_count,0)::bigint approved_sales_count,
   (coalesce(a.social_count,0)::numeric*v_social+coalesce(a.whatsapp_count,0)::numeric*v_whatsapp+
    coalesce(a.community_count,0)::numeric*v_community+coalesce(r.referral_count,0)::numeric*v_referral+
    coalesce(s.total_kg,0)::numeric*v_sale)::numeric points_total
  from public.affiliate_program_members m
  left join public.affiliate_program_applications app on app.id=m.application_id
  left join sales s on s.member_id=m.id left join activities a on a.member_id=m.id left join referrals r on r.member_id=m.id
  where m.status='active'
 )
 select row_number() over(order by r.points_total desc,r.approved_sales_count desc,r.referral_count desc,r.affiliate_code),
  r.member_id,r.affiliate_code,r.display_name,r.member_status,r.engagement_count,r.referral_count,r.approved_sales_count,r.points_total
 from ranked r order by r.points_total desc,r.approved_sales_count desc,r.referral_count desc,r.affiliate_code;
end;
$function$;
revoke all on function public.get_affiliate_program_manager_points_leaderboard(date) from public;
revoke execute on function public.get_affiliate_program_manager_points_leaderboard(date) from anon;
grant execute on function public.get_affiliate_program_manager_points_leaderboard(date) to authenticated;