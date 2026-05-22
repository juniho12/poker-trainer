-- ════════════════════════════════════════════════════════════════════════════
-- Migration 0004 — Admin policies + summary views (Phase 4)
-- ────────────────────────────────────────────────────────────────────────────
-- Adiciona UPDATE/DELETE policies pra admin nas tabelas que faltavam
-- (commission_events, subscriptions) + views agregadas pro dashboard admin.
-- ════════════════════════════════════════════════════════════════════════════

-- ── 1. Admin UPDATE em commission_events (marcar como paga) ────────────────
create policy "commission_events_admin_update"
  on public.commission_events for update
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- ── 2. Admin UPDATE em subscriptions (override status / comp manual) ───────
create policy "subscriptions_admin_update"
  on public.subscriptions for update
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- ── 3. View: agregado de uso da Claude por user (últimos 30d) ──────────────
create or replace view public.admin_user_token_summary as
select
  p.id as user_id,
  p.email,
  p.display_name,
  p.subscription_status,
  p.current_plan,
  p.is_admin,
  coalesce(sum(cu.input_tokens + cu.output_tokens), 0)::bigint as tokens_30d,
  coalesce(sum(cu.total_cost_usd), 0)::numeric(10,4)            as cost_usd_30d,
  coalesce(count(cu.id), 0)::bigint                             as calls_30d
from public.profiles p
left join public.claude_usage cu
  on cu.user_id = p.id
  and cu.created_at > now() - interval '30 days'
group by p.id, p.email, p.display_name, p.subscription_status, p.current_plan, p.is_admin;

-- View herda RLS de profiles + claude_usage (admin já tem select via policies existentes)

-- ── 4. View: receita agregada por status ──────────────────────────────────
create or replace view public.admin_revenue_summary as
select
  s.status,
  s.plan,
  count(*)::bigint                                              as count,
  coalesce(sum(s.value), 0)::numeric(10,2)                      as total_value,
  coalesce(sum(s.base_value), 0)::numeric(10,2)                 as total_base_value,
  coalesce(sum(s.value) filter (where s.status = 'active'), 0)::numeric(10,2) as mrr_proxy
from public.subscriptions s
group by s.status, s.plan;
