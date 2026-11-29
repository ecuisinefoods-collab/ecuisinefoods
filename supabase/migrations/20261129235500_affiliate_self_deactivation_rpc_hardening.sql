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
    return jsonb_build_object('success', true, 'status', 'inactive', 'already_inactive', true);
  end if;

  if v_status <> 'active' then
    raise exception 'Only an active affiliate membership can be deactivated from the member dashboard.';
  end if;

  update public.affiliate_program_members
  set status = 'inactive',
      updated_at = now()
  where id = v_member_id
    and user_id = (select auth.uid());

  return jsonb_build_object('success', true, 'status', 'inactive', 'already_inactive', false);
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
