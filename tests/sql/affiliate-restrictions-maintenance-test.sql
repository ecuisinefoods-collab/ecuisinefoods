begin;

insert into auth.users(id,email,email_confirmed_at)
values
  ('00000000-0000-4000-8000-000000000094','affiliate-restriction-094@invalid.example',now()),
  ('00000000-0000-4000-8000-000000000095','affiliate-ban-095@invalid.example',now()),
  ('00000000-0000-4000-8000-000000000096','affiliate-restriction-owner-096@invalid.example',now());

insert into public.affiliate_program_applications(
  id,user_id,full_name,email,phone,requested_model,status,responsibilities_accepted,responsibilities_version,responsibilities_accepted_at,contact_verified_at,contact_verified_by,contact_verification_method
)
values
  ('00000000-0000-4000-8000-000000000194','00000000-0000-4000-8000-000000000094','Temporary Restriction Test','affiliate-restriction-094@invalid.example','08000000094','reseller','approved',true,'v1',now(),now(),'00000000-0000-4000-8000-000000000096','whatsapp'),
  ('00000000-0000-4000-8000-000000000195','00000000-0000-4000-8000-000000000095','Permanent Ban Test','affiliate-ban-095@invalid.example','08000000095','commission','approved',true,'v1',now(),now(),'00000000-0000-4000-8000-000000000096','whatsapp');

insert into public.affiliate_program_members(user_id,application_id,affiliate_code,affiliate_model,programme_start_date,status)
values
  ('00000000-0000-4000-8000-000000000094','00000000-0000-4000-8000-000000000194','TEST-RESTRICT-094','reseller',current_date,'active'),
  ('00000000-0000-4000-8000-000000000095','00000000-0000-4000-8000-000000000195','TEST-BAN-095','commission',current_date,'active');

insert into public.admin_profiles(user_id,role,is_active)
values ('00000000-0000-4000-8000-000000000096','owner',true);

do $$
begin
  if to_regprocedure('public.affiliate_program_owner_set_member_status(uuid,text,text,timestamptz)') is null then
    raise exception 'Owner account-control RPC with restriction expiry is missing.';
  end if;
  if not has_function_privilege('authenticated','public.affiliate_program_owner_set_member_status(uuid,text,text,timestamptz)','EXECUTE') then
    raise exception 'Authenticated owner must be able to call the guarded status RPC.';
  end if;
  if has_function_privilege('anon','public.affiliate_program_owner_set_member_status(uuid,text,text,timestamptz)','EXECUTE') then
    raise exception 'Anonymous users must not change affiliate status.';
  end if;
  if (select prosecdef from pg_proc where oid='public.affiliate_program_owner_set_member_status(uuid,text,text,timestamptz)'::regprocedure) is not true then
    raise exception 'Owner status RPC must execute with its secured definer privileges.';
  end if;
  if (select prosecdef from pg_proc where oid='public.affiliate_program_refresh_own_restriction()'::regprocedure) is not false then
    raise exception 'Member restriction refresh wrapper must be SECURITY INVOKER.';
  end if;
  if (select prosecdef from pg_proc where oid='public.affiliate_program_owner_expire_restrictions()'::regprocedure) is not false then
    raise exception 'Owner expiry wrapper must be SECURITY INVOKER.';
  end if;
  if has_function_privilege('anon','public.affiliate_program_refresh_own_restriction()','EXECUTE') then
    raise exception 'Anonymous users must not refresh affiliate restrictions.';
  end if;
  if has_function_privilege('anon','public.affiliate_program_owner_expire_restrictions()','EXECUTE') then
    raise exception 'Anonymous users must not run the owner expiry sweep.';
  end if;
end
$$;

