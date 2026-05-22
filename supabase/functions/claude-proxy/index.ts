// ════════════════════════════════════════════════════════════════════════════
// claude-proxy — Edge Function
// ────────────────────────────────────────────────────────────────────────────
// 1. Verifica JWT do user (Supabase Auth)
// 2. Checa cota de tokens do plano vs uso nos últimos 30 dias
// 3. Chama Anthropic Claude API
// 4. Loga uso em public.claude_usage
// 5. Retorna resposta + remaining tokens
//
// Secrets necessários (configurar via `supabase secrets set`):
//   - ANTHROPIC_API_KEY        — chave da Anthropic
//   - SUPABASE_URL             — já injetado automaticamente pelo Supabase
//   - SUPABASE_SERVICE_ROLE_KEY — já injetado automaticamente
// ════════════════════════════════════════════════════════════════════════════

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'

// ── Config ─────────────────────────────────────────────────────────────────
const DEFAULT_MODEL = 'claude-haiku-4-5-20251001'

// Cotas por plano (tokens nos últimos 30 dias — input + output combinados)
const QUOTA_BY_STATUS: Record<string, number> = {
  trialing:  50_000,
  active:    150_000,   // ajustado abaixo conforme plan
  past_due:  10_000,    // graça mínima
  canceled:  0,
  comped:    Number.MAX_SAFE_INTEGER,
}

const QUOTA_BY_PLAN: Record<string, number> = {
  monthly:   150_000,
  quarterly: 500_000,
  annual:    2_000_000,
}

// Custo por 1M tokens (USD) para o modelo padrão Haiku 4.5
const PRICING: Record<string, { input: number; output: number }> = {
  'claude-haiku-4-5-20251001': { input: 1.00,  output: 5.00 },
  'claude-sonnet-4-6':         { input: 3.00,  output: 15.00 },
  'claude-opus-4-7':           { input: 15.00, output: 75.00 },
}

const VALID_ENDPOINTS = new Set([
  'leaks', 'cbet', 'mda', 'hand_analysis', 'free_chat', 'import',
])

// ── CORS ───────────────────────────────────────────────────────────────────
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// ── Handler ────────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  // ── 1. Validar Authorization header ────────────────────────────────────
  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return json({ error: 'missing_auth' }, 401)
  }
  const jwt = authHeader.replace('Bearer ', '')

  // ── 2. Validar body ────────────────────────────────────────────────────
  let body: any
  try { body = await req.json() } catch { return json({ error: 'invalid_json' }, 400) }

  const {
    messages,
    system = '',
    max_tokens = 1200,
    model = DEFAULT_MODEL,
    endpoint,
  } = body || {}

  if (!Array.isArray(messages) || messages.length === 0) {
    return json({ error: 'messages_required' }, 400)
  }
  if (!endpoint || !VALID_ENDPOINTS.has(endpoint)) {
    return json({ error: 'invalid_endpoint', valid: Array.from(VALID_ENDPOINTS) }, 400)
  }

  // ── 3. Init Supabase com JWT do user ──────────────────────────────────
  const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
  const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')

  if (!ANTHROPIC_API_KEY) return json({ error: 'anthropic_key_not_configured' }, 500)

  // Client com JWT do user (respeita RLS) — só pra validar identity
  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  })
  const { data: { user }, error: userErr } = await userClient.auth.getUser()
  if (userErr || !user) return json({ error: 'invalid_session', detail: userErr?.message }, 401)

  // Client admin (service role) — pra ler perfil + escrever usage sem bloqueio RLS
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // ── 4. Buscar profile pra saber plano/status ──────────────────────────
  const { data: profile, error: profErr } = await admin
    .from('profiles')
    .select('subscription_status, current_plan, trial_ends_at, is_admin')
    .eq('id', user.id)
    .single()
  if (profErr || !profile) return json({ error: 'profile_not_found', detail: profErr?.message }, 403)

  // Admin nunca tem cota
  const isAdmin = profile.is_admin === true

  // Se trial expirou e ainda está como 'trialing' → bloqueia
  if (!isAdmin && profile.subscription_status === 'trialing') {
    if (profile.trial_ends_at && new Date(profile.trial_ends_at) < new Date()) {
      return json({ error: 'trial_expired', trial_ends_at: profile.trial_ends_at }, 402)
    }
  }

  // ── 5. Calcular cota e uso atual ───────────────────────────────────────
  let quota = isAdmin
    ? Number.MAX_SAFE_INTEGER
    : profile.subscription_status === 'active' && profile.current_plan
      ? QUOTA_BY_PLAN[profile.current_plan] ?? 150_000
      : QUOTA_BY_STATUS[profile.subscription_status] ?? 0

  // Soma uso nos últimos 30 dias
  const { data: usageRows } = await admin
    .from('claude_usage')
    .select('input_tokens, output_tokens')
    .eq('user_id', user.id)
    .gte('created_at', new Date(Date.now() - 30 * 86400_000).toISOString())

  const used = (usageRows || []).reduce(
    (acc, r) => acc + (r.input_tokens || 0) + (r.output_tokens || 0),
    0,
  )
  const remaining = Math.max(0, quota - used)

  if (!isAdmin && remaining === 0) {
    return json({
      error: 'quota_exceeded',
      used,
      quota,
      status: profile.subscription_status,
      plan: profile.current_plan,
    }, 429)
  }

  // ── 6. Chamar Anthropic ────────────────────────────────────────────────
  const anthropicReq: Record<string, unknown> = { model, max_tokens, messages }
  if (system) anthropicReq.system = system

  const aResp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(anthropicReq),
  })

  if (!aResp.ok) {
    const errBody = await aResp.json().catch(() => ({}))
    return json({
      error: 'anthropic_failed',
      status: aResp.status,
      detail: errBody?.error?.message || aResp.statusText,
    }, 502)
  }

  const aJson = await aResp.json()

  // ── 7. Logar usage ─────────────────────────────────────────────────────
  const usage = aJson.usage || {}
  const inputTokens  = usage.input_tokens  || 0
  const outputTokens = usage.output_tokens || 0
  const cacheRead    = usage.cache_read_input_tokens     || 0
  const cacheCreate  = usage.cache_creation_input_tokens || 0

  const pricing = PRICING[model] || PRICING[DEFAULT_MODEL]
  const costUsd =
    (inputTokens  * pricing.input  / 1_000_000) +
    (outputTokens * pricing.output / 1_000_000)

  await admin.from('claude_usage').insert({
    user_id: user.id,
    endpoint,
    model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    cache_read_tokens: cacheRead,
    cache_creation_tokens: cacheCreate,
    total_cost_usd: Number(costUsd.toFixed(6)),
  })

  // ── 8. Retornar resposta + metadata ────────────────────────────────────
  return json({
    content: aJson.content,
    usage: {
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      total_cost_usd: Number(costUsd.toFixed(6)),
      tokens_used_period: used + inputTokens + outputTokens,
      quota,
      tokens_remaining_period: Math.max(0, quota - (used + inputTokens + outputTokens)),
    },
  })
})
