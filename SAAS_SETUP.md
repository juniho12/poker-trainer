# Setup SaaS — Phase 1A (Foundation)

Este documento te guia pelos passos manuais pra deixar a base SaaS funcionando.

> **Status atual:** Phase 1A — apenas auth (signup/login/logout). Sem onboarding ainda, sem proxy da Claude ainda, sem cobrança ainda.

---

## 1. Criar projeto no Supabase

1. Acesse [supabase.com](https://supabase.com) e crie conta (free)
2. **New project** → nome: `poker-trainer` (ou o que preferir)
3. **Region:** South America (São Paulo) — `sa-east-1`
4. Defina uma senha forte do Postgres e **salve** (você raramente precisa, mas salva)
5. Espera ~2 minutos pro projeto provisionar

## 2. Rodar a migration SQL

1. No dashboard, **SQL Editor** (ícone de console na sidebar)
2. **New query**
3. Cole o conteúdo de `supabase/migrations/0001_initial_schema.sql` (no repo)
4. **Run** — deve retornar "Success. No rows returned."

A migration cria:
- Tabela `profiles` (1 por usuário, dados de perfil + status de assinatura placeholder)
- Tabela `claude_usage` (log de tokens por chamada — para Chunk 1C)
- Trigger que cria `profiles` automaticamente ao criar `auth.users`
- RLS policies (usuário só lê/edita seus próprios dados)

## 3. Pegar credenciais do projeto

Dashboard → **Settings** → **API**:
- `Project URL` → copie
- `anon public` key → copie (segura pra browser)
- `service_role` key → copie e **NÃO** ponha no front (só backend/Edge Function)

## 4. Configurar .env

Na raiz de `poker-trainer/`, crie `.env` (já está no `.gitignore`):

```env
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJI...

# Anthropic é usada SÓ pela Edge Function (Chunk 1C). Hoje ainda fica no browser:
VITE_ANTHROPIC_API_KEY=sk-ant-...
```

> ⚠️ A `VITE_ANTHROPIC_API_KEY` no browser é o bug de segurança que vamos consertar no Chunk 1C. Por ora deixa rolando.

## 5. Habilitar Email Auth no Supabase

Dashboard → **Authentication** → **Providers**:
- **Email** está habilitado por default. ✓

Em **Authentication** → **URL Configuration**:
- **Site URL:** `http://localhost:5173` (e depois sua URL de produção)
- **Redirect URLs:** adicione as mesmas

Em **Authentication** → **Email Templates** (opcional pra MVP):
- Customize o "Confirm signup" pra português depois

## 6. Instalar dependências e rodar

```powershell
cd poker-trainer
npm install
npm run dev
```

A primeira tela agora deve ser a tela de **Login / Cadastrar**. Crie uma conta de teste, confirme o email (Supabase manda email com link, ou desativa "confirm email" em dev — ver passo 7).

## 7. (Dev) Desativar confirmação de email

Pra iterar rápido em dev sem esperar email:
Dashboard → **Authentication** → **Providers** → **Email** → desmarque **"Confirm email"** → Save.

> **Reativa antes de produção.**

## 8. Promover seu user a admin (manual)

Depois que você criar sua conta de teste:
Dashboard → **Table editor** → tabela `profiles` → encontra sua linha → coloca `is_admin = true`.

(Funcionalidade de admin será usada no Chunk de "Admin Platform" futuro.)

---

## O que vem nos próximos chunks

- **Chunk 1B**: Onboarding questionnaire (perguntas de perfil no primeiro login) + tela de "Minha conta" ✅
- **Chunk 1C**: Edge Function `claude-proxy` (sua chave Anthropic sai do browser, vai pro backend) + contagem de tokens por user no DB + badge de uso na UI ✅

Depois Phase 1 fica completa, partimos pra Landing → Subscriptions (Asaas) → Admin.

---

# Chunk 1C — Deploy da Edge Function (claude-proxy)

A função fica em `supabase/functions/claude-proxy/index.ts`. Roda no servidor do Supabase (Deno). Responsabilidades:

1. Valida o JWT do user
2. Lê o `profiles.subscription_status` e calcula a cota (50k pro trial, 150k/500k/2M pra mensal/trimestral/anual)
3. Soma `claude_usage` dos últimos 30 dias e bloqueia se passou da cota
4. Chama a Anthropic com a `ANTHROPIC_API_KEY` que fica em **secret do Supabase** (não no browser)
5. Loga a chamada em `claude_usage` com tokens, custo, endpoint

## 1. Instalar o Supabase CLI

PowerShell:
```powershell
# Via Scoop (recomendado)
scoop install supabase

# OU via npm
npm install -g supabase
```

Verifica:
```powershell
supabase --version
```

## 2. Login + linkar projeto

```powershell
cd poker-trainer
supabase login
# abre browser pra autorizar

# Pega o "Project ref" em Supabase Dashboard → Settings → General
# Ele aparece também no Project URL: https://<PROJECT_REF>.supabase.co
supabase link --project-ref SEU_PROJECT_REF
# vai pedir a senha do Postgres que você salvou no setup inicial
```

## 3. Setar a chave Anthropic como secret do projeto

> ⚠️ Esta é a chave que vai pro **backend** do Supabase. Os users **não** veem ela.

```powershell
supabase secrets set ANTHROPIC_API_KEY=sk-ant-api03-SUA_NOVA_CHAVE
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` já são injetados automaticamente em Edge Functions — não precisa setar.

## 4. Deploy da função

```powershell
supabase functions deploy claude-proxy
```

Espera ~30 segundos. Quando aparecer `Deployed Functions on project ...`, deu certo.

## 5. Remover a chave Anthropic do `.env` (importante)

Edita o `.env` da raiz do `poker-trainer/` e **deleta** a linha:

```env
VITE_ANTHROPIC_API_KEY=...   ← apaga essa linha inteira
```

Mantém só:
```env
VITE_SUPABASE_URL=https://...
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJI...
```

> 🔒 **Por que apagar:** a partir de agora todas as chamadas Claude vão pelo proxy autenticado. A `VITE_ANTHROPIC_API_KEY` ficava exposta no JS bundle do browser — qualquer user via DevTools/Network conseguia ela e queimava seu crédito. Agora a chave fica só nos secrets do Supabase.

## 6. Reiniciar o dev server

```powershell
# Ctrl+C
npm run dev
```

Faz login na app, abre qualquer feature que usa IA (Analisar Leaks, IA Coach, MDA, etc.). Vai chamar o proxy. Em **Minha Conta** você vê o novo card **"🤖 Uso da Claude API · últimos 30 dias"** com tokens consumidos, custo em USD, barra de progresso da cota, distribuição por feature.

## Modo dev (sem Supabase) continua funcionando

Se você está em `dev_bypass_auth` (sem Supabase configurado), o app cai no caminho legacy que chama Anthropic **direto do browser** com `VITE_ANTHROPIC_API_KEY`. Pra esse caso (e só esse) mantenha a chave no `.env` local. Em produção (Supabase configurado + user logado) a chave do `.env` é **ignorada**.

## Troubleshooting

- `401 missing_auth` → frontend não passou o Bearer token; verifica que está logado
- `402 trial_expired` → trial venceu, é pra mostrar o paywall (Phase 3)
- `429 quota_exceeded` → user passou da cota; resposta inclui `used` e `quota`
- `500 anthropic_key_not_configured` → faltou rodar `supabase secrets set ANTHROPIC_API_KEY=...`
- `502 anthropic_failed` → a Anthropic devolveu erro; ver `detail` do response pra causa

---

# Phase 2 — Landing Page

Landing pública em '/' antes do Auth. CTAs levam pra signup/login. Captura `?ref=CODIGO` pra tracking de influencer.

## Migration 0002 — referral tracking

A landing salva o código de referral em `localStorage`. No signup, o código vai no `user_metadata` → o trigger `handle_new_user` escreve em `profiles.referral_code_used`.

Pra rodar:
1. Supabase Dashboard → **SQL Editor** → New query
2. Cola o conteúdo de `supabase/migrations/0002_referral_tracking.sql`
3. **Run** — deve aparecer "Success. No rows returned."

Adiciona:
- Coluna `profiles.referral_code_used text` (nullable)
- Índice parcial pra agrupar por código
- Atualiza o trigger `handle_new_user` pra ler `raw_user_meta_data->>'referral_code'`

## Como funciona o referral

1. Influencer divulga link: `https://seu-app.com/?ref=RAFAEL5`
2. User clica → landing carrega → JS captura o `?ref=`, salva em `localStorage` como `referral_code`
3. URL é limpa (sem recarregar) pra ficar `https://seu-app.com/`
4. Banner verde aparece no topo: "Você foi indicado por RAFAEL5"
5. Quando o user clica "Começar grátis" → Auth com `initialMode=signup` → mostra um pill verde "🎉 Indicado por RAFAEL5"
6. No `signUp()`, o `referral_code` vai no `options.data`
7. Trigger `handle_new_user` lê do `raw_user_meta_data` e escreve em `profiles.referral_code_used`
8. `localStorage` é limpo (não persiste pra próximos signups)

**Resolução código → influencer_id** acontece na Phase 3, quando criarmos a tabela `influencers`. Por ora `referral_code_used` é só texto cru.

## Testar a landing

Após a migration 0002:

```powershell
npm run dev
```

1. **Visitar sem ref**: `http://localhost:5173/` → vê landing
2. **Visitar com ref**: `http://localhost:5173/?ref=TESTE` → banner verde aparece, código fica salvo
3. **Signup**: clica "Começar grátis" → Auth abre em modo signup → pill verde mostra "Indicado por TESTE"
4. **Após signup**: confere em **Table editor → profiles → sua linha** que o campo `referral_code_used` está com `TESTE`
5. **Já logado**: ao recarregar a página, pula a landing e vai direto pro AppShell

## Limitação Phase 2

O botão "Começar trial de 7 dias" nos cards de pricing chama o mesmo `onSignup` — não há distinção de plano ainda. O plano é escolhido na Phase 3 dentro do flow do Asaas. Por enquanto o user só assina o trial; depois decide o plano.

---

# Phase 3 — Asaas (Subscriptions + Influencers)

Integração completa de cobrança via Asaas. Inclui assinaturas, webhook de pagamento, cancelamento, sistema de cupons de influencer (5% off) e comissão (10% recorrente).

## 1. Migration 0003

Dashboard → SQL Editor → cola `supabase/migrations/0003_subscriptions_and_influencers.sql` → Run.

Cria:
- Colunas `profiles.cpf` + `profiles.asaas_customer_id`
- Tabela `influencers` (cupom, % desconto, % comissão, ativo)
- Tabela `subscriptions` (espelho local das subscriptions do Asaas)
- Tabela `commission_events` (1 linha por pagamento de user referido)
- Tabela `asaas_webhook_events` (idempotência)
- RLS pra tudo

## 2. Criar conta Asaas Sandbox

> ⚠️ **NUNCA** comece em produção. Use sandbox até testar fluxo end-to-end.

1. Acessa [sandbox.asaas.com](https://sandbox.asaas.com) → cria conta
2. Após login: **Perfil → Integrações → Chaves de API**
3. **Gerar nova chave** → copia (formato `$aact_YTU5...`)

## 3. Configurar secrets no Supabase

```powershell
supabase secrets set ASAAS_API_KEY=$aact_YTU5...
supabase secrets set ASAAS_ENV=sandbox

# Gera um secret aleatório pro webhook (use qualquer string segura)
supabase secrets set ASAAS_WEBHOOK_SECRET=algum-segredo-aleatorio-seu-aqui
```

## 4. Deploy das 3 Edge Functions

```powershell
supabase functions deploy create-checkout
supabase functions deploy asaas-webhook
supabase functions deploy cancel-subscription
```

## 5. Configurar webhook no Asaas

1. Sandbox → **Integrações → Notificações webhook**
2. **Novo webhook**:
   - **URL:** `https://SEU_PROJECT.supabase.co/functions/v1/asaas-webhook`
   - **Token de autenticação:** mesmo valor que você setou em `ASAAS_WEBHOOK_SECRET`
   - **Eventos:** marca pelo menos `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `SUBSCRIPTION_INACTIVATED`, `SUBSCRIPTION_DELETED`
3. **Salvar**

## 6. Cadastrar primeiro influencer (manual via SQL)

Phase 4 (admin panel) terá UI pra isso, mas por agora roda no SQL Editor:

```sql
insert into public.influencers (code, name, email, discount_pct, commission_pct, active, user_id)
values (
  'RAFAEL5',
  'Rafael Influencer',
  'rafael@email.com',
  5.0,
  10.0,
  true,
  -- Se o influencer também tem conta no app, cola o user.id dele aqui pra ele ver o dashboard
  -- senão deixa NULL:
  null
);
```

Pra um influencer ver o **Dashboard Influencer** dentro do app:
```sql
update public.profiles set is_influencer = true where email = 'rafael@email.com';
update public.influencers set user_id = (select id from auth.users where email = 'rafael@email.com') where code = 'RAFAEL5';
```

Aí o user `rafael@email.com` vê a opção 🎯 Dashboard Influencer no dropdown do header.

## 7. Testar o fluxo completo

### Cenário A: signup sem referral
1. Acesso `http://localhost:5173/`
2. Clica "Começar grátis" → cria conta nova
3. Termina onboarding
4. **UserMenu → 💎 Assinar / Ver planos**
5. Escolhe plano (Mensal)
6. Preenche CPF **de teste do Asaas**: `24971563792` (ou qualquer CPF válido)
7. Clica "Pagar com Pix / Boleto / Cartão"
8. É redirecionado pra página do Asaas
9. Sandbox: clica "Confirmar pagamento simulado" no painel do Asaas (ou paga com cartão de teste do Asaas)
10. Webhook dispara → `subscription_status` vira `active` no profile
11. Voltando ao app → recarrega → trial badge some, mostra plano ativo em Minha Conta

### Cenário B: signup com referral
1. Acesso `http://localhost:5173/?ref=RAFAEL5`
2. Banner verde: "Você foi indicado por RAFAEL5"
3. Cria conta → onboarding → Pricing
4. No pricing aparece: "🎉 Cupom RAFAEL5 ativo — desconto aplicado"
5. Plano mensal: cobrança vira **R$66,50** (R$70 − 5%)
6. Após pagamento confirmado: webhook gera 1 linha em `commission_events`:
   - `payment_value = 66.50`
   - `commission_pct = 10`
   - `commission_value = 6.65`
   - `paid_to_influencer = false`
7. Rafael acessa **🎯 Dashboard Influencer** → vê o pagamento listado, R$6,65 a receber

### Cenário C: cancelamento
1. Minha Conta → "✕ Cancelar assinatura" → confirma
2. Edge Function bate DELETE no Asaas
3. Subscription local vira `canceled`
4. Profile mantém `active` até o ciclo terminar (próxima cobrança falha → webhook → vira `canceled`)
5. User mantém acesso até a próxima data de cobrança (next_due_date)

## 8. Pagar comissões aos influencers

Por enquanto manual via SQL (Phase 4 terá UI):

```sql
-- Marca todas as comissões pendentes de um influencer como pagas
update public.commission_events
set paid_to_influencer = true, paid_at = now()
where influencer_id = '<UUID_DO_INFLUENCER>'
  and paid_to_influencer = false;
```

## Migrar pra produção

Quando estiver pronto:
1. Cria conta em [asaas.com](https://www.asaas.com) (produção)
2. Pega nova API key produção
3. `supabase secrets set ASAAS_API_KEY=$aact_prod_...`
4. `supabase secrets set ASAAS_ENV=production`
5. Configura webhook de produção apontando pra mesma URL da Edge Function
6. Migration 0003 já está rodada — não precisa rodar de novo

## Troubleshooting

- **`asaas_customer_failed`**: provavelmente CPF inválido ou já em uso. Verifica logs em `supabase functions logs create-checkout`
- **`asaas_subscription_failed`**: erro no payload. Confere o detail.
- **Webhook não dispara**: confere URL e token no painel do Asaas. Pode testar manualmente: Asaas Dashboard → "Webhooks" → "Reenviar evento"
- **Comissão não aparece**: confere `profiles.referral_code_used` no signup; confere `influencers.active = true`; vê logs do webhook em `supabase functions logs asaas-webhook`
- **`invalid_webhook_secret`**: token no Asaas dashboard ≠ `ASAAS_WEBHOOK_SECRET` no Supabase

## Phase 3 — Não entregue (vai pra Phase 4)

- ~~UI de admin pra cadastrar influencers~~ ✅ entregue na Phase 4
- ~~UI pra marcar comissões como pagas~~ ✅ entregue na Phase 4
- Mudança de plano (upgrade/downgrade) — hoje precisa cancelar + assinar novo
- Reembolso parcial / proration — hoje é binário (acesso até fim do ciclo)
- Notificação por email quando pagamento entra (Asaas já manda, podemos adicionar custom depois)

---

# Phase 4 — Admin Platform

Painel completo de gestão. Visível só pra users com `profiles.is_admin = true`.

## 1. Migration 0004

Dashboard → SQL Editor → cola `supabase/migrations/0004_admin_policies.sql` → Run.

Adiciona:
- UPDATE policy admin em `commission_events` (pra marcar como paga)
- UPDATE policy admin em `subscriptions` (pra override manual)
- View `admin_user_token_summary` (agregado de tokens por user, últimos 30d)
- View `admin_revenue_summary` (agregado de receita por status + plano)

## 2. Acessar o painel

1. Garante que seu user tem `is_admin = true` em `profiles` (passo 8 do Chunk 1A)
2. Faz login no app
3. Dropdown do user (canto direito do header) → **🛡 Painel Admin** (link em ciano)
4. Sub-nav no topo: Usuários / Assinaturas / Influencers / Comissões / Tokens IA

## 3. O que cada panel faz

### 👥 Usuários
- Lista 500 mais recentes
- Busca por email/nome + filtro por status
- **Editar:** muda subscription_status, plano, data de fim do trial, flags `is_admin`/`is_influencer`
- **+7d trial:** estende o trial em 7 dias (mantém status `trialing`)
- **Comp:** dá acesso vitalício (status `comped`, plano `annual`)

### 💳 Assinaturas
- Estatísticas: MRR estimado, contagens por status
- Lista todas as subscriptions com filtro por status e plano
- Link pra cobrança pendente abre a página Asaas

### 🎯 Influencers
- **CRUD completo** — cria, edita código/desconto/comissão, ativa/desativa
- Quando criar, deixe o usuário do influencer ter conta no app pra ele ver o Dashboard Influencer
- Pra vincular conta: cadastra o influencer aqui, depois roda SQL:
  ```sql
  update public.influencers
    set user_id = (select id from auth.users where email = 'rafael@email.com')
  where code = 'RAFAEL5';
  update public.profiles
    set is_influencer = true
  where email = 'rafael@email.com';
  ```

### 💰 Comissões
- Agregados: total pendente, pago, acumulado
- Lista agrupada por influencer (mostra forma de pagamento + chave Pix se cadastrada)
- **Marcar todas pagas** (bulk por influencer) ou individual
- Filtros: pendentes / pagas / todas

### 🤖 Tokens IA
- Agregados: tokens consumidos, custo USD, chamadas, users ativos (últimos 30d)
- **Distribuição por feature** (leaks, cbet, mda, etc.) com % do total
- **Top 50 users** por consumo (ordena por tokens / custo / chamadas)

## 4. Quando usar cada coisa

| Cenário | Onde |
|---|---|
| User reclamou que pagou mas não recebeu acesso | Assinaturas → procura pelo email, vê status, força active no Usuários |
| Influencer pediu pra adicionar | Influencers → "+ Novo influencer" |
| Pagar comissões do mês | Comissões → filtra Pendentes → bulk "Marcar todas" |
| Investigar custo alto da Claude API | Tokens IA → vê quem está consumindo mais |
| User pediu pra estender trial | Usuários → busca → "+7d trial" |
| Free pra parceiro / streamer | Usuários → busca → "Comp" (acesso vitalício) |
| User com pagamento atrasado | Assinaturas → filtro past_due → pega lista pra contactar |

## Phase 4 — Não entregue (futuro)

- **Histórico de webhooks** com replay (hoje só lê `asaas_webhook_events` via SQL)
- **Bulk email** pra users (anúncios, comunicação)
- **Feature flags** simples (liga/desliga features sem deploy)
- **Audit log** de ações admin (quem alterou o quê)
- **Refund flow** integrado com Asaas (hoje admin faz manual no painel Asaas)
- **Proration** pra mudanças de plano

---

# Migration 0006 — Leak sessions no Supabase

Antes as análises de leaks ficavam no `localStorage` (até 5 por device). Agora movem pro Supabase:
- Cross-device (login em outro browser e enxerga as análises)
- Admin vê quem está analisando (via RLS de admin)
- Cap de 5 sessões por user mantido via trigger SQL

## Rodar a migration

Dashboard → SQL Editor → cola [`supabase/migrations/0006_leak_sessions.sql`](poker-trainer/supabase/migrations/0006_leak_sessions.sql) → Run.

Cria:
- Tabela `leak_sessions` (1 row por análise, com `summary`, `drills`, `hand_ids`, etc. em JSONB)
- RLS: user vê só as próprias; admin vê todas
- Trigger `enforce_leak_sessions_limit`: depois de cada INSERT, deleta as mais antigas mantendo top 5 por user
- Índice `(user_id, saved_at desc)` pra hydrate rápido

## Migração automática do localStorage legado

Se você já tinha análises salvas no `localStorage` (key `poker-leaks-v1`):
- Na primeira vez que logar **depois da migration**, o leaksStore detecta dados antigos
- Insere até 5 sessões mais recentes no Supabase
- Apaga a key do `localStorage`
- Console mostra: `[leaks] migrou N sessões do localStorage pro Supabase`

Não precisa fazer nada manual — roda automático.

## Análise: o que mais migrar do localStorage?

Análise feita: **nada além de leaks vale migrar**. Tabela de decisão:

| localStorage key | Conteúdo | Migrar? | Por quê |
|---|---|---|---|
| `poker-leaks-v1` | 5 análises de IA | ✅ **Sim** | Conteúdo valioso, cross-device, ~25KB/user max |
| `poker-game-v1` | Open Range: sessão, history, settings | ❌ Não | Training data; churn alto; recomputável |
| `cbet-trainer-v1` | C-Bet: sessão, history, settings | ❌ Não | Training data |
| `threebet-trainer-v1` | 3-Bet: sessão, history, settings | ❌ Não | Training data |
| `street-trainer-v1` | Street: sessão, history, settings | ❌ Não | Training data |
| `dev_bypass_auth` | Flag dev local | ❌ Não | Por design é local |
| Auth tokens (`sb-*`) | Sessão Supabase | ❌ Não | Supabase SDK gerencia |

**Princípio aplicado:** só migra o que (a) é valioso preservar entre devices, (b) tem cardinalidade baixa (não cresce com volume de jogo), e (c) tem custo de DB justificado. Training data viola (b) — cresce a cada mão jogada. Settings violam (c) — trivial reconfigurar.

Se quiser sincronizar settings cross-device no futuro, considera salvar em `profiles` (1 row/user, JSONB com prefs). Mas não recomendo agora — feature de baixo valor pro custo de manutenção.