-- The owner applies a timed restriction and a permanent ban.
select set_config('test.restriction_member_id',(select id::text from public.affiliate_program_members where affiliate_code='TEST-RESTRICT-094'),true);
select set_config('test.ban_member_id',(select id::text from public.affiliate_program_members where affiliate_code='TEST-BAN-095'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000096',true);
select public.affiliate_program_owner_set_member_status(
  current_setting('test.restriction_member_id')::uuid,
  'restricted',
  'A documented programme standards review is in progress.',
  now() + interval '7 days'
);
select public.affiliate_program_owner_set_member_status(
  current_setting('test.ban_member_id')::uuid,
  'banned',
  'Permanent removal following a verified serious programme breach.',
  null
);
reset role;

do $$
begin
  if (select status from public.affiliate_program_members where affiliate_code='TEST-RESTRICT-094') <> 'restricted' then
    raise exception 'Timed restriction was not applied.';
  end if;
  if (select restricted_until from public.affiliate_program_members where affiliate_code='TEST-RESTRICT-094') <= now() then
    raise exception 'Timed restriction did not save a future expiry.';
  end if;
  if (select restriction_reason from public.affiliate_program_members where affiliate_code='TEST-RESTRICT-094') not like 'A documented%' then
    raise exception 'Timed restriction reason was not stored.';
  end if;
  if (select status from public.affiliate_program_members where affiliate_code='TEST-BAN-095') <> 'banned' then
    raise exception 'Permanent ban was not applied.';
  end if;
  if (select restricted_until from public.affiliate_program_members where affiliate_code='TEST-BAN-095') is not null then
    raise exception 'Permanent ban must not have an expiry.';
  end if;
  if (select count(*) from public.affiliate_program_compliance_actions where member_id=(select id from public.affiliate_program_members where affiliate_code='TEST-RESTRICT-094') and action_type='temporarily_restricted') <> 1 then
    raise exception 'Temporary restriction notice was not saved in member history.';
  end if;
  if (select count(*) from public.affiliate_program_compliance_actions where member_id=(select id from public.affiliate_program_members where affiliate_code='TEST-BAN-095') and action_type='permanently_banned') <> 1 then
    raise exception 'Permanent ban notice was not saved in member history.';
  end if;
end
$$;

-- A member cannot lift an unexpired temporary restriction or their own permanent ban.
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000094',true);
select public.affiliate_program_refresh_own_restriction();
do $$
declare
  v_denied boolean := false;
begin
  begin
    perform public.affiliate_program_reactivate_own_account();
  exception when others then
    if position('Only an inactive affiliate membership can be reactivated' in sqlerrm)=0 then raise; end if;
    v_denied := true;
  end;
  if not v_denied then raise exception 'A member incorrectly self-reactivated a management restriction.'; end if;
end
$$;
reset role;

-- Owner expiry sweep restores an elapsed temporary restriction and records the notice.
update public.affiliate_program_members
set restricted_until=now()-interval '1 minute'
where affiliate_code='TEST-RESTRICT-094';

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000096',true);
select public.affiliate_program_owner_expire_restrictions();
reset role;

do $$
begin
  if (select status from public.affiliate_program_members where affiliate_code='TEST-RESTRICT-094') <> 'active' then
    raise exception 'Expired temporary restriction was not automatically lifted.';
  end if;
  if (select restricted_until from public.affiliate_program_members where affiliate_code='TEST-RESTRICT-094') is not null then
    raise exception 'Restriction expiry did not clear the end time.';
  end if;
  if (select count(*) from public.affiliate_program_compliance_actions where member_id=(select id from public.affiliate_program_members where affiliate_code='TEST-RESTRICT-094') and action_type='restriction_expired') <> 1 then
    raise exception 'Restriction expiry did not produce a member-visible notice.';
  end if;
  if (select status from public.affiliate_program_members where affiliate_code='TEST-BAN-095') <> 'banned' then
    raise exception 'Permanent ban was incorrectly expired.';
  end if;
  if (select maintenance_mode from public.affiliate_program_portal_settings where id='default') is not false then
    raise exception 'Maintenance mode must default to disabled.';
  end if;
end
$$;

rollback;
