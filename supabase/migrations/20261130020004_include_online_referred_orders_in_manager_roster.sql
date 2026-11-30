create or replace function public.get_affiliate_program_manager_roster(p_period_month date default date_trunc('month',current_date)::date)
returns table(member_id uuid,affiliate_code text,full_name text,email text,phone text,location text,affiliate_model text,level text,member_status text,programme_start_date date,approved_sales_count bigint,pending_sales_count bigint,approved_sales_amount numeric,approved_units bigint,latest_approved_sale_date date,target_sales_amount numeric,target_units integer,sales_target_progress numeric,units_target_progress numeric)
language plpgsql stable security definer set search_path to ''
as $function$
begin
 if auth.uid() is null or not private.has_admin_role(array['owner','affiliate_manager']) then
  raise exception 'Only the owner or assigned Affiliate Sales & Growth Manager may view the affiliate roster.';
 end if;
 if p_period_month is null or extract(day from p_period_month)<>1 then
  raise exception 'Choose the first day of a calendar month.';
 end if;

 return query
 with manual_totals as (
  select s.member_id,
   count(distinct s.id) filter(where s.status='approved' and s.payment_status='paid')::bigint approved_count,
   count(distinct s.id) filter(where s.status='pending_verification')::bigint pending_count,
   coalesce(sum(i.quantity*i.unit_selling_price) filter(where s.status='approved' and s.payment_status='paid'),0)::numeric(14,2) sales_amount,
   coalesce(sum(i.quantity) filter(where s.status='approved' and s.payment_status='paid'),0)::bigint units,
   max(s.sale_date) filter(where s.status='approved' and s.payment_status='paid') latest_sale
  from public.affiliate_program_sales s
  left join public.affiliate_program_sale_items i on i.sale_id=s.id
  where s.sale_date>=p_period_month and s.sale_date<(p_period_month+interval '1 month')::date
  group by s.member_id
 ),
 online_totals as (
  select oa.member_id,count(distinct ord.id)::bigint approved_count,
   coalesce(sum(oi.line_total),0)::numeric(14,2) sales_amount,
   coalesce(sum(oi.quantity),0)::bigint units,
   max((ord.created_at at time zone 'Africa/Lagos')::date) latest_sale
  from public.affiliate_program_order_attributions oa
  join public.orders ord on ord.order_number=oa.order_number
  join public.order_items oi on oi.order_id=ord.id
  where ord.status='Completed' and lower(coalesce(ord.payment_status,''))='paid'
   and ord.created_at >= (p_period_month::timestamp at time zone 'Africa/Lagos')
   and ord.created_at < ((p_period_month+interval '1 month')::timestamp at time zone 'Africa/Lagos')
  group by oa.member_id
 ),
 sale_totals as (
  select coalesce(m.member_id,o.member_id) member_id,
   coalesce(m.approved_count,0)+coalesce(o.approved_count,0) approved_count,
   coalesce(m.pending_count,0) pending_count,
   coalesce(m.sales_amount,0)+coalesce(o.sales_amount,0) sales_amount,
   coalesce(m.units,0)+coalesce(o.units,0) units,
   greatest(m.latest_sale,o.latest_sale) latest_sale
  from manual_totals m full outer join online_totals o on o.member_id=m.member_id
 )
 select m.id,m.affiliate_code,coalesce(a.full_name,'Affiliate')::text,
  coalesce(u.email,a.email,'')::text,coalesce(a.phone,'')::text,
  a.location,m.affiliate_model,m.level,m.status,m.programme_start_date,
  coalesce(st.approved_count,0)::bigint,coalesce(st.pending_count,0)::bigint,
  coalesce(st.sales_amount,0)::numeric(14,2),coalesce(st.units,0)::bigint,
  st.latest_sale,t.target_sales_amount,t.target_units,
  case when t.target_sales_amount>0 then round(coalesce(st.sales_amount,0)/t.target_sales_amount*100,1) else null end::numeric,
  case when t.target_units>0 then round(coalesce(st.units,0)::numeric/t.target_units*100,1) else null end::numeric
 from public.affiliate_program_members m
 left join public.affiliate_program_applications a on a.id=m.application_id
 left join auth.users u on u.id=m.user_id
 left join sale_totals st on st.member_id=m.id
 left join public.affiliate_program_monthly_targets t on t.member_id=m.id and t.period_month=p_period_month
 order by coalesce(st.sales_amount,0) desc,m.affiliate_code;
end;
$function$;
revoke all on function public.get_affiliate_program_manager_roster(date) from public;
revoke execute on function public.get_affiliate_program_manager_roster(date) from anon;
grant execute on function public.get_affiliate_program_manager_roster(date) to authenticated;