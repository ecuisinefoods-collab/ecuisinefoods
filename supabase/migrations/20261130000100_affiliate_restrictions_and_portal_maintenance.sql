begin;

alter table public.affiliate_program_members
  add column if not exists restricted_until timestamptz,
  add column if not exists restriction_reason text;

alter table public.affiliate_program_members
  drop constraint if exists affiliate_program_members_status_check;
alter table public.affiliate_program_members
  add constraint affiliate_program_members_status_check
  check (status = any (array['active','onboarding','inactive','restricted','banned','suspended','exited']::text[]));

alter table public.affiliate_program_compliance_actions
  alter column created_by drop not null;

alter table public.affiliate_program_compliance_actions
  drop constraint if exists affiliate_program_compliance_actions_action_type_check;
alter table public.affiliate_program_compliance_actions
  add constraint affiliate_program_compliance_actions_action_type_check
  check (action_type = any (array[
    'reminder','personal_follow_up','formal_warning','inactivated','reactivated',
    'temporarily_restricted','permanently_banned','restriction_expired',
    'restriction_lifted','suspended','exited'
  ]::text[]));

create index if not exists affiliate_program_members_restriction_expiry_idx
  on public.affiliate_program_members(status, restricted_until)
  where status = 'restricted';

alter table public.affiliate_program_portal_settings
  add column if not exists maintenance_mode boolean not null default false,
  add column if not exists maintenance_message text not null
    default 'The affiliate portal is temporarily under maintenance. Please check back soon.';

insert into public.affiliate_program_portal_settings(id)
values ('default')
on conflict (id) do nothing;

-- Replace the earlier owner status RPC with a version that supports timed restriction
-- and permanent bans. A three-argument call remains valid through the default parameter.
drop function if exists public.affiliate_program_owner_set_member_status(uuid,text,text);

create function public.affiliate_program_owner_set_member_status(
  p_member_id uuid,
  p_status text,
  p_reason text,
  p_restricted_until timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before text;
  v_before_restricted_until timestamptz;
  v_before_reason text;
  v_before_self_deactivated_at timestamptz;
  v_action_type text;
  v_after_reason text;
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.admin_profiles a
    where a.user_id = (select auth.uid()) and a.role = 'owner' and a.is_active = true
  ) then
    raise exception 'Only the active account owner can change affiliate access status.';
  end if;

  if p_status not in ('active','inactive','restricted','banned','suspended','exited') then
    raise exception 'Choose a supported affiliate status.';
  end if;

  if nullif(trim(p_reason),'') is null or length(trim(p_reason)) > 2000 then
    raise exception 'A reason between 3 and 2,000 characters is required.';
  end if;

  if p_status = 'restricted' then
    if p_restricted_until is null
      or p_restricted_until <= now()
      or p_restricted_until > now() + interval '90 days' then
      raise exception 'A temporary restriction must have an end date within the next 90 days.';
    end if;
  elsif p_restricted_until is not null then
    raise exception 'An end date is only valid for a temporary restriction.';
  end if;

  select m.status, m.restricted_until, m.restriction_reason, m.self_deactivated_at
    into v_before, v_before_restricted_until, v_before_reason, v_before_self_deactivated_at
  from public.affiliate_program_members m
  where m.id = p_member_id
  for update;

  if not found then
    raise exception 'Affiliate membership was not found.';
  end if;

  v_after_reason := case when p_status in ('restricted','banned') then trim(p_reason) else null end;
  if v_before = p_status
    and v_before_restricted_until is not distinct from (case when p_status='restricted' then p_restricted_until else null end)
    and v_before_reason is not distinct from v_after_reason
    and v_before_self_deactivated_at is null then
    return;
  end if;

  update public.affiliate_program_members
  set status = p_status,
      self_deactivated_at = null,
      restricted_until = case when p_status = 'restricted' then p_restricted_until else null end,
      restriction_reason = v_after_reason,
      updated_at = now()
  where id = p_member_id;

  v_action_type := case
    when p_status = 'inactive' then 'inactivated'
    when p_status = 'active' and v_before in ('restricted','banned','suspended','exited') then 'restriction_lifted'
    when p_status = 'active' then 'reactivated'
    when p_status = 'restricted' then 'temporarily_restricted'
    when p_status = 'banned' then 'permanently_banned'
    when p_status = 'suspended' then 'suspended'
    when p_status = 'exited' then 'exited'
    else 'formal_warning'
  end;

  insert into public.affiliate_program_compliance_actions(member_id, action_type, action_note, created_by)
  values (
    p_member_id,
    v_action_type,
    case when p_status = 'restricted'
      then trim(p_reason) || ' Temporary access restriction ends: ' || to_char(p_restricted_until at time zone 'Africa/Lagos', 'DD Mon YYYY, HH12:MI AM') || ' WAT.'
      else trim(p_reason)
    end,
    (select auth.uid())
  );

  insert into public.affiliate_program_audit_log(
    actor_user_id, entity_type, entity_id, action, reason, before_data, after_data
  )
  values (
    (select auth.uid()),
    'affiliate_member',
    p_member_id,
    'status_changed',
    trim(p_reason),
    jsonb_build_object(
      'status', v_before,
      'restricted_until', v_before_restricted_until,
      'restriction_reason', v_before_reason
    ),
    jsonb_build_object(
      'status', p_status,
      'restricted_until', case when p_status='restricted' then p_restricted_until else null end,
      'restriction_reason', v_after_reason
    )
  );
