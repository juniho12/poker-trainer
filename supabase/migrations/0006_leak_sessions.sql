-- ════════════════════════════════════════════════════════════════════════════
-- Migration 0006 — Leak sessions movidas pra Supabase
-- ────────────────────────────────────────────────────────────────────────────
-- Antes: leaksStore persistia até 5 análises em localStorage por device.
-- Agora: persiste no Supabase, cross-device, com trigger pra manter top 5.
--
-- Schema desenhado pra ser LEVE:
--   - 1 row por análise (não 1 row por drill)
--   - jsonb pra summary/breakdown/drills evita N tables auxiliares
--   - cap de 5 rows/user via trigger (auto-prune oldest)
-- ════════════════════════════════════════════════════════════════════════════

create table if not exists public.leak_sessions (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  saved_at timestamptz not null default now(),
  summary jsonb,                  -- { handsAnalyzed, openRangeAccuracy, cbetAccuracy, topLeak, ... }
  position_breakdown jsonb,        -- array de { position, handsTotal, missedOpenHands, ... }
  narrative text,                  -- texto longo da análise (sem o bloco JSON)
  drills jsonb not null default '[]'::jsonb,  -- array de drills com { id, completed, score, ... }
  hand_ids text[] not null default '{}'::text[]
);

create index if not exists leak_sessions_user_id_saved_at_idx
  on public.leak_sessions (user_id, saved_at desc);

-- ── RLS ────────────────────────────────────────────────────────────────────
alter table public.leak_sessions enable row level security;

create policy "leak_sessions_select_own"
  on public.leak_sessions for select
  using (auth.uid() = user_id);

create policy "leak_sessions_insert_own"
  on public.leak_sessions for insert
  with check (auth.uid() = user_id);

create policy "leak_sessions_update_own"
  on public.leak_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "leak_sessions_delete_own"
  on public.leak_sessions for delete
  using (auth.uid() = user_id);

create policy "leak_sessions_select_admin"
  on public.leak_sessions for select
  using (public.is_admin(auth.uid()));

-- ── Trigger: limita 5 sessões por user (auto-prune mais antigas) ──────────
create or replace function public.enforce_leak_sessions_limit()
returns trigger
language plpgsql
as $$
begin
  delete from public.leak_sessions
  where user_id = new.user_id
    and id not in (
      select id from public.leak_sessions
      where user_id = new.user_id
      order by saved_at desc
      limit 5
    );
  return new;
end $$;

create trigger leak_sessions_enforce_limit
  after insert on public.leak_sessions
  for each row execute function public.enforce_leak_sessions_limit();
