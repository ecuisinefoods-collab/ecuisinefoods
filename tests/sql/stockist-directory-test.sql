-- Stockist directory schema, access policy and stock-transfer linkage checks.
begin;

do $test$
declare
  v_owner_id uuid := gen_random_uuid();
begin
  if to_regclass('public.stockists') is null then
    raise exception 'The stockists directory table is missing.';
  end if;

  if to_regprocedure('public.affiliate_program_record_stock_transfer_with_stockist(uuid,text,text,text,text,text,jsonb,uuid)') is null then
    raise exception 'The stockist-aware stock transfer function is missing.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema='public'
      and table_name='affiliate_program_stock_transfers'
      and column_name='stockist_id'
      and data_type='uuid'
  ) then
    raise exception 'Stock transfers are not linked to the stockist directory.';
  end if;

  if not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='stockists' and c.relrowsecurity=true
  ) then
    raise exception 'Row Level Security is not enabled on stockists.';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='stockists'
      and policyname='Owner and store managers can add stockists'
      and cmd='INSERT'
  ) then
    raise exception 'The stockist creation policy is missing.';
  end if;

  insert into auth.users (id,email,email_confirmed_at)
  values (v_owner_id,'stockist-directory-test@example.invalid',now());

  insert into public.admin_profiles (user_id,role,is_active)
  values (v_owner_id,'owner',true);

  perform set_config('request.jwt.claim.sub',v_owner_id::text,true);

  insert into public.stockists (
    business_name, contact_person, phone, state, city, created_by
  ) values (
    'Stockist Directory Test', 'Test Contact', '+2348000000000',
    'Bauchi', 'Bauchi', v_owner_id
  );

  if not exists (
    select 1 from public.stockists
    where business_name='Stockist Directory Test'
      and status='active'
  ) then
    raise exception 'A stockist could not be created with active status.';
  end if;
end;
$test$;

rollback;
