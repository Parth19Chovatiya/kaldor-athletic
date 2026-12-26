-- ============================================================================
-- KALDOR ATHLETIC — PostgreSQL Schema, RLS Policies & Atomic RPCs
-- Target: Supabase (PostgreSQL 15+)
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Core Tables
-- ----------------------------------------------------------------------------

create table if not exists public.gyms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  city text not null,
  address text not null,
  gstin text not null,
  capacity integer not null default 85 check (capacity > 0),
  floor_status_override text not null default 'auto'
    check (floor_status_override in ('auto', 'busy', 'full')),
  floor_status_expires_at timestamptz,
  floor_status_note text not null default '',
  quiet_window text not null default '11:30 AM – 4:00 PM IST',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  code text not null,
  name text not null,
  tagline text not null default '',
  price_inr integer not null check (price_inr > 0),
  duration_days integer not null check (duration_days > 0),
  access_window text not null default 'All Hours (5:00 AM – 11:00 PM)',
  allowed_slot text not null default 'Flexible'
    check (allowed_slot in ('Morning Peak', 'Midday Idle', 'Evening Peak', 'Late Iron', 'Flexible')),
  pt_credits integer not null default 0 check (pt_credits >= 0),
  freeze_days integer not null default 0 check (freeze_days >= 0),
  featured boolean not null default false,
  active boolean not null default true,
  features jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (gym_id, code)
);

create table if not exists public.gym_memberships (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  member_code text not null,
  full_name text not null,
  email text,
  phone text not null,
  role text not null default 'member'
    check (role in ('owner', 'reception', 'coach', 'member')),
  plan_id uuid references public.plans(id) on delete set null,
  status text not null default 'pending'
    check (status in ('active', 'overdue', 'frozen', 'pending')),
  assigned_slot text not null default 'Flexible'
    check (assigned_slot in ('Morning Peak', 'Midday Idle', 'Evening Peak', 'Late Iron', 'Flexible')),
  valid_until timestamptz,
  pt_credits_remaining integer not null default 0 check (pt_credits_remaining >= 0),
  freeze_days_used integer not null default 0 check (freeze_days_used >= 0),
  compliance_streak integer not null default 0 check (compliance_streak >= 0),
  coach_name text,
  last_checkin_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (gym_id, member_code)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  membership_id uuid not null references public.gym_memberships(id) on delete cascade,
  plan_id uuid not null references public.plans(id) on delete restrict,
  amount_inr integer not null check (amount_inr > 0),
  utr_number text not null,
  payer_upi_id text,
  proof_url text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  idempotency_key text,
  rejection_reason text,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (gym_id, utr_number),
  unique (gym_id, idempotency_key)
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  payment_id uuid not null unique references public.payments(id) on delete restrict,
  membership_id uuid not null references public.gym_memberships(id) on delete restrict,
  invoice_number text not null unique,
  gym_name_snapshot text not null,
  gym_gstin_snapshot text not null,
  gym_address_snapshot text not null,
  member_name_snapshot text not null,
  member_code_snapshot text not null,
  member_phone_snapshot text not null,
  plan_name_snapshot text not null,
  utr_snapshot text not null,
  taxable_value_inr numeric(12,2) not null check (taxable_value_inr >= 0),
  cgst_rate numeric(5,2) not null default 9.00,
  cgst_amount_inr numeric(12,2) not null check (cgst_amount_inr >= 0),
  sgst_rate numeric(5,2) not null default 9.00,
  sgst_amount_inr numeric(12,2) not null check (sgst_amount_inr >= 0),
  total_inr numeric(12,2) not null check (total_inr >= 0),
  status text not null default 'PAID' check (status = 'PAID'),
  issued_at timestamptz not null default now()
);

create table if not exists public.check_ins (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  membership_id uuid not null references public.gym_memberships(id) on delete cascade,
  method text not null check (method in ('qr', 'manual', 'kiosk_pin', 'offline_replay')),
  status text not null check (status in ('allowed', 'denied', 'override_allowed')),
  zone text not null default 'Free Weights'
    check (zone in ('Free Weights', 'Power Racks', 'Cardio Deck', 'Functional Turf')),
  nonce text,
  slot_mismatch boolean not null default false,
  overdue_flag boolean not null default false,
  override_reason text,
  checked_in_by uuid references auth.users(id) on delete set null,
  checked_in_at timestamptz not null default now(),
  unique (gym_id, nonce)
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  actor_label text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  reason text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  full_name text not null,
  phone text not null,
  email text,
  goal text not null default 'Strength & Hypertrophy',
  preferred_slot text not null default 'Morning Peak',
  source text not null default 'hero_modal',
  status text not null default 'new'
    check (status in ('new', 'contacted', 'booked', 'converted')),
  created_at timestamptz not null default now()
);

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  membership_id uuid not null references public.gym_memberships(id) on delete cascade,
  workout_date date not null default current_date,
  title text not null,
  exercises jsonb not null default '[]'::jsonb,
  macros jsonb not null default '{"protein":160,"carbs":240,"fats":65,"calories":2185}'::jsonb,
  diet_items jsonb not null default '[]'::jsonb,
  weekly_split jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (gym_id, membership_id, workout_date)
);

