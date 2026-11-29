-- Verify the restricted manager points RPC and evidence policy are present.
do $$
declare
  v_fn oid;
  v_points jsonb;
  v_policy_check text;
  v_definition text;
begin
  v_fn := to_regprocedure('public.get_affiliate_program_manager_points_leaderboard(date)');
  if v_fn is null then
    raise exception 'Manager points leaderboard RPC is missing.';
  end if;
  if has_function_privilege('anon', v_fn, 'EXECUTE') then
    raise exception 'Anonymous callers must not execute the manager points RPC.';
  end if;
  if not has_function_privilege('authenticated', v_fn, 'EXECUTE') then
    raise exception 'Authenticated callers need RPC execution; role checks remain inside the function.';
  end if;

  select pg_get_functiondef(v_fn) into v_definition;
  if position('has_admin_role' in v_definition) = 0
     or position('affiliate_manager' in v_definition) = 0 then
    raise exception 'Manager leaderboard must check owner/affiliate-manager authorization.';
  end if;

  select points_config into v_points
  from public.affiliate_program_portal_settings
  where id = 'default';
  if coalesce((v_points->>'social_media_engagement')::integer, -1) <> 1
     or coalesce((v_points->>'whatsapp_status')::integer, -1) <> 1
     or coalesce((v_points->>'affiliate_group_participation')::integer, -1) <> 1
     or coalesce((v_points->>'referral')::integer, -1) <> 1
     or coalesce((v_points->>'sale')::integer, -1) <> 3 then
    raise exception 'Monthly affiliate points do not match the approved 1/1/3 scoring.';
  end if;

  select with_check into v_policy_check
  from pg_policies
  where schemaname='public'
    and tablename='affiliate_program_participation_log'
    and policyname='affiliate_program_participation_manager_insert';
  if v_policy_check is null or position('evidence_reference' in v_policy_check) = 0 then
    raise exception 'Completed manager participation entries must require evidence.';
  end if;
end
$$;
