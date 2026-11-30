begin;

do $test$
declare
  v_has_rls boolean;
begin
  if to_regclass('public.affiliate_program_activation_tokens') is null then
    raise exception 'Activation token table was not created.';
  end if;

  select c.relrowsecurity into v_has_rls
  from pg_class c where c.oid='public.affiliate_program_activation_tokens'::regclass;
  if v_has_rls is distinct from true then
    raise exception 'Activation token table must have row-level security enabled.';
  end if;

  if has_table_privilege('anon','public.affiliate_program_activation_tokens','SELECT')
    or has_table_privilege('authenticated','public.affiliate_program_activation_tokens','SELECT') then
    raise exception 'Public and authenticated roles must not read activation tokens.';
  end if;

  if has_function_privilege('authenticated','public.affiliate_program_approve_application(uuid)','EXECUTE')
    or has_function_privilege('authenticated','private.affiliate_program_approve_application(uuid)','EXECUTE')
    or has_function_privilege('authenticated','public.affiliate_program_activate_application(uuid,text,date)','EXECUTE') then
    raise exception 'Legacy direct activation RPCs must not be executable by authenticated users.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='affiliate_program_applications'
      and column_name='contact_verified_at'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='affiliate_program_applications'
      and column_name='contact_verification_method'
  ) then
    raise exception 'Contact verification audit fields are missing.';
  end if;

  if not has_column_privilege('authenticated','public.affiliate_program_applications','user_id','INSERT')
    or has_column_privilege('anon','public.affiliate_program_applications','user_id','INSERT') then
    raise exception 'Only signed-in applicants should be able to attach their own existing user id.';
  end if;
end;
$test$;

set role anon;
insert into public.affiliate_program_applications (
  full_name,email,phone,requested_model,referred_by_code,
  responsibilities_accepted,responsibilities_version,responsibilities_accepted_at
) values (
  'Manual Onboarding Test','manual-onboarding-test@example.invalid',
  '+2348000000000','both','NOT-A-REAL-CODE',true,'test-v1',now()
);
reset role;

do $test$
declare
  v_referral text;
begin
  select referred_by_code into v_referral
  from public.affiliate_program_applications
  where email='manual-onboarding-test@example.invalid';
  if v_referral is not null then
    raise exception 'An invalid affiliate referral code was not discarded.';
  end if;
end;
$test$;

rollback;
