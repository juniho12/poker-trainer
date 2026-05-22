-- ════════════════════════════════════════════════════════════════════════════
-- Poker Trainer SaaS — Phase 1A initial schema
-- ════════════════════════════════════════════════════════════════════════════
-- What this creates:
--   • profiles            — 1 row per auth.user, profile + onboarding fields +
--                           subscription status placeholder
--   • claude_usage        — log of every Claude API call (filled by Edge Function in 1C)
--   • Auto-trigger to insert a profiles row when auth.users gets a new row
--   • RLS so a user can only read/write their own data
-- ════════════════════════════════════════════════════════════════════════════

-- ── profiles ────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Onboarding (preenchido no Chunk 1B)
  onboarded_at timestamptz,
  avg_buyin text,             -- '<1' | '1-5' | '5-10' | '10-30' | '30+'
  formats text[],              -- ['mtt_regular','turbo','spin','cash']
  skill_level text,            -- 'beginner' | 'intermediate' | 'advanced'
  weekly_volume text,          -- 'casual' | 'serious' | 'pro'
  primary_goals text[],        -- ['open_range','icm','threebet','cbet','leaks',...]

  -- Subscription placeholder (Phase 3 populará via webhook do Asaas)
  subscription_status text not null default 'trialing'
    check (subscription_status in ('trialing','active','past_due','canceled','comped')),
  trial_started_at timestamptz not null default now(),
  trial_ends_at timestamptz not null default (now() + interval '7 days'),
  current_plan text check (current_plan in (null,'monthly','quarterly','annual')),

  -- Admin / influencer flags
  is_admin boolean not null default false,
  is_influencer boolean not null default false,

  -- Quem indicou (Phase 3 — código de influencer usado no signup)
  referred_by_influencer_id uuid references public.profiles(id) on delete set null
);

create index profiles_subscription_status_idx on public.profiles (subscription_status);
create index profiles_is_admin_idx on public.profiles (is_admin) where is_admin = true;
create index profiles_is_influencer_idx on public.profiles (is_influencer) where is_influencer = true;

-- updated_at auto-touch
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ── auto-create profile on signup ───────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── claude_usage ────────────────────────────────────────────────────────────
create table public.claude_usage (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,             -- 'leaks' | 'cbet' | 'mda' | 'hand_analysis' | 'free_chat' | 'import'
  model text not null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cache_read_tokens int not null default 0,
  cache_creation_tokens int not null default 0,
  total_cost_usd numeric(10,6),
  created_at timestamptz not null default now()
);

create index claude_usage_user_id_created_at_idx
  on public.claude_usage (user_id, created_at desc);

-- View: current-period usage per user (rolling 30d for trialing, calendar period for paid)
-- For Phase 1 simplicity: rolling 30 days.
create or replace view public.claude_usage_current_period as
select
  user_id,
  sum(input_tokens + output_tokens)::bigint as total_tokens,
  sum(input_tokens)::bigint as input_tokens,
  sum(output_tokens)::bigint as output_tokens,
  sum(coalesce(total_cost_usd, 0))::numeric(10,6) as total_cost_usd,
  count(*) as call_count
from public.claude_usage
where created_at >= now() - interval '30 days'
group by user_id;

-- ════════════════════════════════════════════════════════════════════════════
-- RLS POLICIES
-- ════════════════════════════════════════════════════════════════════════════

alter table public.profiles enable row level security;
alter table public.claude_usage enable row level security;

-- profiles: user reads/updates own row
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);

-- profiles: admin reads everyone (admin platform — Phase 4)
create policy "profiles_select_admin"
  on public.profiles for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

create policy "profiles_update_admin"
  on public.profiles for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

-- claude_usage: user reads own; insert só pela service_role (Edge Function)
create policy "claude_usage_select_own"
  on public.claude_usage for select
  using (auth.uid() = user_id);

create policy "claude_usage_select_admin"
  on public.claude_usage for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

-- (No insert policy → only service_role can insert. By design.)
