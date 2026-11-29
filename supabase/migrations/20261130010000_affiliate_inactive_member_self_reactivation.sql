begin;

-- "Inactive" is a reversible membership state. Members who can authenticate may
-- reactivate their own inactive membership even when the account predates the
-- self_deactivated_at tracking column. Formal conduct restrictions remain
-- represented by restricted, banned, suspended or exited and are not self-reversible.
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

  if v_status <> 'inactive' then
    raise exception 'Only an inactive affiliate membership can be reactivated by its member. Temporary restrictions, permanent bans and management suspensions must be lifted by programme management.';
  end if;

  update public.affiliate_program_members
  set status = 'active',
      self_deactivated_at = null,
      restricted_until = null,
      restriction_reason = null,
      updated_at = now()
  where id = v_member_id
    and user_id = (select auth.uid())
    and status = 'inactive';

  insert into public.affiliate_program_compliance_actions(member_id, action_type, action_note, created_by)
  values (
    v_member_id,
    'reactivated',
    'The affiliate reactivated their own inactive membership after signing in.',
    (select auth.uid())
  );

  insert into public.affiliate_program_audit_log(actor_user_id, entity_type, entity_id, action, reason, before_data, after_data)
  values (
    (select auth.uid()),
    'affiliate_member',
    v_member_id,
    'self_reactivated',
    'Member-initiated reactivation of an inactive affiliate account.',
    jsonb_build_object('status', 'inactive', 'self_deactivated', v_self_deactivated_at is not null),
    jsonb_build_object('status', 'active', 'self_deactivated', false)
  );

  return jsonb_build_object('success', true, 'status', 'active', 'already_active', false);
end;
$$;

revoke all on function private.affiliate_program_reactivate_own_account() from public, anon;
grant execute on function private.affiliate_program_reactivate_own_account() to authenticated;

-- Keep the exposed endpoint SECURITY INVOKER; the private helper alone has
-- elevated permissions and still checks auth.uid() against the member row.
create or replace function public.affiliate_program_reactivate_own_account()
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.affiliate_program_reactivate_own_account();
$$;

revoke all on function public.affiliate_program_reactivate_own_account() from public, anon;
grant execute on function public.affiliate_program_reactivate_own_account() to authenticated;

commit;
