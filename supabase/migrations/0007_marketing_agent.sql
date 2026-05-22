-- ════════════════════════════════════════════════════════════════════════════
-- Migration 0007 — Marketing Agent (IA → IG)
-- ────────────────────────────────────────────────────────────────────────────
-- Estruturas para o Agente de Marketing autônomo:
--   • marketing_features        — catálogo de funcionalidades do software (seed)
--                                 que o agente pode mencionar nos posts
--   • marketing_ig_accounts     — credenciais e config de cada conta IG
--   • marketing_config          — configuração global do agente
--   • marketing_posts           — fila de posts gerados (drafts → published)
--   • marketing_engagement_slots — janelas horárias com score de engajamento
-- Todas as tabelas são admin-only (RLS).
-- ════════════════════════════════════════════════════════════════════════════

-- ── 1. marketing_features ──────────────────────────────────────────────────
create table if not exists public.marketing_features (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  category text,                  -- 'trainer' | 'ai' | 'analysis' | 'misc'
  tags text[] default '{}',
  enabled boolean not null default true,
  -- guia pro gerador: ângulos, dores que resolve, CTA preferido
  marketing_angles text[] default '{}',
  pain_points text[] default '{}',
  target_audience text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists marketing_features_enabled_idx
  on public.marketing_features (enabled) where enabled = true;

create trigger marketing_features_touch_updated_at
  before update on public.marketing_features
  for each row execute function public.touch_updated_at();

-- ── 2. marketing_ig_accounts ───────────────────────────────────────────────
create table if not exists public.marketing_ig_accounts (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  display_name text,
  -- Credenciais Graph API (preenchidas quando admin configurar fase 2)
  ig_user_id text,                       -- Instagram Business Account ID
  fb_page_id text,                       -- Facebook Page ID vinculada
  access_token text,                     -- long-lived token (60 dias)
  access_token_expires_at timestamptz,
  app_id text,
  app_secret text,
  -- Estado
  active boolean not null default true,
  publish_mode text not null default 'manual'
    check (publish_mode in ('manual','auto')),
  -- Branding/tom
  brand_voice text,                      -- ex: 'casual brasileiro, direto, com humor de poker'
  hashtags_default text[] default '{}',  -- ex: ['#poker','#mtt','#pokertraining']
  -- Estatísticas
  followers_count int,
  last_sync_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists marketing_ig_accounts_active_idx
  on public.marketing_ig_accounts (active) where active = true;

create trigger marketing_ig_accounts_touch_updated_at
  before update on public.marketing_ig_accounts
  for each row execute function public.touch_updated_at();

-- ── 3. marketing_config (singleton) ────────────────────────────────────────
create table if not exists public.marketing_config (
  id int primary key default 1 check (id = 1),  -- singleton
  agent_enabled boolean not null default false,
  -- Cadência: quantos posts/dia o agente tenta gerar
  posts_per_day int not null default 1 check (posts_per_day between 0 and 10),
  stories_per_day int not null default 0 check (stories_per_day between 0 and 20),
  -- Configs de geração
  text_model text not null default 'claude-haiku-4-5-20251001',
  image_provider text not null default 'pollinations'
    check (image_provider in ('pollinations','huggingface','openai','stability')),
  image_style_preset text default 'modern, dark theme, professional poker, neon accents',
  -- Aprovação
  require_approval boolean not null default true,
  auto_approve_after_hours int,          -- se setado, aprova draft automaticamente após N horas se admin não rejeitar
  -- Timezone para cálculo dos slots de engajamento
  timezone text not null default 'America/Sao_Paulo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger marketing_config_touch_updated_at
  before update on public.marketing_config
  for each row execute function public.touch_updated_at();

-- Seed singleton
insert into public.marketing_config (id) values (1) on conflict (id) do nothing;

-- ── 4. marketing_engagement_slots ──────────────────────────────────────────
-- Janelas horárias com score de engajamento esperado.
-- Score é atualizável pelo admin (e futuramente pelo scheduler aprendendo).
create table if not exists public.marketing_engagement_slots (
  id bigserial primary key,
  -- 0=Domingo .. 6=Sábado
  day_of_week int not null check (day_of_week between 0 and 6),
  hour_of_day int not null check (hour_of_day between 0 and 23),
  score numeric(4,2) not null default 0.5 check (score between 0 and 1),
  -- 'feed' | 'story'
  post_type text not null default 'feed' check (post_type in ('feed','story')),
  notes text,
  unique (day_of_week, hour_of_day, post_type)
);

create index if not exists marketing_engagement_slots_score_idx
  on public.marketing_engagement_slots (post_type, score desc);

-- ── 5. marketing_posts ─────────────────────────────────────────────────────
create table if not exists public.marketing_posts (
  id uuid primary key default gen_random_uuid(),
  ig_account_id uuid references public.marketing_ig_accounts(id) on delete set null,
  feature_id uuid references public.marketing_features(id) on delete set null,
  post_type text not null default 'feed' check (post_type in ('feed','story','reel')),
  -- Conteúdo gerado
  caption text,                          -- texto do post (incluindo hashtags)
  image_url text,                        -- URL da imagem gerada (Pollinations, etc.)
  image_prompt text,                     -- prompt usado para gerar
  text_prompt text,                      -- prompt usado para o caption
  -- Status workflow
  status text not null default 'draft'
    check (status in ('draft','pending_approval','approved','rejected','scheduled','publishing','published','failed')),
  -- Aprovação
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  -- Agendamento + publicação
  scheduled_for timestamptz,
  published_at timestamptz,
  ig_media_id text,                      -- ID do post no IG após publicar (Graph API)
  publish_error text,
  -- Metadados de geração
  generated_by_model text,
  generation_cost_usd numeric(10,6),
  generation_tokens int,
  -- Histórico/métricas (preenchido se admin sincronizar via Graph API)
  likes_count int,
  comments_count int,
  reach int,
  last_metrics_sync_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists marketing_posts_status_idx
  on public.marketing_posts (status);
create index if not exists marketing_posts_scheduled_idx
  on public.marketing_posts (scheduled_for) where scheduled_for is not null;
create index if not exists marketing_posts_ig_account_idx
  on public.marketing_posts (ig_account_id);

create trigger marketing_posts_touch_updated_at
  before update on public.marketing_posts
  for each row execute function public.touch_updated_at();

-- ════════════════════════════════════════════════════════════════════════════
-- RLS — todas as tabelas são admin-only (gestionadas pelo painel admin)
-- ════════════════════════════════════════════════════════════════════════════

alter table public.marketing_features        enable row level security;
alter table public.marketing_ig_accounts     enable row level security;
alter table public.marketing_config          enable row level security;
alter table public.marketing_engagement_slots enable row level security;
alter table public.marketing_posts           enable row level security;

-- helper: admin check expression usada em todas as policies
-- (não cria função nova — mantém padrão do projeto que usa exists inline)

-- marketing_features
create policy "marketing_features_admin_all"
  on public.marketing_features for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- marketing_ig_accounts
create policy "marketing_ig_accounts_admin_all"
  on public.marketing_ig_accounts for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- marketing_config
create policy "marketing_config_admin_all"
  on public.marketing_config for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- marketing_engagement_slots
create policy "marketing_engagement_slots_admin_all"
  on public.marketing_engagement_slots for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- marketing_posts
create policy "marketing_posts_admin_all"
  on public.marketing_posts for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- ════════════════════════════════════════════════════════════════════════════
-- SEED — features do software (catálogo inicial)
-- ════════════════════════════════════════════════════════════════════════════

insert into public.marketing_features (slug, title, description, category, marketing_angles, pain_points, target_audience) values
('open-range-trainer',
 'Open Range Trainer',
 'Treinador de ranges de abertura por posição, stack e fase do torneio. Treina decisões pré-flop com feedback imediato e tracking de acerto.',
 'trainer',
 array['Pare de errar open-range', 'Decisões pré-flop como pro', 'GTO-based, prático'],
 array['Não sei qual range usar em cada posição', 'Confundo ranges de cash com MTT', 'Erro decisões com stack curto'],
 'MTT players low/mid stakes que querem solidificar pré-flop'),
('3bet-trainer',
 '3-Bet Trainer',
 'Treinador de spots de 3-bet pré-flop: quando 3betar por valor, quando bluffar, quais combos usar. Range completo por posição do raiser.',
 'trainer',
 array['Domine 3-bets', 'Pare de jogar passivo pré-flop', 'Construa range de 3-bet equilibrado'],
 array['Não sei quando 3betar', 'Sempre faço fold sem 3-bet bluff', '3-bet leve demais e quebra'],
 'MTT/cash players intermediários que ainda joga passivo pré-flop'),
('cbet-trainer',
 'C-Bet Trainer',
 'Treinador de continuation bet por textura de board. Aprende quando bettar no flop e quando dar check, dependendo da posição e do range do oponente.',
 'trainer',
 array['Pare de cbettar todo flop', 'Cbet com base em textura, não no piloto automático', 'Acerte os boards certos'],
 array['Cbet em qualquer board e queimo fichas', 'Não sei quando dar up no flop', 'Cbet contra board ruim e sempre paga'],
 'Jogadores que cbettam compulsivamente sem analisar textura'),
('street-trainer',
 'Street Trainer',
 'Treinador de tomada de decisão street-a-street pós-flop: flop, turn e river. Spots com história completa e feedback explicativo.',
 'trainer',
 array['Não trave no turn', 'Linhas pós-flop sólidas', 'Decisões com profundidade'],
 array['Travo no turn sem saber o que fazer', 'River vira loteria', 'Não vejo plano de mão completo'],
 'Players intermediários que perdem dinheiro pós-flop'),
('leaks',
 'Detecção de Leaks',
 'Sistema que detecta padrões de erro recorrentes no seu jogo e gera drills personalizados para corrigir cada leak.',
 'analysis',
 array['Saiba seus leaks reais', 'Drills personalizados pra cada erro', 'Evolua de forma direcionada'],
 array['Não sei onde estou errando', 'Estudo aleatório, não evolui', 'Repito o mesmo erro toda sessão'],
 'Players que querem evoluir mas não sabem por onde começar'),
('mda',
 'MDA (Mão a Mão)',
 'Análise de mão automatizada com IA. Cola uma mão do PT4/HM ou descreve, e a IA analisa cada street identificando erros e oportunidades.',
 'ai',
 array['Análise de mão em segundos', 'Saiba se sua decisão foi +EV', 'IA que entende poker de torneio'],
 array['Pago horas em coach pra analisar mãos', 'Não tenho com quem revisar histórico', 'Não sei se joguei mal ou só deu bad'],
 'Players sem coach que querem segunda opinião técnica'),
('ai-coach',
 'IA Coach (Chat)',
 'Assistente IA dedicado a poker: tira dúvidas sobre conceitos, situações, ranges, ICM, ajustes contra populações.',
 'ai',
 array['Coach 24/7 no bolso', 'Tire dúvidas no meio da sessão', 'Conceitos explicados em PT-BR direto'],
 array['Tenho dúvidas e ninguém responde', 'Treinos caros e cheios de teoria', 'Material em inglês e desatualizado'],
 'Players que aprendem perguntando, sem coach fixo'),
('study-guide',
 'Guia de Estudos',
 'Roadmap estruturado: do básico ao avançado, organizado por níveis. Aprende na ordem certa, sem pular conceito que vai voltar pra te morder.',
 'misc',
 array['Estude na ordem certa', 'Trilha estruturada do zero', 'Sem perder tempo com conteúdo errado'],
 array['Estudo sem ordem nenhuma', 'Pulo conceitos básicos', 'Conteúdo gratuito espalhado e confuso'],
 'Players novos ou voltando ao jogo que querem roadmap claro')
on conflict (slug) do nothing;

-- ════════════════════════════════════════════════════════════════════════════
-- SEED — slots de engajamento (heurística genérica BR para Instagram)
-- ════════════════════════════════════════════════════════════════════════════
-- Baseado em estudos públicos: melhores horários no Brasil para IG são
-- geralmente terça/quarta/quinta entre 11h-13h e 18h-21h, com domingo
-- forte à noite. Sábado fraco. Stories são mais distribuídos durante o dia.

insert into public.marketing_engagement_slots (day_of_week, hour_of_day, post_type, score, notes) values
-- Segunda
(1, 12, 'feed', 0.65, 'Almoço — médio'),
(1, 19, 'feed', 0.75, 'Pós-trabalho'),
(1, 21, 'feed', 0.80, 'Prime time'),
-- Terça
(2, 11, 'feed', 0.70, 'Manhã'),
(2, 13, 'feed', 0.78, 'Almoço'),
(2, 19, 'feed', 0.85, 'Pós-trabalho — alto'),
(2, 21, 'feed', 0.92, 'Prime time — pico'),
-- Quarta
(3, 12, 'feed', 0.80, 'Almoço'),
(3, 19, 'feed', 0.88, 'Pós-trabalho'),
(3, 21, 'feed', 0.95, 'Prime time — pico semanal'),
-- Quinta
(4, 12, 'feed', 0.82, 'Almoço'),
(4, 19, 'feed', 0.86, 'Pós-trabalho'),
(4, 21, 'feed', 0.90, 'Prime time'),
-- Sexta
(5, 12, 'feed', 0.70, 'Almoço'),
(5, 18, 'feed', 0.65, 'Saída do trabalho — começa a cair'),
-- Sábado (fraco)
(6, 11, 'feed', 0.45, 'Sábado manhã — fraco'),
(6, 20, 'feed', 0.50, 'Sábado noite — médio-baixo'),
-- Domingo
(0, 11, 'feed', 0.60, 'Domingo manhã'),
(0, 20, 'feed', 0.85, 'Domingo noite — pico (volta de torneio dominical)'),
(0, 22, 'feed', 0.88, 'Domingo tarde noite — players ativos'),
-- Stories — mais distribuído (manhã/tarde/noite)
(1, 9,  'story', 0.55, 'Manhã'),
(1, 14, 'story', 0.60, 'Pós-almoço'),
(1, 20, 'story', 0.75, 'Noite'),
(2, 9,  'story', 0.60, 'Manhã'),
(2, 14, 'story', 0.65, 'Pós-almoço'),
(2, 20, 'story', 0.80, 'Noite'),
(3, 9,  'story', 0.62, 'Manhã'),
(3, 14, 'story', 0.68, 'Pós-almoço'),
(3, 20, 'story', 0.82, 'Noite'),
(4, 9,  'story', 0.62, 'Manhã'),
(4, 20, 'story', 0.80, 'Noite'),
(5, 14, 'story', 0.55, 'Sexta tarde'),
(0, 20, 'story', 0.78, 'Domingo noite')
on conflict (day_of_week, hour_of_day, post_type) do nothing;
