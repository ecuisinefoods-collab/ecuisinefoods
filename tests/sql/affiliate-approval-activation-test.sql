-- End-to-end database test for owner approval and automatic affiliate activation.
begin;

do $test$
declare
  v_owner_id uuid := gen_random_uuid();
  v_applicant_id uuid := gen_random_uuid();
  v_application_id uuid;
  v_first jsonb;
  v_second jsonb;
  v_member_count integer;
begin
  insert into auth.users (id,email,email_confirmed_at)
  values
    (v_owner_id,'owner-affiliate-test@example.invalid',now()),
    (v_applicant_id,'new-affiliate-test@example.invalid',now());

  insert into public.admin_profiles (user_id,role,is_active)
  values (v_owner_id,'owner',true);

  insert into public.affiliate_program_applications (
    user_id,full_name,email,phone,requested_model,status,
    responsibilities_accepted,responsibilities_version,responsibilities_accepted_at
  ) values (
    v_applicant_id,'Affiliate Approval Test','new-affiliate-test@example.invalid',
    '+2348000000000','reseller','submitted',true,'test-v1',now()
  ) returning id into v_application_id;

  perform set_config('request.jwt.claim.sub',v_owner_id::text,true);

  v_first := public.affiliate_program_approve_application(v_application_id);

  if v_first->>'membership_status' <> 'active' then
    raise exception 'Approval did not return an active membership: %',v_first;
  end if;

  select count(*) into v_member_count
  from public.affiliate_program_members
  where user_id = v_applicant_id
    and application_id = v_application_id
    and status = 'active';

  if v_member_count <> 1 then
    raise exception 'Expected exactly one active membership, found %',v_member_count;
  end if;

  v_second := public.affiliate_program_approve_application(v_application_id);

  if v_second->>'member_id' <> v_first->>'member_id'
    or v_second->>'affiliate_code' <> v_first->>'affiliate_code'
    or v_second->>'already_active' <> 'true' then
    raise exception 'Repeated approval was not idempotent: first %, second %',v_first,v_second;
  end if;

  select count(*) into v_member_count
  from public.affiliate_program_members
  where user_id = v_applicant_id;

  if v_member_count <> 1 then
    raise exception 'Repeated approval created a duplicate membership.';
  end if;
end;
$test$;

rollback;