end;
$$;

revoke all on function public.affiliate_program_owner_set_member_status(uuid,text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.affiliate_program_owner_set_member_status(uuid,text,text,timestamptz) to authenticated;

-- The member-facing portal can refresh only the signed-in member's expired temporary restriction.
create or replace function private.affiliate_program_refresh_own_restriction()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member_id uuid;
  v_until timestamptz;
  v_reason text;
begin
  if (select auth.uid()) is null then
    raise exception 'Please sign in before refreshing affiliate access.';
  end if;

  select m.id, m.restricted_until, m.restriction_reason
    into v_member_id, v_until, v_reason
  from public.affiliate_program_members m
  where m.user_id = (select auth.uid())
    and m.status = 'restricted'
  for update;

  if v_member_id is null then
    return jsonb_build_object('success', true, 'restored', false);
  end if;

  if v_until is null or v_until > now() then
    return jsonb_build_object('success', true, 'restored', false, 'restricted_until', v_until);
  end if;

  update public.affiliate_program_members
  set status = 'active',
      restricted_until = null,
      restriction_reason = null,
      self_deactivated_at = null,
      updated_at = now()
  where id = v_member_id
    and user_id = (select auth.uid())
    and status = 'restricted'
    and restricted_until <= now();

  insert into public.affiliate_program_compliance_actions(member_id, action_type, action_note, created_by)
  values (v_member_id, 'restriction_expired',
    'The temporary restriction period ended and affiliate access was automatically restored.',
    (select auth.uid()));

  insert into public.affiliate_program_audit_log(actor_user_id, entity_type, entity_id, action, reason, before_data, after_data)
  values ((select auth.uid()), 'affiliate_member', v_member_id, 'restriction_expired',
    coalesce(v_reason, 'The temporary restriction period ended.'),
    jsonb_build_object('status','restricted','restricted_until',v_until),
    jsonb_build_object('status','active','restricted_until',null));

  return jsonb_build_object('success', true, 'restored', true, 'status', 'active');
end;
$$;

revoke all on function private.affiliate_program_refresh_own_restriction() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.affiliate_program_refresh_own_restriction() to authenticated;

create or replace function public.affiliate_program_refresh_own_restriction()
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.affiliate_program_refresh_own_restriction();
$$;

revoke all on function public.affiliate_program_refresh_own_restriction() from public, anon;
grant execute on function public.affiliate_program_refresh_own_restriction() to authenticated;

-- Owner-triggered sweep ensures restrictions expire even when a member does not log in.
create or replace function private.affiliate_program_owner_expire_restrictions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member record;
  v_count integer := 0;
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.admin_profiles a
    where a.user_id = (select auth.uid()) and a.role = 'owner' and a.is_active = true
  ) then
    raise exception 'Only the active account owner can run the affiliate restriction expiry check.';
  end if;

  for v_member in
    select m.id, m.user_id, m.restricted_until, m.restriction_reason
    from public.affiliate_program_members m
    where m.status = 'restricted'
      and m.restricted_until is not null
      and m.restricted_until <= now()
    for update
  loop
    update public.affiliate_program_members
    set status = 'active', restricted_until = null, restriction_reason = null,
        self_deactivated_at = null, updated_at = now()
    where id = v_member.id and status = 'restricted';

    insert into public.affiliate_program_compliance_actions(member_id, action_type, action_note, created_by)
    values (v_member.id, 'restriction_expired',
      'The temporary restriction period ended and affiliate access was automatically restored.',
      (select auth.uid()));

    insert into public.affiliate_program_audit_log(actor_user_id, entity_type, entity_id, action, reason, before_data, after_data)
    values ((select auth.uid()), 'affiliate_member', v_member.id, 'restriction_expired',
      coalesce(v_member.restriction_reason, 'The temporary restriction period ended.'),
      jsonb_build_object('status','restricted','restricted_until',v_member.restricted_until),
      jsonb_build_object('status','active','restricted_until',null));

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function private.affiliate_program_owner_expire_restrictions() from public, anon;
grant execute on function private.affiliate_program_owner_expire_restrictions() to authenticated;

