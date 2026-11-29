begin;

insert into auth.users(id,email,email_confirmed_at)
values
  ('00000000-0000-4000-8000-000000000071','affiliate-self-deactivate@invalid.example',now()),
  ('00000000-0000-4000-8000-000000000072','affiliate-other-member@invalid.example',now());

insert into public.affiliate_program_members(user_id,affiliate_code,affiliate_model,programme_start_date,status)
values
  ('00000000-0000-4000-8000-000000000071','TEST-DEACTIVATE-001','reseller',current_date,'active'),
  ('00000000-0000-4000-8000-000000000072','TEST-DEACTIVATE-002','commission',current_date,'active');

do $$
begin
  if has_function_privilege('anon','public.affiliate_program_deactivate_own_account()','EXECUTE') then
    raise exception 'Anonymous users must not be able to deactivate affiliate accounts.';
  end if;
  if not has_function_privilege('authenticated','public.affiliate_program_deactivate_own_account()','EXECUTE') then
    raise exception 'Authenticated affiliates must be able to call their own deactivation RPC.';
  end if;
  if (select prosecdef from pg_proc where oid='public.affiliate_program_deactivate_own_account()'::regprocedure) then
    raise exception 'The public RPC wrapper must be SECURITY INVOKER.';
  end if;
  if has_function_privilege('anon','private.affiliate_program_deactivate_own_account()','EXECUTE') then
    raise exception 'Anonymous users must not execute the private deactivation helper.';
  end if;
end
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000071',true);
select public.affiliate_program_deactivate_own_account();
reset role;

do $$
begin
  if (select status from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000071') <> 'inactive' then
    raise exception 'The signed-in affiliate account was not deactivated.';
  end if;
  if (select status from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000072') <> 'active' then
    raise exception 'The RPC changed another affiliate account.';
  end if;
end
$$;

rollback;
