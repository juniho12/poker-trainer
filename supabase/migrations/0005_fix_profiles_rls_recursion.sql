-- ════════════════════════════════════════════════════════════════════════════
-- Migration 0005 — Fix RLS infinite recursion em profiles
-- ────────────────────────────────────────────────────────────────────────────
-- Problema: as policies "profiles_select_admin" e "profiles_update_admin"
-- referenciam public.profiles dentro do USING (`exists (select 1 from
-- public.profiles ...)`). Como a própria query é em profiles, o Postgres
-- entra em loop infinito de RLS e aborta com erro 42P17.
--
-- Solução: função SECURITY DEFINER que checa is_admin pulando RLS.
-- ════════════════════════════════════════════════════════════════════════════

create or replace function public.is_admin(uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = uid),
    false
  );
$$;

-- ── Replace as duas policies recursivas em profiles ───────────────────────
drop policy if exists "profiles_select_admin" on public.profiles;
drop policy if exists "profiles_update_admin" on public.profiles;

create policy "profiles_select_admin"
  on public.profiles for select
  using (public.is_admin(auth.uid()));

create policy "profiles_update_admin"
  on public.profiles for update
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- ── (Opcional, mas faz sentido) refactor das outras admin policies pra usar a
-- função — fica mais rápido e consistente, mas não é necessário pra resolver
-- o bug. Comentado caso queira aplicar depois.
--
-- drop policy if exists "influencers_select_admin" on public.influencers;
-- drop policy if exists "influencers_admin_all" on public.influencers;
-- create policy "influencers_select_admin" on public.influencers
--   for select using (public.is_admin(auth.uid()));
-- create policy "influencers_admin_all" on public.influencers
--   for all using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
