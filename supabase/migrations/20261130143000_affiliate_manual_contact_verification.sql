begin;

alter table public.affiliate_program_applications
  add column if not exists contact_verified_at timestamptz,
  add column if not exists contact_verified_by uuid references auth.users(id),
  add column if not exists contact_verification_method text
    check (contact_verification_method is null or contact_verification_method in ('phone','whatsapp')),
  add column if not exists contact_verification_note text;

create table if not exists public.affiliate_program_activation_tokens (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.affiliate_program_applications(id) on delete cascade,
  token_hash text not null unique,
  issued_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists affiliate_program_activation_tokens_application_idx
  on public.affiliate_program_activation_tokens(application_id, created_at desc);
alter table public.affiliate_program_activation_tokens enable row level security;
revoke all on public.affiliate_program_activation_tokens from public, anon, authenticated;
grant all on public.affiliate_program_activation_tokens to service_role;

grant select, update on public.affiliate_program_applications to authenticated;
grant update (contact_verified_at, contact_verified_by, contact_verification_method, contact_verification_note)
  on public.affiliate_program_applications to service_role;
grant select, update on public.affiliate_program_applications to service_role;
grant select, insert, update, delete on public.affiliate_program_members to service_role;
grant select, insert on public.affiliate_program_audit_log to service_role;
grant select, insert, delete on public.affiliate_program_recruitment_referrals to service_role;
grant usage, select on sequence public.affiliate_program_audit_log_id_seq to service_role;

-- Preserve referral attribution for public applications, but accept only a real affiliate code.
create schema if not exists private;
create or replace function private.affiliate_program_validate_application_referral()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if nullif(trim(new.referred_by_code), '') is not null then
    select m.affiliate_code into new.referred_by_code
    from public.affiliate_program_members m
    where upper(m.affiliate_code) = upper(trim(new.referred_by_code))
      and m.status = 'active'
    limit 1;
    -- Invalid or inactive codes are not attributed.
  end if;
  return new;
end;
$$;

drop trigger if exists affiliate_program_validate_application_referral on public.affiliate_program_applications;
create trigger affiliate_program_validate_application_referral
before insert or update of referred_by_code on public.affiliate_program_applications
for each row execute function private.affiliate_program_validate_application_referral();
revoke all on function private.affiliate_program_validate_application_referral() from public, anon, authenticated;

grant insert (referred_by_code) on public.affiliate_program_applications to anon, authenticated;
grant insert (user_id) on public.affiliate_program_applications to authenticated;

revoke all on function public.affiliate_program_approve_application(uuid) from public, anon, authenticated;
revoke all on function private.affiliate_program_approve_application(uuid) from public, anon, authenticated;
revoke all on function public.affiliate_program_activate_application(uuid, text, date) from public, anon, authenticated;

-- Database-level guard: no application-linked affiliate membership can be
-- created or re-linked until owner-recorded phone/WhatsApp verification exists.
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
  if new.application_id is null then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.application_id is not distinct from new.application_id
      and old.user_id is not distinct from new.user_id then
      return new;
    end if;
  end if;

  select * into v_application
  from public.affiliate_program_applications
  where id = new.application_id;

  if not found
    or v_application.status <> 'approved'
    or v_application.contact_verified_at is null
    or v_application.contact_verified_by is null
    or v_application.contact_verification_method is null
    or v_application.contact_verification_method not in ('phone','whatsapp')
    or v_application.responsibilities_accepted is distinct from true
    or v_application.responsibilities_version is null
    or v_application.responsibilities_accepted_at is null then
    raise exception 'Affiliate membership requires an approved application, accepted responsibilities and recorded phone/WhatsApp verification.';
  end if;

  if v_application.user_id is not null and v_application.user_id <> new.user_id then
    raise exception 'The affiliate sign-in account does not match the account linked to this application.';
  end if;

  select lower(u.email), u.email_confirmed_at into v_account_email, v_email_confirmed_at
  from auth.users u
  where u.id = new.user_id;

  if v_account_email is null or v_account_email <> lower(v_application.email) then
    raise exception 'The affiliate sign-in email must match the verified application email.';
  end if;
  if v_email_confirmed_at is null then
    raise exception 'The affiliate sign-in account must complete secure activation before membership can be created.';
  end if;

  return new;
end;
$affiliate_manual_guard$;

revoke all on function private.enforce_affiliate_application_manual_verification() from public, anon, authenticated;
drop trigger if exists affiliate_members_require_manual_application_verification on public.affiliate_program_members;
create trigger affiliate_members_require_manual_application_verification
before insert or update of application_id, user_id on public.affiliate_program_members
for each row execute function private.enforce_affiliate_application_manual_verification();

commit;
