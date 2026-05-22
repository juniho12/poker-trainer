// ════════════════════════════════════════════════════════════════════════════
// marketing-generate — Edge Function
// ────────────────────────────────────────────────────────────────────────────
// Gera um post de marketing (caption + imagem) baseado em uma feature do
// software. Salva como draft em marketing_posts pra admin aprovar.
//
// Body:
//   {
//     feature_id?: uuid,           // se omitido, escolhe feature ativa aleatória
//     ig_account_id?: uuid,         // se omitido, usa primeira active
//     post_type?: 'feed'|'story',   // default 'feed'
//     style_hint?: string,          // override do brand_voice opcional
//     auto_schedule?: boolean,      // se true, já agenda no próximo slot ótimo
//   }
//
// Auth: admin only (verifica profile.is_admin).
//
// Secrets:
//   ANTHROPIC_API_KEY (existente), SUPABASE_*, opcional HUGGINGFACE_TOKEN
// ════════════════════════════════════════════════════════════════════════════

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

const PRICING: Record<string, { input: number; output: number }> = {
  'claude-haiku-4-5-20251001': { input: 1.0, output: 5.0 },
  'claude-sonnet-4-6':         { input: 3.0, output: 15.0 },
  'claude-opus-4-7':           { input: 15.0, output: 75.0 },
}

// ── Engagement slot picker ───────────────────────────────────────────────
// Pega o próximo slot >= agora com maior score para o post_type pedido.
// Se não há slot futuro hoje, pula pro próximo dia.
async function pickNextSlot(
  admin: any,
  postType: 'feed' | 'story',
  timezone: string,
): Promise<Date | null> {
  const { data: slots } = await admin
    .from('marketing_engagement_slots')
    .select('day_of_week, hour_of_day, score')
    .eq('post_type', postType)
    .order('score', { ascending: false })

  if (!slots || slots.length === 0) return null

  // Pega "agora" no timezone configurado (Sao_Paulo por padrão)
  const now = new Date()
  const tzNow = new Date(now.toLocaleString('en-US', { timeZone: timezone }))
  const offsetMs = tzNow.getTime() - now.getTime()

  // Procura nos próximos 7 dias o slot mais cedo com score máximo
  let best: { date: Date; score: number } | null = null
  for (let dayAhead = 0; dayAhead < 7; dayAhead++) {
    const candidate = new Date(tzNow)
    candidate.setDate(candidate.getDate() + dayAhead)
    const dow = candidate.getDay()
    for (const slot of slots) {
      if (slot.day_of_week !== dow) continue
      const slotDate = new Date(candidate)
      slotDate.setHours(slot.hour_of_day, 0, 0, 0)
      // Em UTC real
      const slotUtc = new Date(slotDate.getTime() - offsetMs)
      if (slotUtc.getTime() < now.getTime() + 5 * 60_000) continue // pelo menos 5 min de frente
      if (!best || slot.score > best.score) {
        best = { date: slotUtc, score: slot.score }
      }
    }
    // Se já achou um slot com score alto neste dia, não precisa varrer mais
    if (best && best.score >= 0.85) return best.date
  }
  return best?.date ?? null
}

// ── Image generation (Pollinations.ai) ─────────────────────────────────
function buildPollinationsUrl(prompt: string, opts?: { width?: number; height?: number; seed?: number }) {
  const width = opts?.width ?? 1024
  const height = opts?.height ?? 1024
  const seed = opts?.seed ?? Math.floor(Math.random() * 1_000_000)
  const encoded = encodeURIComponent(prompt)
  // nologo=true esconde watermark; model=flux é o melhor disponível
  return `https://image.pollinations.ai/prompt/${encoded}?width=${width}&height=${height}&seed=${seed}&nologo=true&model=flux`
}

