begin;

insert into auth.users(id,email,email_confirmed_at)
values
  ('00000000-0000-4000-8000-000000000091','affiliate-self-service-091@invalid.example',now()),
  ('00000000-0000-4000-8000-000000000092','affiliate-managed-inactive-092@invalid.example',now()),
  ('00000000-0000-4000-8000-000000000093','affiliate-owner-093@invalid.example',now());

insert into public.affiliate_program_applications(
  id,user_id,full_name,email,phone,requested_model,status,responsibilities_accepted,responsibilities_version,responsibilities_accepted_at,contact_verified_at,contact_verified_by,contact_verification_method
)
values
  ('00000000-0000-4000-8000-000000000191','00000000-0000-4000-8000-000000000091','Original Affiliate Name','affiliate-self-service-091@invalid.example','08000000091','reseller','approved',true,'v1',now(),now(),'00000000-0000-4000-8000-000000000093','whatsapp'),
  ('00000000-0000-4000-8000-000000000192','00000000-0000-4000-8000-000000000092','Managed Inactive Name','affiliate-managed-inactive-092@invalid.example','08000000092','commission','approved',true,'v1',now(),now(),'00000000-0000-4000-8000-000000000093','whatsapp');

insert into public.affiliate_program_members(
  user_id,application_id,affiliate_code,affiliate_model,programme_start_date,status
)
values
  ('00000000-0000-4000-8000-000000000091','00000000-0000-4000-8000-000000000191','TEST-SELF-SERVICE-091','reseller',current_date,'active'),
  ('00000000-0000-4000-8000-000000000092','00000000-0000-4000-8000-000000000192','TEST-MANAGED-INACTIVE-092','commission',current_date,'active');

insert into public.admin_profiles(user_id,role,is_active)
values ('00000000-0000-4000-8000-000000000093','owner',true);

do $$
begin
  if not has_function_privilege('authenticated','public.affiliate_program_reactivate_own_account()','EXECUTE') then
    raise exception 'Authenticated affiliates must be able to request self-reactivation.';
  end if;
  if not has_function_privilege('authenticated','public.affiliate_program_update_own_name(text)','EXECUTE') then
    raise exception 'Authenticated affiliates must be able to update their own display name.';
  end if;
  if has_function_privilege('anon','public.affiliate_program_reactivate_own_account()','EXECUTE') then
    raise exception 'Anonymous users must not be able to self-reactivate.';
  end if;
  if has_function_privilege('anon','public.affiliate_program_update_own_name(text)','EXECUTE') then
    raise exception 'Anonymous users must not be able to edit affiliate names.';
  end if;
  if (select prosecdef from pg_proc where oid='public.affiliate_program_reactivate_own_account()'::regprocedure) then
    raise exception 'The public self-reactivation wrapper must be SECURITY INVOKER.';
  end if;
  if (select prosecdef from pg_proc where oid='public.affiliate_program_update_own_name(text)'::regprocedure) then
    raise exception 'The public profile-edit wrapper must be SECURITY INVOKER.';
  end if;
end
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000091',true);
select public.affiliate_program_update_own_name('  Updated   Affiliate Name  ');
select public.affiliate_program_deactivate_own_account();
reset role;

do $$
begin
  if (select full_name from public.affiliate_program_applications where id='00000000-0000-4000-8000-000000000191') <> 'Updated Affiliate Name' then
    raise exception 'The affiliate name did not update in the linked application profile.';
  end if;
  if (select status from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000091') <> 'inactive' then
    raise exception 'Self-deactivation did not set the member inactive.';
  end if;
  if (select self_deactivated_at from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000091') is null then
    raise exception 'Self-deactivation did not mark the voluntary deactivation.';
  end if;
end
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000091',true);
select public.affiliate_program_reactivate_own_account();
reset role;

do $$
begin
  if (select status from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000091') <> 'active' then
    raise exception 'A voluntarily deactivated affiliate could not reactivate their own membership.';
  end if;
  if (select self_deactivated_at from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000091') is not null then
    raise exception 'The voluntary deactivation marker was not cleared after reactivation.';
  end if;
  if (select count(*) from public.affiliate_program_compliance_actions where member_id=(select id from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000091') and action_type in ('inactivated','reactivated')) <> 2 then
    raise exception 'Self-deactivation and self-reactivation were not both added to compliance history.';
  end if;
end
$$;

-- Legacy and owner-set inactive accounts can be reactivated after successful sign-in.
-- Formal restrictions use restricted/banned/suspended/exited and remain owner-controlled.
update public.affiliate_program_members
set status='inactive',self_deactivated_at=null,updated_at=now()
where user_id='00000000-0000-4000-8000-000000000092';

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000092',true);
select public.affiliate_program_reactivate_own_account();
reset role;

do $body$
begin
  if (select status from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000092') <> 'active' then
    raise exception 'An inactive affiliate account without a self-deactivation marker could not be reactivated.';
  end if;
  if (select self_deactivated_at from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000092') is not null then
    raise exception 'Reactivation did not clear the inactive account marker.';
  end if;
end
$body$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000093',true);
select public.affiliate_program_owner_set_member_status(
  (select id from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000092'),
  'active',
  'Owner reviewed the account and approved reactivation.'
);

do $$
begin
  if (select status from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000092') <> 'active' then
    raise exception 'The owner could not reactivate an affiliate account.';
  end if;
  if (select self_deactivated_at from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000092') is not null then
    raise exception 'Owner reactivation did not clear the voluntary deactivation marker.';
  end if;
end
$$;

-- A later owner decision must override an affiliate's own pending self-reactivation,
-- even when the displayed status is already inactive.
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000091',true);
select public.affiliate_program_deactivate_own_account();
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000093',true);
select public.affiliate_program_owner_set_member_status(
  (select id from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000091'),
  'restricted',
  'Owner applied a temporary conduct restriction after review.',
  now() + interval '7 days'
);

do $$
begin
  if (select self_deactivated_at from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000091') is not null then
    raise exception 'The owner restriction did not clear the self-deactivation marker.';
  end if;
  if (select status from public.affiliate_program_members where user_id='00000000-0000-4000-8000-000000000091') <> 'restricted' then
    raise exception 'The owner restriction was not applied.';
  end if;
end
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000091',true);
do $$
declare
  v_denied boolean := false;
begin
  begin
    perform public.affiliate_program_reactivate_own_account();
  exception when others then
    if position('Only an inactive affiliate membership can be reactivated' in sqlerrm) = 0 then
      raise;
    end if;
    v_denied := true;
  end;
  if not v_denied then
    raise exception 'An affiliate improperly reversed an owner-imposed temporary restriction.';
  end if;
end
$$;
reset role;

rollback;
