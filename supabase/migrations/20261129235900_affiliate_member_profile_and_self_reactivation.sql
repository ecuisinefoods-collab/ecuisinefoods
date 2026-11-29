begin;

alter table public.affiliate_program_members
  add column if not exists self_deactivated_at timestamptz;

-- Only the member's own voluntary deactivation sets this marker.
-- A management status change always clears it, so members cannot reverse a disciplinary action.
create or replace function private.affiliate_program_deactivate_own_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member_id uuid;
  v_status text;
begin
  if (select auth.uid()) is null then
    raise exception 'Please sign in before deactivating your affiliate membership.';
  end if;

  select m.id, m.status
    into v_member_id, v_status
  from public.affiliate_program_members m
  where m.user_id = (select auth.uid())
  for update;

  if v_member_id is null then
    raise exception 'No affiliate membership is linked to this account.';
  end if;

  if v_status = 'inactive' then
    raise exception 'Your membership is already inactive.';
  end if;

  if v_status <> 'active' then
    raise exception 'Only an active affiliate membership can be deactivated from the member dashboard.';
  end if;

  update public.affiliate_program_members
  set status = 'inactive',
      self_deactivated_at = now(),
      updated_at = now()
  where id = v_member_id
    and user_id = (select auth.uid());

  insert into public.affiliate_program_compliance_actions(member_id, action_type, action_note, created_by)
  values (
    v_member_id,
    'inactivated',
    'The affiliate voluntarily deactivated their own membership through Account Settings.',
    (select auth.uid())
  );

  insert into public.affiliate_program_audit_log(actor_user_id, entity_type, entity_id, action, reason, before_data, after_data)
  values (
    (select auth.uid()),
    'affiliate_member',
    v_member_id,
    'self_deactivated',
    'Voluntary member-initiated deactivation.',
    jsonb_build_object('status', 'active'),
    jsonb_build_object('status', 'inactive', 'self_deactivated', true)
  );

  return jsonb_build_object('success', true, 'status', 'inactive', 'self_deactivated', true);
end;
$$;

revoke all on function private.affiliate_program_deactivate_own_account() from public;
revoke all on function private.affiliate_program_deactivate_own_account() from anon;
grant usage on schema private to authenticated;
grant execute on function private.affiliate_program_deactivate_own_account() to authenticated;

create or replace function public.affiliate_program_deactivate_own_account()
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.affiliate_program_deactivate_own_account();
$$;

revoke all on function public.affiliate_program_deactivate_own_account() from public;
revoke all on function public.affiliate_program_deactivate_own_account() from anon;
grant execute on function public.affiliate_program_deactivate_own_account() to authenticated;

create or replace function private.affiliate_program_reactivate_own_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member_id uuid;
  v_status text;
  v_self_deactivated_at timestamptz;
begin
  if (select auth.uid()) is null then
    raise exception 'Please sign in before reactivating your affiliate membership.';
  end if;

  select m.id, m.status, m.self_deactivated_at
    into v_member_id, v_status, v_self_deactivated_at
  from public.affiliate_program_members m
  where m.user_id = (select auth.uid())
  for update;

  if v_member_id is null then
    raise exception 'No affiliate membership is linked to this account.';
  end if;

  if v_status = 'active' then
    return jsonb_build_object('success', true, 'status', 'active', 'already_active', true);
  end if;

  if v_status <> 'inactive' or v_self_deactivated_at is null then
    raise exception 'Only an account voluntarily deactivated by its member can be reactivated by the member. Please contact programme support for management-imposed restrictions.';
  end if;

  update public.affiliate_program_members
  set status = 'active',
      self_deactivated_at = null,
      updated_at = now()
  where id = v_member_id
    and user_id = (select auth.uid())
    and status = 'inactive'
    and self_deactivated_at is not null;

  insert into public.affiliate_program_compliance_actions(member_id, action_type, action_note, created_by)
  values (
    v_member_id,
    'reactivated',
    'The affiliate reactivated their own membership after a voluntary deactivation.',
    (select auth.uid())
  );

  insert into public.affiliate_program_audit_log(actor_user_id, entity_type, entity_id, action, reason, before_data, after_data)
  values (
    (select auth.uid()),
    'affiliate_member',
    v_member_id,
    'self_reactivated',
    'Member-initiated reactivation of a previously self-deactivated account.',
    jsonb_build_object('status', 'inactive', 'self_deactivated', true),
    jsonb_build_object('status', 'active', 'self_deactivated', false)
  );

  return jsonb_build_object('success', true, 'status', 'active', 'already_active', false);
end;
$$;

revoke all on function private.affiliate_program_reactivate_own_account() from public;
revoke all on function private.affiliate_program_reactivate_own_account() from anon;
grant execute on function private.affiliate_program_reactivate_own_account() to authenticated;

create or replace function public.affiliate_program_reactivate_own_account()
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.affiliate_program_reactivate_own_account();
$$;

revoke all on function public.affiliate_program_reactivate_own_account() from public;
revoke all on function public.affiliate_program_reactivate_own_account() from anon;
grant execute on function public.affiliate_program_reactivate_own_account() to authenticated;