create or replace function public.affiliate_program_owner_expire_restrictions()
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.affiliate_program_owner_expire_restrictions();
$$;

revoke all on function public.affiliate_program_owner_expire_restrictions() from public, anon;
grant execute on function public.affiliate_program_owner_expire_restrictions() to authenticated;

-- If pg_cron is enabled in the Supabase project, keep timed restrictions on schedule
-- even when no affiliate or administrator is actively using the dashboard.
create or replace function private.affiliate_program_expire_restrictions_system()
returns integer
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_member record;
  v_count integer := 0;
begin
  for v_member in
    select m.id, m.restricted_until, m.restriction_reason
    from public.affiliate_program_members m
    where m.status = 'restricted'
      and m.restricted_until is not null
      and m.restricted_until <= now()
    for update
  loop
    update public.affiliate_program_members
    set status = 'active', restricted_until = null, restriction_reason = null,
        self_deactivated_at = null, updated_at = now()
    where id = v_member.id and status = 'restricted';

    insert into public.affiliate_program_compliance_actions(member_id, action_type, action_note, created_by)
    values (v_member.id, 'restriction_expired',
      'The temporary restriction period ended and affiliate access was automatically restored.',
      null);

    insert into public.affiliate_program_audit_log(actor_user_id, entity_type, entity_id, action, reason, before_data, after_data)
    values (null, 'affiliate_member', v_member.id, 'restriction_expired',
      coalesce(v_member.restriction_reason, 'The temporary restriction period ended.'),
      jsonb_build_object('status','restricted','restricted_until',v_member.restricted_until),
      jsonb_build_object('status','active','restricted_until',null));

    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$body$;

-- Only the database scheduler (or database owner) may run this internal sweep.
revoke all on function private.affiliate_program_expire_restrictions_system() from public, anon, authenticated;

do $body$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $schedule$
      select cron.schedule(
        'affiliate-program-restriction-expiry',
        '* * * * *',
        'select private.affiliate_program_expire_restrictions_system();'
      )
    $schedule$;
  end if;
end;
$body$;

-- A blocked member cannot continue adding sale-item rows to an existing pending sale.
drop policy if exists affiliate_program_sale_items_submit_own on public.affiliate_program_sale_items;
create policy affiliate_program_sale_items_submit_own
  on public.affiliate_program_sale_items
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.affiliate_program_sales s
      join public.affiliate_program_members m on m.id = s.member_id
      where s.id = affiliate_program_sale_items.sale_id
        and m.user_id = (select auth.uid())
        and m.status = 'active'
        and s.status = 'pending_verification'
    )
  );

commit;
