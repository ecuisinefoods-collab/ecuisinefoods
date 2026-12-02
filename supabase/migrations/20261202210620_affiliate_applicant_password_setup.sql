create or replace function private.activate_own_affiliate_application()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_application public.affiliate_program_applications%rowtype;
  v_email text;
  v_confirmed_at timestamptz;
  v_password_hash text;
  v_member public.affiliate_program_members%rowtype;
  v_member_id uuid;
  v_affiliate_code text;
  v_referrer_member_id uuid;
  v_referral_code text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to finish setting up your affiliate account.';
  end if;

  select u.email, u.email_confirmed_at, u.encrypted_password
    into v_email, v_confirmed_at, v_password_hash
  from auth.users u
  where u.id = auth.uid();

  if v_email is null or v_confirmed_at is null then
    raise exception 'Verify your email address before activating your affiliate account.';
  end if;

  if coalesce(v_password_hash, '') = '' then
    raise exception 'Set your account password before activating your affiliate membership.';
  end if;

  select a.*
    into v_application
  from public.affiliate_program_applications a
  where a.user_id = auth.uid()
    and lower(a.email) = lower(v_email)
    and a.is_duplicate = false
  order by a.created_at desc, a.id desc
  limit 1
  for update;

  if not found then
    raise exception 'We could not find an application linked to this verified email address.';
  end if;

  if v_application.status <> 'approved' then
    raise exception 'Your application must be approved before you can activate your affiliate account.';
  end if;

  if v_application.responsibilities_accepted is distinct from true
    or v_application.responsibilities_version is null
    or v_application.responsibilities_accepted_at is null then
    raise exception 'The Affiliate Responsibilities & Commitment must be accepted before activation.';
  end if;

  select m.*
    into v_member
  from public.affiliate_program_members m
  where m.user_id = auth.uid()
  for update;

  if found then
    if v_member.application_id = v_application.id and v_member.status = 'active' then
      return jsonb_build_object(
        'member_id', v_member.id,
        'affiliate_code', v_member.affiliate_code,
        'membership_status', v_member.status,
        'already_active', true
      );
    end if;
    raise exception 'This account already has an affiliate membership. Please contact programme support.';
  end if;

  select m.*
    into v_member
  from public.affiliate_program_members m
  where m.application_id = v_application.id
  for update;

  if found then
    if v_member.user_id = auth.uid() and v_member.status = 'active' then
      return jsonb_build_object(
        'member_id', v_member.id,
        'affiliate_code', v_member.affiliate_code,
        'membership_status', v_member.status,
        'already_active', true
      );
    end if;
    raise exception 'This application is already linked to another affiliate account. Contact programme support.';
  end if;

  loop
    v_affiliate_code := 'ECF-' || upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 10));
    exit when not exists (
      select 1 from public.affiliate_program_members m
      where m.affiliate_code = v_affiliate_code
    );
  end loop;

  insert into public.affiliate_program_members (
    user_id,
    application_id,
    affiliate_code,
    affiliate_model,
    level,
    status,
    programme_start_date,
    created_by
  )
  values (
    auth.uid(),
    v_application.id,
    v_affiliate_code,
    v_application.requested_model,
    'beginner',
    'active',
    current_date,
    auth.uid()
  )
  returning id into v_member_id;

  v_referral_code := upper(trim(coalesce(v_application.referred_by_code, '')));

  if v_referral_code <> '' then
    select m.id
      into v_referrer_member_id
    from public.affiliate_program_members m
    where upper(m.affiliate_code) = v_referral_code
      and m.status = 'active'
      and m.id <> v_member_id
    limit 1;

    if v_referrer_member_id is not null then
      insert into public.affiliate_program_recruitment_referrals (
        referrer_member_id,
        referred_application_id,
        referred_member_id
      )
      values (
        v_referrer_member_id,
        v_application.id,
        v_member_id
      )
      on conflict do nothing;
    end if;
  end if;

  insert into public.affiliate_program_audit_log (
    actor_user_id,
    entity_type,
    entity_id,
    action,
    after_data
  )
  values (
    auth.uid(),
    'affiliate_member',
    v_member_id,
    'applicant_completed_password_setup_and_activated',
    jsonb_build_object(
      'application_id', v_application.id,
      'user_id', auth.uid(),
      'affiliate_code', v_affiliate_code,
      'affiliate_model', v_application.requested_model,
      'programme_start_date', current_date,
      'referred_by_code', nullif(v_referral_code, ''),
      'recruitment_referral_credited', v_referrer_member_id is not null
    )
  );

  return jsonb_build_object(
    'member_id', v_member_id,
    'affiliate_code', v_affiliate_code,
    'membership_status', 'active',
    'already_active', false
  );
end;
$function$;

grant usage on schema private to authenticated;
revoke all on function private.activate_own_affiliate_application() from public, anon;
grant execute on function private.activate_own_affiliate_application() to authenticated;

create or replace function public.affiliate_program_activate_own_application()
returns jsonb
language sql
set search_path = ''
as $function$
  select private.activate_own_affiliate_application();
$function$;

revoke all on function public.affiliate_program_activate_own_application() from public, anon;
grant execute on function public.affiliate_program_activate_own_application() to authenticated;
