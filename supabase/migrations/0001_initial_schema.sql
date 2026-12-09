-- ============================================================================
-- TheStage1 (Version 1) — Initial PostgreSQL / Supabase Schema
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Enum Types
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.gender_type as enum (
    'Male',
    'Female',
    'Non-binary',
    'Prefer not to say'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tshirt_size_type as enum ('S', 'M', 'L', 'XL');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.package_type as enum ('5k', '10k');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status_type as enum (
    'pending',
    'link_generated',
    'link_sent',
    'processing',
    'paid',
    'failed',
    'expired',
    'refunded'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_source_type as enum (
    'api',
    'bulk_csv',
    'manual',
    'mock'
  );
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 2. Tables
-- ----------------------------------------------------------------------------

-- A. Participants
create table if not exists public.participants (
  participant_id uuid primary key default gen_random_uuid(),
  registration_id text not null unique,
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  age smallint not null check (age between 10 and 100),
  gender public.gender_type not null,
  mobile text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  whatsapp text not null check (whatsapp ~ '^[6-9][0-9]{9}$'),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  city text not null check (char_length(trim(city)) between 2 and 100),
  emergency_contact text not null check (emergency_contact ~ '^[6-9][0-9]{9}$'),
  tshirt_size public.tshirt_size_type not null,
  package public.package_type not null,
  amount integer not null check (
    (package = '5k' and amount = 79900) or
    (package = '10k' and amount = 99900)
  ),
  payment_status public.payment_status_type not null default 'pending',
  privacy_consent boolean not null check (privacy_consent = true),
  privacy_consent_at timestamptz not null default now(),
  expires_at timestamptz not null default '2027-02-20T23:59:59+05:30'::timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_participants_created_at on public.participants (created_at desc);
create index if not exists idx_participants_expires_at on public.participants (expires_at);
create index if not exists idx_participants_payment_status on public.participants (payment_status);
create index if not exists idx_participants_package_size on public.participants (package, tshirt_size);
create index if not exists idx_participants_mobile on public.participants (mobile);
create index if not exists idx_participants_email on public.participants (lower(email));

-- B. Payment Attempts
create table if not exists public.payment_attempts (
  payment_id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants(participant_id) on delete cascade,
  merchant_reference_id text not null unique,
  provider_order_id text unique,
  amount integer not null check (amount in (79900, 99900)),
  payment_status public.payment_status_type not null default 'pending',
  transaction_id text unique,
  payment_link text,
  source public.payment_source_type not null default 'bulk_csv',
  raw_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_paid_requires_transaction
    check (payment_status <> 'paid' or (transaction_id is not null and length(trim(transaction_id)) > 0))
);

create index if not exists idx_payment_attempts_participant on public.payment_attempts (participant_id, created_at desc);
create index if not exists idx_payment_attempts_status on public.payment_attempts (payment_status);

-- C. Webhook Events (idempotent log)
create table if not exists public.webhook_events (
  event_id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,
  provider_order_id text,
  merchant_reference_id text,
  event_type text not null,
  signature_verified boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_webhook_events_order on public.webhook_events (provider_order_id);
create index if not exists idx_webhook_events_merchant_ref on public.webhook_events (merchant_reference_id);

-- D. Admin Audit Logs
create table if not exists public.admin_audit_logs (
  audit_id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null,
  admin_email text not null,
  action text not null,
  target_table text not null,
  target_id text not null,
  previous_state jsonb,
  new_state jsonb,
  reason text,
  ip_address text,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_logs_created on public.admin_audit_logs (created_at desc);
create index if not exists idx_admin_audit_logs_target on public.admin_audit_logs (target_table, target_id);

-- ----------------------------------------------------------------------------
-- 3. Updated-At Trigger
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_participants_updated_at on public.participants;
create trigger trg_participants_updated_at
before update on public.participants
for each row execute function public.set_updated_at();

drop trigger if exists trg_payment_attempts_updated_at on public.payment_attempts;
create trigger trg_payment_attempts_updated_at
before update on public.payment_attempts
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Atomic Registration + Cap Enforcement RPC
-- ----------------------------------------------------------------------------
create or replace function public.create_participant_registration(
  p_registration_id text,
  p_merchant_reference_id text,
  p_full_name text,
  p_age smallint,
  p_gender public.gender_type,
  p_mobile text,
  p_whatsapp text,
  p_email text,
  p_city text,
  p_emergency_contact text,
  p_tshirt_size public.tshirt_size_type,
  p_package public.package_type,
  p_payment_source public.payment_source_type default 'bulk_csv',
  p_max_capacity integer default 2000
)
returns table (
  participant_id uuid,
  registration_id text,
  payment_id uuid,
  merchant_reference_id text,
  amount integer,
  payment_status public.payment_status_type,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_amount integer;
  v_participant_id uuid;
  v_payment_id uuid;
  v_created_at timestamptz;
begin
  -- Serialize capacity check across concurrent requests
  perform pg_advisory_xact_lock(hashtext('thestage1_registration_capacity'));

  select count(*) into v_count from public.participants;
  if v_count >= p_max_capacity then
    raise exception 'CAPACITY_EXCEEDED: Registration limit of % reached', p_max_capacity
      using errcode = 'P0001';
  end if;

  v_amount := case
    when p_package = '5k' then 79900
    when p_package = '10k' then 99900
    else null
  end;

  if v_amount is null then
    raise exception 'INVALID_PACKAGE' using errcode = 'P0002';
  end if;

  insert into public.participants (
    registration_id,
    full_name,
    age,
    gender,
    mobile,
    whatsapp,
    email,
    city,
    emergency_contact,
    tshirt_size,
    package,
    amount,
    payment_status,
    privacy_consent
  ) values (
    p_registration_id,
    trim(p_full_name),
    p_age,
    p_gender,
    p_mobile,
    p_whatsapp,
    lower(trim(p_email)),
    trim(p_city),
    p_emergency_contact,
    p_tshirt_size,
    p_package,
    v_amount,
    'pending',
    true
  )
  returning participants.participant_id, participants.created_at
  into v_participant_id, v_created_at;

  insert into public.payment_attempts (
    participant_id,
    merchant_reference_id,
    amount,
    payment_status,
    source
  ) values (
    v_participant_id,
    p_merchant_reference_id,
    v_amount,
    'pending',
    p_payment_source
  )
  returning payment_attempts.payment_id
  into v_payment_id;

  return query select
    v_participant_id,
    p_registration_id,
    v_payment_id,
    p_merchant_reference_id,
    v_amount,
    'pending'::public.payment_status_type,
    v_created_at;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. Transactional Verified Payment Status Sync RPC
-- ----------------------------------------------------------------------------
create or replace function public.apply_verified_payment_transition(
  p_merchant_reference_id text,
  p_new_status public.payment_status_type,
  p_provider_order_id text default null,
  p_transaction_id text default null,
  p_payment_link text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempt public.payment_attempts%rowtype;
begin
  select * into v_attempt
  from public.payment_attempts
  where merchant_reference_id = p_merchant_reference_id
  for update;

  if not found then
    return false;
  end if;

  -- Never downgrade a verified paid payment except to refunded
  if v_attempt.payment_status = 'paid' and p_new_status not in ('paid', 'refunded') then
    return true;
  end if;

  if p_new_status = 'paid' and (p_transaction_id is null or length(trim(p_transaction_id)) = 0) then
    raise exception 'TRANSACTION_ID_REQUIRED_FOR_PAID' using errcode = 'P0003';
  end if;

  update public.payment_attempts
  set
    payment_status = p_new_status,
    provider_order_id = coalesce(p_provider_order_id, provider_order_id),
    transaction_id = coalesce(p_transaction_id, transaction_id),
    payment_link = coalesce(p_payment_link, payment_link),
    raw_metadata = raw_metadata || coalesce(p_metadata, '{}'::jsonb)
  where payment_id = v_attempt.payment_id;

  update public.participants
  set payment_status = p_new_status
  where participant_id = v_attempt.participant_id;

  return true;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.participants enable row level security;
alter table public.payment_attempts enable row level security;
alter table public.webhook_events enable row level security;
alter table public.admin_audit_logs enable row level security;

create or replace function public.is_stage1_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

create policy "admin_full_participants" on public.participants
  for all to authenticated
  using (public.is_stage1_admin())
  with check (public.is_stage1_admin());

create policy "admin_full_payment_attempts" on public.payment_attempts
  for all to authenticated
  using (public.is_stage1_admin())
  with check (public.is_stage1_admin());

create policy "admin_read_webhook_events" on public.webhook_events
  for select to authenticated
  using (public.is_stage1_admin());

create policy "admin_read_audit_logs" on public.admin_audit_logs
  for select to authenticated
  using (public.is_stage1_admin());

revoke all on function public.create_participant_registration from public, anon, authenticated;
grant execute on function public.create_participant_registration to service_role;

revoke all on function public.apply_verified_payment_transition from public, anon, authenticated;
grant execute on function public.apply_verified_payment_transition to service_role;

-- ----------------------------------------------------------------------------
-- 7. Automatic Data Retention & Deletion (Expires after Feb 20, 2027)
-- ----------------------------------------------------------------------------
create or replace function public.purge_expired_participants()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer := 0;
begin
  delete from public.participants
  where expires_at <= now();

  get diagnostics v_deleted = row_count;

  if v_deleted > 0 then
    insert into public.admin_audit_logs (
      admin_user_id,
      admin_email,
      action,
      target_table,
      target_id,
      new_state,
      reason
    ) values (
      '00000000-0000-0000-0000-000000000000'::uuid,
      'system-retention@thestage1.in',
      'AUTO_RETENTION_PURGE',
      'participants',
      'expired_after_2027_02_20',
      jsonb_build_object('deletedCount', v_deleted, 'purgedAt', now()),
      'Automatic participant data deletion after February 20, 2027 retention window'
    );
  end if;

  return v_deleted;
end;
$$;

revoke all on function public.purge_expired_participants from public, anon, authenticated;
grant execute on function public.purge_expired_participants to service_role;

-- Schedule daily automatic deletion if pg_cron is enabled on Supabase
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'thestage1_purge_expired_participants',
      '0 2 * * *',
      'select public.purge_expired_participants();'
    );
  end if;
exception when others then
  null;
end $$;
