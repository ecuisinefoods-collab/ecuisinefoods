begin;

alter table public.affiliate_program_applications
  drop constraint if exists affiliate_program_applications_contact_verification_method_check;
alter table public.affiliate_program_applications
  drop constraint if exists affiliate_program_application_contact_verification_method_check;

alter table public.affiliate_program_applications
  add constraint affiliate_program_applications_contact_verification_method_check
  check (contact_verification_method is null or contact_verification_method in ('phone','whatsapp','admin_approval'));

create or replace function private.enforce_affiliate_application_manual_verification()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $affiliate_manual_guard$
declare
  v_application public.affiliate_program_applications%rowtype;
  v_account_email text;
  v_email_confirmed_at timestamptz;
begin
  if new.application_id is null then return new; end if;
  if tg_op = 'UPDATE' and old.application_id is not distinct from new.application_id
    and old.user_id is not distinct from new.user_id then return new; end if;

  select * into v_application from public.affiliate_program_applications where id = new.application_id;
  if not found or v_application.status <> 'approved'
    or v_application.contact_verified_at is null
    or v_application.contact_verified_by is null
    or v_application.contact_verification_method is null
    or v_application.contact_verification_method not in ('phone','whatsapp','admin_approval')
    or v_application.responsibilities_accepted is distinct from true
    or v_application.responsibilities_version is null
    or v_application.responsibilities_accepted_at is null then
    raise exception 'Affiliate membership requires an approved application and accepted responsibilities.';
  end if;

  if v_application.user_id is not null and v_application.user_id <> new.user_id then
    raise exception 'The affiliate sign-in account does not match the account linked to this application.';
  end if;

  select lower(u.email), u.email_confirmed_at into v_account_email, v_email_confirmed_at
  from auth.users u where u.id = new.user_id;
  if v_account_email is null or v_account_email <> lower(v_application.email) then
    raise exception 'The affiliate sign-in email must match the application email.';
  end if;
  if v_email_confirmed_at is null then
    raise exception 'The affiliate sign-in account must complete secure activation before membership can be created.';
  end if;
  return new;
end;
$affiliate_manual_guard$;

revoke all on function private.enforce_affiliate_application_manual_verification() from public, anon, authenticated;

commit;