// ── Handler ─────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  let body: any
  try { body = await req.json() } catch { return json({ error: 'invalid_json' }, 400) }

  const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
  const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')
  if (!ANTHROPIC_API_KEY) return json({ error: 'anthropic_key_not_configured' }, 500)

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // ── Auth: aceita JWT admin OU service-role bearer (chamada interna do scheduler) ──
  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'missing_auth' }, 401)
  const bearer = authHeader.replace('Bearer ', '')

  let actorUserId: string | null = null
  let isInternalCall = false

  if (bearer === SUPABASE_SERVICE_ROLE_KEY) {
    // Chamada interna do scheduler — usa o id do primeiro admin pra logar usage
    isInternalCall = true
    const { data: firstAdmin } = await admin
      .from('profiles')
      .select('id')
      .eq('is_admin', true)
      .order('created_at', { ascending: true })
      .limit(1)
      .single()
    if (!firstAdmin) return json({ error: 'no_admin_to_attribute' }, 500)
    actorUserId = firstAdmin.id
  } else {
    // JWT de user real — valida e checa is_admin
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${bearer}` } },
    })
    const { data: { user }, error: userErr } = await userClient.auth.getUser()
    if (userErr || !user) return json({ error: 'invalid_session', detail: userErr?.message }, 401)
    const { data: profile } = await admin
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single()
    if (!profile?.is_admin) return json({ error: 'admin_only' }, 403)
    actorUserId = user.id
  }

  // ── 1. Buscar config global ─────────────────────────────────────────
  const { data: config } = await admin
    .from('marketing_config')
    .select('*')
    .eq('id', 1)
    .single()
  if (!config) return json({ error: 'marketing_config_missing' }, 500)

  // ── 2. Resolver feature ─────────────────────────────────────────────
  let feature
  if (body.feature_id) {
    const { data } = await admin
      .from('marketing_features')
      .select('*')
      .eq('id', body.feature_id)
      .single()
    feature = data
  } else {
    // pega feature ativa que tem menos posts gerados recentemente (rotação)
    const since = new Date(Date.now() - 14 * 86400_000).toISOString()
    const { data: features } = await admin
      .from('marketing_features')
      .select('id, slug, title, description, marketing_angles, pain_points, target_audience, tags')
      .eq('enabled', true)
    if (!features?.length) return json({ error: 'no_features_enabled' }, 400)
    const { data: recentPosts } = await admin
      .from('marketing_posts')
      .select('feature_id')
      .gte('created_at', since)
    const counts: Record<string, number> = {}
    for (const p of recentPosts || []) {
      if (p.feature_id) counts[p.feature_id] = (counts[p.feature_id] || 0) + 1
    }
    features.sort((a: any, b: any) => (counts[a.id] || 0) - (counts[b.id] || 0))
    feature = features[0]
  }
  if (!feature) return json({ error: 'feature_not_found' }, 404)

  // ── 3. Resolver IG account ──────────────────────────────────────────
  let igAccount
  if (body.ig_account_id) {
    const { data } = await admin
      .from('marketing_ig_accounts')
      .select('*')
      .eq('id', body.ig_account_id)
      .single()
    igAccount = data
  } else {
    const { data } = await admin
      .from('marketing_ig_accounts')
      .select('*')
      .eq('active', true)
      .limit(1)
      .single()
    igAccount = data
  }

  const postType: 'feed' | 'story' = body.post_type === 'story' ? 'story' : 'feed'
  const brandVoice =
    body.style_hint ||
    igAccount?.brand_voice ||
    'tom direto, casual brasileiro, com humor leve de poker, sem clichês motivacionais'
  const defaultHashtags: string[] = igAccount?.hashtags_default || ['#poker', '#pokertraining', '#mtt']

  // ── 4. Gerar texto via Claude ───────────────────────────────────────
  const model = config.text_model || 'claude-haiku-4-5-20251001'

  const systemPrompt = `Você é o agente de marketing do PokerTrainer, um SaaS de treinamento de poker para jogadores de MTT (low/mid stakes).
Seu trabalho é gerar posts de Instagram que geram engajamento real (comentários e saves), sem clichê motivacional.

Diretrizes:
- Tom: ${brandVoice}
- Idioma: Português brasileiro
- Formato: ${postType === 'story' ? 'Story curto (max 80 chars, 1-2 linhas, gancho)' : 'Feed post (gancho forte na 1ª linha, corpo conciso, CTA, 5-8 hashtags no final)'}
- Foque na DOR do jogador e como a feature resolve. Evite "aprenda", "domine", "torne-se". Use linguagem concreta.
- NÃO use emojis em excesso (max 2-3 no post inteiro).
- Hashtags: use exatamente estas + 2-3 contextuais: ${defaultHashtags.join(' ')}
- Retorne JSON estrito com schema {"caption": string, "image_prompt": string} e nada mais.
- O image_prompt é em INGLÊS, descreve uma imagem moderna, dark theme, poker, profissional. Inclua "${config.image_style_preset}".`

  const userPrompt = `Gere um post sobre a feature: "${feature.title}".

Descrição da feature: ${feature.description}

Público-alvo: ${feature.target_audience || 'jogadores de MTT low/mid stakes'}

Dores que essa feature resolve:
${(feature.pain_points || []).map((p: string) => `- ${p}`).join('\n') || '- (use sua intuição)'}

Ângulos de marketing possíveis:
${(feature.marketing_angles || []).map((a: string) => `- ${a}`).join('\n') || '- (livre)'}

Tags relacionadas: ${(feature.tags || []).join(', ') || '-'}

Lembre: retorne SOMENTE um JSON {"caption": "...", "image_prompt": "..."} sem explicação extra, sem markdown.`

  const aResp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 1500,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    }),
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
  const rawText: string = aJson.content?.[0]?.text || ''
  const inputTokens  = aJson.usage?.input_tokens  || 0
  const outputTokens = aJson.usage?.output_tokens || 0
  const pricing = PRICING[model] || PRICING['claude-haiku-4-5-20251001']
  const costUsd =
    (inputTokens * pricing.input / 1_000_000) +
    (outputTokens * pricing.output / 1_000_000)

  // Parsear JSON do Claude (com tolerância a markdown ```json)
  let parsed: { caption?: string; image_prompt?: string } = {}
  try {
    const cleaned = rawText.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim()
    parsed = JSON.parse(cleaned)
  } catch {
    return json({ error: 'parse_failed', raw: rawText.slice(0, 500) }, 502)
  }

  if (!parsed.caption || !parsed.image_prompt) {
    return json({ error: 'invalid_generation', raw: rawText.slice(0, 500) }, 502)
  }

  // ── 5. Gerar imagem (Pollinations) ──────────────────────────────────
  const dimensions =
    postType === 'story'
      ? { width: 1080, height: 1920 }
      : { width: 1080, height: 1080 }

  const imageUrl = buildPollinationsUrl(parsed.image_prompt, dimensions)

  // Log da chamada Claude em claude_usage (mesmo padrão das outras features)
  await admin.from('claude_usage').insert({
    user_id: actorUserId,
    endpoint: 'marketing',
    model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    cache_read_tokens: aJson.usage?.cache_read_input_tokens || 0,
    cache_creation_tokens: aJson.usage?.cache_creation_input_tokens || 0,
    total_cost_usd: Number(costUsd.toFixed(6)),
  })

  // ── 6. Calcular scheduled_for se auto_schedule ──────────────────────
  let scheduledFor: Date | null = null
  if (body.auto_schedule) {
    scheduledFor = await pickNextSlot(admin, postType, config.timezone || 'America/Sao_Paulo')
  }

  // ── 7. Inserir post como draft (ou scheduled se auto) ───────────────
  const initialStatus = config.require_approval
    ? 'pending_approval'
    : (scheduledFor ? 'scheduled' : 'approved')

  const { data: inserted, error: insErr } = await admin
    .from('marketing_posts')
    .insert({
      ig_account_id: igAccount?.id ?? null,
      feature_id: feature.id,
      post_type: postType,
      caption: parsed.caption,
      image_url: imageUrl,
      image_prompt: parsed.image_prompt,
      text_prompt: userPrompt,
      status: initialStatus,
      scheduled_for: scheduledFor?.toISOString() ?? null,
      generated_by_model: model,
      generation_cost_usd: Number(costUsd.toFixed(6)),
      generation_tokens: inputTokens + outputTokens,
    })
    .select()
    .single()

  if (insErr) return json({ error: 'insert_failed', detail: insErr.message }, 500)

  return json({
    ok: true,
    post: inserted,
    cost_usd: Number(costUsd.toFixed(6)),
  })
})
