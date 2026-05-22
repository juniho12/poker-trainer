-- ════════════════════════════════════════════════════════════════════════════
-- Migration 0002 — Referral tracking (Phase 2 Landing)
-- ────────────────────────────────────────────────────────────────────────────
-- Adiciona uma coluna pra guardar o código de referral usado no signup.
-- A resolução código → influencer_id rodará em Phase 3 quando tivermos a
-- tabela `influencers`. Por ora só guardamos o texto cru.
--
-- Também atualiza o trigger handle_new_user pra ler o código do user_metadata
-- que o frontend envia no signUp().
-- ════════════════════════════════════════════════════════════════════════════

-- ── 1. Coluna na profiles ──────────────────────────────────────────────────
alter table public.profiles
  add column if not exists referral_code_used text;

create index if not exists profiles_referral_code_used_idx
  on public.profiles (referral_code_used)
  where referral_code_used is not null;

-- ── 2. Atualizar trigger ───────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name, referral_code_used)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    nullif(trim(new.raw_user_meta_data->>'referral_code'), '')
  );
  return new;
end $$;