create table if not exists public.floor_waitlist (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  membership_id uuid references public.gym_memberships(id) on delete set null,
  phone text not null,
  member_name text not null,
  channel text not null default 'whatsapp' check (channel in ('whatsapp')),
  status text not null default 'waiting' check (status in ('waiting', 'notified', 'cancelled')),
  created_at timestamptz not null default now(),
  notified_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 2. Performance Indexes (per supabase-postgres-best-practices)
-- ----------------------------------------------------------------------------

create index if not exists idx_plans_gym_active on public.plans (gym_id) where active = true;
create index if not exists idx_memberships_gym_user on public.gym_memberships (gym_id, user_id);
create index if not exists idx_memberships_gym_phone on public.gym_memberships (gym_id, phone);
create index if not exists idx_payments_gym_pending on public.payments (gym_id, created_at desc) where status = 'pending';
create index if not exists idx_invoices_gym_member on public.invoices (gym_id, membership_id, issued_at desc);
create index if not exists idx_checkins_gym_time on public.check_ins (gym_id, checked_in_at desc);
create index if not exists idx_audit_logs_gym_time on public.audit_logs (gym_id, created_at desc);
create index if not exists idx_leads_gym_time on public.leads (gym_id, created_at desc);
create index if not exists idx_workouts_gym_member_date on public.workouts (gym_id, membership_id, workout_date desc);
create index if not exists idx_waitlist_gym_waiting on public.floor_waitlist (gym_id) where status = 'waiting';

-- ----------------------------------------------------------------------------
-- 3. Authorization Helper Functions (initPlan-friendly)
-- ----------------------------------------------------------------------------

create or replace function public.is_gym_member(p_gym_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.gym_memberships gm
    where gm.gym_id = p_gym_id
      and gm.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_gym_role(p_gym_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.gym_memberships gm
    where gm.gym_id = p_gym_id
      and gm.user_id = (select auth.uid())
      and gm.role = any(p_roles)
  );
$$;

-- ----------------------------------------------------------------------------
-- 4. Enable Strict Per-gym_id Row-Level Security (RLS)
-- ----------------------------------------------------------------------------

alter table public.gyms enable row level security;
alter table public.plans enable row level security;
alter table public.gym_memberships enable row level security;
alter table public.payments enable row level security;
alter table public.invoices enable row level security;
alter table public.check_ins enable row level security;
alter table public.audit_logs enable row level security;
alter table public.leads enable row level security;
alter table public.workouts enable row level security;
alter table public.floor_waitlist enable row level security;

-- Gyms: public read for live status banner; staff update via RPC or owner policy
create policy "gyms_public_read" on public.gyms
  for select to anon, authenticated using (true);
create policy "gyms_owner_update" on public.gyms
  for update to authenticated
  using (public.is_gym_role(id, array['owner', 'reception']))
  with check (public.is_gym_role(id, array['owner', 'reception']));

-- Plans: public read active plans; owner manages CRUD
create policy "plans_public_read" on public.plans
  for select to anon, authenticated using (active = true or public.is_gym_role(gym_id, array['owner']));
create policy "plans_owner_insert" on public.plans
  for insert to authenticated with check (public.is_gym_role(gym_id, array['owner']));
create policy "plans_owner_update" on public.plans
  for update to authenticated
  using (public.is_gym_role(gym_id, array['owner']))
  with check (public.is_gym_role(gym_id, array['owner']));
create policy "plans_owner_delete" on public.plans
  for delete to authenticated using (public.is_gym_role(gym_id, array['owner']));

-- Memberships: member reads self; staff reads gym roster
create policy "memberships_select" on public.gym_memberships
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_gym_role(gym_id, array['owner', 'reception', 'coach'])
  );
create policy "memberships_staff_update" on public.gym_memberships
  for update to authenticated
  using (public.is_gym_role(gym_id, array['owner', 'reception', 'coach']))
  with check (public.is_gym_role(gym_id, array['owner', 'reception', 'coach']));

-- Payments: member reads/submits own; owner manages approvals
create policy "payments_select" on public.payments
  for select to authenticated
  using (
    membership_id in (
      select id from public.gym_memberships where user_id = (select auth.uid())
    )
    or public.is_gym_role(gym_id, array['owner', 'reception'])
  );
create policy "payments_member_insert" on public.payments
  for insert to authenticated
  with check (
    membership_id in (
      select id from public.gym_memberships
      where user_id = (select auth.uid()) and gym_id = payments.gym_id
    )
  );
create policy "payments_owner_update" on public.payments
  for update to authenticated
  using (public.is_gym_role(gym_id, array['owner']))
  with check (public.is_gym_role(gym_id, array['owner']));

-- Invoices: immutable snapshots; member reads own; owner reads all
create policy "invoices_select" on public.invoices
  for select to authenticated
  using (
    membership_id in (
      select id from public.gym_memberships where user_id = (select auth.uid())
    )
    or public.is_gym_role(gym_id, array['owner', 'reception'])
  );

-- Check-ins: staff reads gym check-ins; member reads own
create policy "checkins_select" on public.check_ins
  for select to authenticated
  using (
    membership_id in (
      select id from public.gym_memberships where user_id = (select auth.uid())
    )
    or public.is_gym_role(gym_id, array['owner', 'reception', 'coach'])
  );

-- Audit logs: append-only, staff read
create policy "audit_logs_select" on public.audit_logs
  for select to authenticated
  using (public.is_gym_role(gym_id, array['owner', 'reception']));

-- Leads: anyone can submit trial pass lead; staff reads/updates
create policy "leads_public_insert" on public.leads
  for insert to anon, authenticated with check (true);
create policy "leads_staff_select" on public.leads
  for select to authenticated
  using (public.is_gym_role(gym_id, array['owner', 'reception']));
create policy "leads_staff_update" on public.leads
  for update to authenticated
  using (public.is_gym_role(gym_id, array['owner', 'reception']))
  with check (public.is_gym_role(gym_id, array['owner', 'reception']));

-- Workouts: member reads/toggles own; coach/owner assigns
create policy "workouts_select" on public.workouts
  for select to authenticated
  using (
    membership_id in (
      select id from public.gym_memberships where user_id = (select auth.uid())
    )
    or public.is_gym_role(gym_id, array['owner', 'coach'])
  );
create policy "workouts_coach_write" on public.workouts
  for all to authenticated
  using (public.is_gym_role(gym_id, array['owner', 'coach']))
  with check (public.is_gym_role(gym_id, array['owner', 'coach']));

-- Floor waitlist: authenticated members can opt in; staff manages notifications
create policy "waitlist_insert" on public.floor_waitlist
  for insert to authenticated with check (public.is_gym_member(gym_id));
create policy "waitlist_select" on public.floor_waitlist
  for select to authenticated
  using (
    membership_id in (
      select id from public.gym_memberships where user_id = (select auth.uid())
    )
    or public.is_gym_role(gym_id, array['owner', 'reception'])
  );

-- ----------------------------------------------------------------------------
-- 5. Atomic Idempotent RPCs
-- ----------------------------------------------------------------------------

-- 5a. approve_payment_rpc — Idempotent UPI approval -> immutable GST invoice -> unlock member
create or replace function public.approve_payment_rpc(
  p_gym_id uuid,
  p_payment_id uuid,
  p_actor_id uuid default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
  v_gym public.gyms%rowtype;
  v_plan public.plans%rowtype;
  v_member public.gym_memberships%rowtype;
  v_existing_invoice public.invoices%rowtype;
  v_invoice public.invoices%rowtype;
  v_taxable numeric(12,2);
  v_cgst numeric(12,2);
  v_sgst numeric(12,2);
  v_invoice_number text;
  v_new_valid_until timestamptz;
begin
  select * into v_payment
  from public.payments
  where id = p_payment_id and gym_id = p_gym_id
  for update;

  if not found then
    raise exception 'Payment not found for gym';
  end if;

  -- Idempotency guard: if already approved, return existing invoice without double counting
  if v_payment.status = 'approved' then
    select * into v_existing_invoice
    from public.invoices
    where payment_id = v_payment.id;

    return jsonb_build_object(
      'already_approved', true,
      'payment_id', v_payment.id,
      'invoice', to_jsonb(v_existing_invoice)
    );
  end if;

  if v_payment.status = 'rejected' then
    raise exception 'Cannot approve a rejected payment';
  end if;

  select * into v_gym from public.gyms where id = p_gym_id;
  select * into v_plan from public.plans where id = v_payment.plan_id and gym_id = p_gym_id;
  select * into v_member from public.gym_memberships where id = v_payment.membership_id and gym_id = p_gym_id for update;

  -- Compute GST-inclusive breakdown (18% GST = 9% CGST + 9% SGST)
  v_taxable := round(v_payment.amount_inr / 1.18, 2);
  v_cgst := round(v_taxable * 0.09, 2);
  v_sgst := round(v_payment.amount_inr - v_taxable - v_cgst, 2);

  v_invoice_number := format(
    'KIN-%s-%s',
    to_char(now(), 'YYYYMM'),
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  );

  update public.payments
  set status = 'approved',
      approved_by = p_actor_id,
      approved_at = now(),
      idempotency_key = coalesce(p_idempotency_key, idempotency_key)
  where id = v_payment.id;

  v_new_valid_until := greatest(coalesce(v_member.valid_until, now()), now()) + make_interval(days => v_plan.duration_days);

  update public.gym_memberships
  set status = 'active',
      plan_id = v_plan.id,
      assigned_slot = v_plan.allowed_slot,
      valid_until = v_new_valid_until,
      pt_credits_remaining = pt_credits_remaining + v_plan.pt_credits,
      updated_at = now()
  where id = v_member.id;

  insert into public.invoices (
    gym_id, payment_id, membership_id, invoice_number,
    gym_name_snapshot, gym_gstin_snapshot, gym_address_snapshot,
    member_name_snapshot, member_code_snapshot, member_phone_snapshot,
    plan_name_snapshot, utr_snapshot,
    taxable_value_inr, cgst_rate, cgst_amount_inr,
    sgst_rate, sgst_amount_inr, total_inr, status
  ) values (
    p_gym_id, v_payment.id, v_member.id, v_invoice_number,
    v_gym.name, v_gym.gstin, v_gym.address,
    v_member.full_name, v_member.member_code, v_member.phone,
    v_plan.name, v_payment.utr_number,
    v_taxable, 9.00, v_cgst,
    9.00, v_sgst, v_payment.amount_inr, 'PAID'
  )
  returning * into v_invoice;

  insert into public.audit_logs (
    gym_id, actor_id, actor_label, action, entity_type, entity_id, reason, metadata
  ) values (
    p_gym_id,
    p_actor_id,
    coalesce(p_actor_id::text, 'billing_rpc'),
    'PAYMENT_APPROVED',
    'payment',
    v_payment.id::text,
    format('Approved UTR %s and issued GST invoice %s', v_payment.utr_number, v_invoice_number),
    jsonb_build_object('amount_inr', v_payment.amount_inr, 'invoice_number', v_invoice_number, 'valid_until', v_new_valid_until)
  );

  return jsonb_build_object(
    'already_approved', false,
    'payment_id', v_payment.id,
    'valid_until', v_new_valid_until,
    'invoice', to_jsonb(v_invoice)
  );
end;
$$;

-- 5b. record_checkin_rpc — Atomic check-in with nonce replay check, overdue & slot checks
create or replace function public.record_checkin_rpc(
  p_gym_id uuid,
  p_membership_id uuid,
  p_method text,
  p_zone text default 'Free Weights',
  p_nonce text default null,
  p_override_reason text default null,
  p_actor_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.gym_memberships%rowtype;
  v_existing public.check_ins%rowtype;
  v_overdue boolean := false;
  v_slot_mismatch boolean := false;
  v_hour integer;
  v_status text := 'allowed';
  v_checkin public.check_ins%rowtype;
begin
  -- Replay check on QR nonce
  if p_nonce is not null then
    select * into v_existing
    from public.check_ins
    where gym_id = p_gym_id and nonce = p_nonce;

    if found then
      return jsonb_build_object('status', 'replay_blocked', 'checkin', to_jsonb(v_existing));
    end if;
  end if;

  select * into v_member
  from public.gym_memberships
  where id = p_membership_id and gym_id = p_gym_id
  for update;

  if not found then
    raise exception 'Member not found';
  end if;

  v_overdue := (v_member.status in ('overdue', 'frozen', 'pending'))
    or (v_member.valid_until is null)
    or (v_member.valid_until < now());

  -- Slot window check in IST (UTC+5:30)
  v_hour := extract(hour from (now() at time zone 'Asia/Kolkata'))::integer;
  if v_member.assigned_slot = 'Midday Idle' and (v_hour < 11 or v_hour >= 16) then
    v_slot_mismatch := true;
  elsif v_member.assigned_slot = 'Morning Peak' and (v_hour < 5 or v_hour >= 11) then
    v_slot_mismatch := true;
  elsif v_member.assigned_slot = 'Evening Peak' and (v_hour < 16 or v_hour >= 21) then
    v_slot_mismatch := true;
  elsif v_member.assigned_slot = 'Late Iron' and (v_hour < 20 or v_hour >= 23) then
    v_slot_mismatch := true;
  end if;

  if (v_overdue or v_slot_mismatch) then
    if coalesce(trim(p_override_reason), '') = '' then
      v_status := 'denied';
    else
      v_status := 'override_allowed';
    end if;
  end if;

  insert into public.check_ins (
    gym_id, membership_id, method, status, zone, nonce,
    slot_mismatch, overdue_flag, override_reason, checked_in_by
  ) values (
    p_gym_id, v_member.id, p_method, v_status, p_zone, p_nonce,
    v_slot_mismatch, v_overdue, nullif(trim(p_override_reason), ''), p_actor_id
  )
  returning * into v_checkin;

  if v_status in ('allowed', 'override_allowed') then
    update public.gym_memberships
    set last_checkin_at = now(), updated_at = now()
    where id = v_member.id;
  end if;

  if v_status = 'override_allowed' or v_status = 'denied' then
    insert into public.audit_logs (
      gym_id, actor_id, actor_label, action, entity_type, entity_id, reason, metadata
    ) values (
      p_gym_id,
      p_actor_id,
      coalesce(p_actor_id::text, 'gate_rpc'),
      case when v_status = 'override_allowed' then 'CHECKIN_OVERRIDE' else 'CHECKIN_DENIED' end,
      'check_in',
      v_checkin.id::text,
      coalesce(nullif(trim(p_override_reason), ''), 'Access blocked by gate policy'),
      jsonb_build_object('member_code', v_member.member_code, 'overdue', v_overdue, 'slot_mismatch', v_slot_mismatch)
    );
  end if;

  return jsonb_build_object(
    'status', v_status,
    'overdue', v_overdue,
    'slot_mismatch', v_slot_mismatch,
    'checkin', to_jsonb(v_checkin)
  );
end;
$$;

-- 5c. set_floor_status_rpc — 1-click Auto / Busy / Full override with expiry & audit log
create or replace function public.set_floor_status_rpc(
  p_gym_id uuid,
  p_mode text,
  p_expires_minutes integer default null,
  p_note text default '',
  p_actor_id uuid default null
)
returns public.gyms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expires timestamptz := null;
  v_gym public.gyms%rowtype;
begin
  if p_mode not in ('auto', 'busy', 'full') then
    raise exception 'Invalid floor status mode';
  end if;

  if p_mode <> 'auto' and p_expires_minutes is not null and p_expires_minutes > 0 then
    v_expires := now() + make_interval(mins => p_expires_minutes);
  end if;

  update public.gyms
  set floor_status_override = p_mode,
      floor_status_expires_at = v_expires,
      floor_status_note = coalesce(p_note, ''),
      updated_at = now()
  where id = p_gym_id
  returning * into v_gym;

  if not found then
    raise exception 'Gym not found';
  end if;

  insert into public.audit_logs (
    gym_id, actor_id, actor_label, action, entity_type, entity_id, reason, metadata
  ) values (
    p_gym_id,
    p_actor_id,
    coalesce(p_actor_id::text, 'floor_rpc'),
    'FLOOR_STATUS_CHANGED',
    'gym',
    p_gym_id::text,
    format('Floor status set to %s%s', upper(p_mode), case when v_expires is not null then format(' for %sm', p_expires_minutes) else '' end),
    jsonb_build_object('mode', p_mode, 'expires_at', v_expires, 'note', p_note)
  );

  return v_gym;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Supabase Realtime Publication
-- ----------------------------------------------------------------------------

alter publication supabase_realtime add table public.gyms;
alter publication supabase_realtime add table public.check_ins;
alter publication supabase_realtime add table public.payments;
alter publication supabase_realtime add table public.floor_waitlist;
