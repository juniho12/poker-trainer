-- ════════════════════════════════════════════════════════════════════════════
-- Migration 0003 — Subscriptions, Influencers, Commissions (Phase 3)
-- ────────────────────────────────────────────────────────────────────────────
-- Estruturas pra integração com Asaas:
--   • profiles.cpf + profiles.asaas_customer_id (referência do customer no Asaas)
--   • influencers — cadastro de afiliados com cupom + comissão
--   • subscriptions — espelho local das assinaturas do Asaas
--   • commission_events — 1 linha por pagamento recebido de user referido
--   • asaas_webhook_events — dedup de webhooks (idempotência)
-- ════════════════════════════════════════════════════════════════════════════

-- ── 1. profiles: campos extra ──────────────────────────────────────────────
alter table public.profiles add column if not exists cpf text;
alter table public.profiles add column if not exists asaas_customer_id text;

create index if not exists profiles_asaas_customer_idx
  on public.profiles (asaas_customer_id)
  where asaas_customer_id is not null;

-- ── 2. influencers ─────────────────────────────────────────────────────────
create table if not exists public.influencers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text,
  code text not null unique,
  discount_pct numeric(5,2) not null default 5.0  check (discount_pct >= 0 and discount_pct <= 100),
  commission_pct numeric(5,2) not null default 10.0 check (commission_pct >= 0 and commission_pct <= 100),
  active boolean not null default true,
  payout_method text check (payout_method in (null,'pix','transfer','manual')),
  payout_destination text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists influencers_active_code_idx
  on public.influencers (code) where active = true;
create index if not exists influencers_user_id_idx on public.influencers (user_id);

create trigger influencers_touch_updated_at
  before update on public.influencers
  for each row execute function public.touch_updated_at();

-- ── 3. subscriptions ───────────────────────────────────────────────────────
create table if not exists public.subscriptions (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  asaas_customer_id text,
  asaas_subscription_id text unique,
  plan text not null check (plan in ('monthly','quarterly','annual')),
  status text not null default 'pending'
    check (status in ('pending','active','past_due','canceled')),
  value numeric(10,2) not null,            -- valor com desconto aplicado
  base_value numeric(10,2) not null,       -- valor sem desconto
  discount_pct numeric(5,2) not null default 0,
  influencer_id uuid references public.influencers(id) on delete set null,
  influencer_code text,                     -- snapshot do código pra histórico
  last_invoice_url text,                   -- URL Asaas pra próxima cobrança não paga
  next_due_date date,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscriptions_user_id_idx on public.subscriptions (user_id);
create index if not exists subscriptions_status_idx on public.subscriptions (status);
create index if not exists subscriptions_asaas_sub_idx on public.subscriptions (asaas_subscription_id);

create trigger subscriptions_touch_updated_at
  before update on public.subscriptions
  for each row execute function public.touch_updated_at();

-- ── 4. commission_events ───────────────────────────────────────────────────
create table if not exists public.commission_events (
  id bigserial primary key,
  influencer_id uuid not null references public.influencers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_id bigint references public.subscriptions(id) on delete set null,
  asaas_payment_id text unique,            -- idempotência
  payment_value numeric(10,2) not null,    -- valor pago pelo user
  commission_pct numeric(5,2) not null,
  commission_value numeric(10,2) not null, -- = payment_value * commission_pct / 100
  paid_to_influencer boolean not null default false,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists commission_events_influencer_unpaid_idx
  on public.commission_events (influencer_id) where paid_to_influencer = false;
create index if not exists commission_events_user_id_idx on public.commission_events (user_id);

-- ── 5. asaas_webhook_events ────────────────────────────────────────────────
create table if not exists public.asaas_webhook_events (
  asaas_event_id text primary key,
  event_type text not null,
  payload jsonb,
  processed_at timestamptz not null default now()
);

-- ════════════════════════════════════════════════════════════════════════════
-- RLS POLICIES
-- ════════════════════════════════════════════════════════════════════════════

alter table public.influencers enable row level security;
alter table public.subscriptions enable row level security;
alter table public.commission_events enable row level security;
alter table public.asaas_webhook_events enable row level security;

-- influencers
create policy "influencers_select_own"
  on public.influencers for select
  using (auth.uid() = user_id);

create policy "influencers_select_admin"
  on public.influencers for select
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

create policy "influencers_admin_all"
  on public.influencers for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- subscriptions
create policy "subscriptions_select_own"
  on public.subscriptions for select
  using (auth.uid() = user_id);

create policy "subscriptions_select_admin"
  on public.subscriptions for select
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- commission_events: influencer reads own (linked to their user_id) + admin reads all
create policy "commission_events_select_own_influencer"
  on public.commission_events for select
  using (
    exists (
      select 1 from public.influencers i
      where i.id = commission_events.influencer_id and i.user_id = auth.uid()
    )
  );

create policy "commission_events_select_admin"
  on public.commission_events for select
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- asaas_webhook_events: admin only (read); inserts via service role
create policy "asaas_webhook_events_select_admin"
  on public.asaas_webhook_events for select
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- (No insert policy → service_role only via Edge Function. By design.)
