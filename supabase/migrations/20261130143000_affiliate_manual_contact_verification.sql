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

commit;
