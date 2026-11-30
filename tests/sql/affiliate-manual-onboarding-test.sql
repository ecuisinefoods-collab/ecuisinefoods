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

-- A direct membership insert must fail before contact verification, then succeed
-- once the owner verification metadata and matching Auth identity are recorded.
do $test$
declare
  v_owner uuid := gen_random_uuid();
  v_applicant uuid := gen_random_uuid();
  v_application uuid;
  v_member uuid;
  v_error text;
begin
  insert into auth.users(id,email,email_confirmed_at) values
    (v_owner,'manual-onboarding-owner@example.invalid',now()),
    (v_applicant,'manual-onboarding-applicant@example.invalid',null);

  insert into public.admin_profiles(user_id,role,is_active)
  values(v_owner,'owner',true);

  insert into public.affiliate_program_applications(
    user_id,full_name,email,phone,requested_model,status,
    responsibilities_accepted,responsibilities_version,responsibilities_accepted_at
  ) values (
    v_applicant,'Manual Guard Test','manual-onboarding-applicant@example.invalid',
    '+2348000000001','both','approved',true,'test-v1',now()
  ) returning id into v_application;

  begin
    insert into public.affiliate_program_members(
      user_id,application_id,affiliate_code,affiliate_model,level,status,programme_start_date,created_by
    ) values (
      v_applicant,v_application,'ECF-MANUAL-TEST','both','beginner','active',current_date,v_owner
    );
  exception when others then
    get stacked diagnostics v_error = message_text;
  end;

  if coalesce(v_error,'') not like 'Affiliate membership requires an approved application%' then
    raise exception 'Unverified application membership insert was not blocked by the manual-verification guard. Error: %',v_error;
  end if;

  update public.affiliate_program_applications
  set contact_verified_at=now(),
      contact_verified_by=v_owner,
      contact_verification_method='whatsapp'
  where id=v_application;

  begin
    insert into public.affiliate_program_members(
      user_id,application_id,affiliate_code,affiliate_model,level,status,programme_start_date,created_by
    ) values (
      v_applicant,v_application,'ECF-MANUAL-UNCONFIRMED','both','beginner','active',current_date,v_owner
    );
  exception when others then
    v_error := null;
    get stacked diagnostics v_error = message_text;
  end;

  if coalesce(v_error,'') not like 'The affiliate sign-in account must complete secure activation%' then
    raise exception 'An unconfirmed Auth account was allowed to receive affiliate membership. Error: %',v_error;
  end if;

  update auth.users set email_confirmed_at=now() where id=v_applicant;

  insert into public.affiliate_program_members(
    user_id,application_id,affiliate_code,affiliate_model,level,status,programme_start_date,created_by
  ) values (
    v_applicant,v_application,'ECF-MANUAL-OK','both','beginner','active',current_date,v_owner
  ) returning id into v_member;

  if v_member is null then
    raise exception 'A manually verified application did not create its membership.';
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
