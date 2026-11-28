create or replace function public.affiliate_program_approve_application(
  p_application_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_application public.affiliate_program_applications%rowtype;
  v_user_id uuid;
  v_member public.affiliate_program_members%rowtype;
  v_member_id uuid;
  v_affiliate_code text;
  v_already_active boolean := false;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.admin_profiles a
    where a.user_id = auth.uid()
      and a.role = 'owner'
      and a.is_active = true
  ) then
    raise exception 'Only the active account owner can approve affiliate applications.';
  end if;

  select *
    into v_application
  from public.affiliate_program_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'This affiliate application could not be found.';
  end if;

  if v_application.responsibilities_accepted is distinct from true
    or v_application.responsibilities_version is null
    or v_application.responsibilities_accepted_at is null then
    raise exception 'The applicant must accept the current Affiliate Responsibilities & Commitment before approval.';
  end if;

  -- The application account is preferred. Fall back to the registered auth
  -- account with the same email for applications submitted before account linking.
  if v_application.user_id is not null then
    select u.id into v_user_id
    from auth.users u
    where u.id = v_application.user_id
      and lower(u.email) = lower(v_application.email);
  else
    select u.id into v_user_id
    from auth.users u
    where lower(u.email) = lower(v_application.email)
    order by u.created_at asc
    limit 1;
  end if;

  if v_user_id is null then
    raise exception 'This applicant does not yet have a registered sign-in account. Ask them to complete registration before approving.';
  end if;

  update public.affiliate_program_applications
  set user_id = v_user_id,
      status = 'approved',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  where id = v_application.id;

  -- If this person already has a membership under an older duplicate
  -- application, reuse that membership rather than creating a second one.
  select *
    into v_member
  from public.affiliate_program_members
  where user_id = v_user_id
  for update;

  if found then
    if v_member.status <> 'active' then
      raise exception 'This person already has an affiliate membership that is not active. Use the separate reactivation review before approving a new membership.';
    end if;
    v_member_id := v_member.id;
    v_affiliate_code := v_member.affiliate_code;
    v_already_active := true;
  else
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
    ) values (
      v_user_id,
      v_application.id,
      v_affiliate_code,
      v_application.requested_model,
      'beginner',
      'active',
      current_date,
      auth.uid()
    )
    returning id into v_member_id;

    insert into public.affiliate_program_audit_log (
      actor_user_id,
      entity_type,
      entity_id,
      action,
      after_data
    ) values (
      auth.uid(),
      'affiliate_member',
      v_member_id,
      'activated_on_application_approval',
      jsonb_build_object(
        'application_id', v_application.id,
        'user_id', v_user_id,
        'affiliate_code', v_affiliate_code,
        'affiliate_model', v_application.requested_model,
        'programme_start_date', current_date
      )
    );
  end if;

  insert into public.affiliate_program_audit_log (
    actor_user_id,
    entity_type,
    entity_id,
    action,
    after_data
  ) values (
    auth.uid(),
    'affiliate_application',
    v_application.id,
    'approved_and_dashboard_activated',
    jsonb_build_object(
      'member_id', v_member_id,
      'affiliate_code', v_affiliate_code,
      'already_active', v_already_active
    )
  );

  return jsonb_build_object(
    'member_id', v_member_id,
    'affiliate_code', v_affiliate_code,
    'membership_status', 'active',
    'already_active', v_already_active
  );
end;
$function$;

revoke all on function public.affiliate_program_approve_application(uuid) from public, anon;
grant execute on function public.affiliate_program_approve_application(uuid) to authenticated;