create or replace function private.affiliate_program_update_own_name(p_full_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_old_name text;
  v_member_id uuid;
  v_member_status text;
  v_application_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Please sign in before updating your affiliate profile.';
  end if;

  v_name := regexp_replace(btrim(coalesce(p_full_name, '')), '[[:space:]]+', ' ', 'g');
  if length(v_name) < 2 or length(v_name) > 160 then
    raise exception 'Enter a name between 2 and 160 characters.';
  end if;

  select m.id, m.status, m.application_id
    into v_member_id, v_member_status, v_application_id
  from public.affiliate_program_members m
  where m.user_id = (select auth.uid())
  for update;

  if v_member_id is null then
    raise exception 'No affiliate membership is linked to this account.';
  end if;

  if v_member_status not in ('active', 'inactive', 'onboarding') then
    raise exception 'Your profile cannot be edited while your membership is suspended or closed. Contact programme support.';
  end if;

  if v_application_id is null then
    select a.id
      into v_application_id
    from public.affiliate_program_applications a
    where a.user_id = (select auth.uid())
    order by a.created_at desc
    limit 1;
  end if;

  if v_application_id is null then
    raise exception 'Your affiliate application profile could not be found. Contact programme support.';
  end if;

  select a.full_name
    into v_old_name
  from public.affiliate_program_applications a
  where a.id = v_application_id
    and a.user_id = (select auth.uid());

  if not found then
    raise exception 'Your affiliate application profile could not be found. Contact programme support.';
  end if;

  update public.affiliate_program_applications a
  set full_name = v_name,
      updated_at = now()
  where a.id = v_application_id
    and a.user_id = (select auth.uid())
  returning a.full_name into v_name;

  if not found then
    raise exception 'Your affiliate application profile could not be updated.';
  end if;

  -- Keep the name source connected to the member row when older records lacked an application link.
  update public.affiliate_program_members
  set application_id = v_application_id,
      updated_at = now()
  where id = v_member_id
    and user_id = (select auth.uid())
    and application_id is null;

  insert into public.affiliate_program_audit_log(actor_user_id, entity_type, entity_id, action, reason, before_data, after_data)
  values (
    (select auth.uid()),
    'affiliate_member',
    v_member_id,
    'member_name_updated',
    'Member updated their own display name.',
    jsonb_build_object('full_name', v_old_name),
    jsonb_build_object('full_name', v_name)
  );

  return v_name;
end;
$$;

revoke all on function private.affiliate_program_update_own_name(text) from public;
revoke all on function private.affiliate_program_update_own_name(text) from anon;
grant execute on function private.affiliate_program_update_own_name(text) to authenticated;

create or replace function public.affiliate_program_update_own_name(p_full_name text)
returns text
language sql
security invoker
set search_path = ''
as $$
  select private.affiliate_program_update_own_name(p_full_name);
$$;

revoke all on function public.affiliate_program_update_own_name(text) from public;
revoke all on function public.affiliate_program_update_own_name(text) from anon;
grant execute on function public.affiliate_program_update_own_name(text) to authenticated;

-- Any administrator status decision clears the voluntary-deactivation marker.
-- Members therefore cannot undo an owner-imposed inactive, suspended, or exited status.
create or replace function public.affiliate_program_owner_set_member_status(
  p_member_id uuid,
  p_status text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_before text;
  v_was_self_deactivated_at timestamptz;
begin
  if auth.uid() is null or not exists (
    select 1 from public.admin_profiles a
    where a.user_id=auth.uid() and a.role='owner' and a.is_active=true
  ) then
    raise exception 'Only the active account owner can change affiliate access status.';
  end if;

  if p_status not in ('active','inactive','suspended','exited') then
    raise exception 'Choose a supported affiliate status.';
  end if;

  if nullif(trim(p_reason),'') is null then
    raise exception 'A reason is required for this status change.';
  end if;

  select status,self_deactivated_at into v_before,v_was_self_deactivated_at
  from public.affiliate_program_members
  where id=p_member_id
  for update;

  if not found then
    raise exception 'Affiliate membership was not found.';
  end if;

  -- If an affiliate voluntarily deactivated first, an owner choosing the same inactive
  -- status must still convert it to a management-imposed restriction.
  if v_before=p_status and v_was_self_deactivated_at is null then
    return;
  end if;

  update public.affiliate_program_members
  set status=p_status,
      self_deactivated_at=null,
      updated_at=now()
  where id=p_member_id;

  insert into public.affiliate_program_compliance_actions(member_id,action_type,action_note,created_by)
  values (
    p_member_id,
    case when p_status='inactive' then 'inactivated' when p_status='active' then 'reactivated' else 'formal_warning' end,
    trim(p_reason),
    auth.uid()
  );

  insert into public.affiliate_program_audit_log(actor_user_id,entity_type,entity_id,action,reason,before_data,after_data)
  values (
    auth.uid(),
    'affiliate_member',
    p_member_id,
    'status_changed',
    trim(p_reason),
    jsonb_build_object('status',v_before,'self_deactivated',v_was_self_deactivated_at is not null),
    jsonb_build_object('status',p_status,'self_deactivated',false)
  );
end;
$$;

revoke all on function public.affiliate_program_owner_set_member_status(uuid,text,text) from public,anon,authenticated;
grant execute on function public.affiliate_program_owner_set_member_status(uuid,text,text) to authenticated;

commit;
