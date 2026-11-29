-- Every approved affiliate can use both reseller and customer-referral workflows.
update public.affiliate_program_applications set requested_model = 'both' where requested_model in ('reseller','commission');
update public.affiliate_program_members set affiliate_model = 'both' where affiliate_model in ('reseller','commission');
alter table public.affiliate_program_applications
  drop constraint if exists affiliate_program_applications_requested_model_check;
alter table public.affiliate_program_applications
  add constraint affiliate_program_applications_requested_model_check
  check (requested_model = any (array['reseller'::text,'commission'::text,'both'::text]));

alter table public.affiliate_program_members
  drop constraint if exists affiliate_program_members_affiliate_model_check;
alter table public.affiliate_program_members
  add constraint affiliate_program_members_affiliate_model_check
  check (affiliate_model = any (array['reseller'::text,'commission'::text,'both'::text]));

do $migration$
declare
  r record;
  v_definition text;
begin
  for r in
    select p.oid from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='private' and p.proname='record_affiliate_program_referral_click'
  loop
    v_definition := pg_get_functiondef(r.oid);
    v_definition := replace(v_definition, 'affiliate_model=''commission''', 'affiliate_model in (''commission'',''both'')');
    execute v_definition;
  end loop;

  for r in
    select p.oid from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='get_affiliate_program_own_referral_summary'
  loop
    v_definition := pg_get_functiondef(r.oid);
    v_definition := replace(v_definition, 'affiliate_model=''commission''', 'affiliate_model in (''commission'',''both'')');
    execute v_definition;
  end loop;

  for r in
    select p.oid from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='affiliate_program_submit_sale'
  loop
    v_definition := pg_get_functiondef(r.oid);
    v_definition := replace(v_definition, 'v_member.affiliate_model <> ''reseller''', 'v_member.affiliate_model not in (''reseller'',''both'')');
    execute v_definition;
  end loop;

  for r in
    select p.oid from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='affiliate_program_review_sale'
  loop
    v_definition := pg_get_functiondef(r.oid);
    v_definition := replace(v_definition, 'if v_member.affiliate_model = ''reseller'' then', 'if v_member.affiliate_model in (''reseller'',''both'') then');
    execute v_definition;
  end loop;
end
$migration$;
