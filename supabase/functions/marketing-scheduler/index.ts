// ════════════════════════════════════════════════════════════════════════════
// marketing-scheduler — Edge Function
// ────────────────────────────────────────────────────────────────────────────
// Função "tick" do agente de marketing. Pode ser chamada periodicamente
// (via pg_cron, GitHub Actions ou manualmente pelo admin). Faz 3 coisas:
//
//   1. AGENDA: pega posts com status='approved' e scheduled_for=null,
//      calcula o próximo slot ótimo e marca como 'scheduled'.
//
//   2. PUBLICA: pega posts com status='scheduled' e scheduled_for<=now().
//      - Se ig_account.publish_mode='auto' E access_token presente:
//        chama Instagram Graph API (fase 2 — esqueleto preparado).
//      - Caso contrário: marca como 'approved' aguardando admin baixar
//        e publicar manualmente (sinaliza no painel).
//
//   3. GERA: se agent_enabled e quantidade de posts pending<config.posts_per_day,
//      gera novo draft chamando marketing-generate internamente.
//
// Auth: aceita JWT de admin OU x-cron-secret header (pra cron jobs).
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

// ── Pick next engagement slot ───────────────────────────────────────────
async function pickNextSlot(
  admin: any,
  postType: 'feed' | 'story',
  timezone: string,
  skipBeforeMs: number = 5 * 60_000,
): Promise<Date | null> {
  const { data: slots } = await admin
    .from('marketing_engagement_slots')
    .select('day_of_week, hour_of_day, score')
    .eq('post_type', postType)
    .order('score', { ascending: false })
  if (!slots?.length) return null

  const now = new Date()
  const tzNow = new Date(now.toLocaleString('en-US', { timeZone: timezone }))
  const offsetMs = tzNow.getTime() - now.getTime()

  let best: { date: Date; score: number } | null = null
  for (let dayAhead = 0; dayAhead < 7; dayAhead++) {
    const candidate = new Date(tzNow)
    candidate.setDate(candidate.getDate() + dayAhead)
    const dow = candidate.getDay()
    for (const slot of slots) {
      if (slot.day_of_week !== dow) continue
      const slotDate = new Date(candidate)
      slotDate.setHours(slot.hour_of_day, 0, 0, 0)
      const slotUtc = new Date(slotDate.getTime() - offsetMs)
      if (slotUtc.getTime() < now.getTime() + skipBeforeMs) continue
      if (!best || slot.score > best.score) {
        best = { date: slotUtc, score: slot.score }
      }
    }
    if (best && best.score >= 0.85) return best.date
  }
  return best?.date ?? null
}

// ── Publicar no Instagram via Graph API (fase 2) ────────────────────────
async function publishToInstagram(
  igAccount: any,
  post: any,
): Promise<{ ok: true; mediaId: string } | { ok: false; error: string }> {
  // Fase 2: integração real com Graph API
  // Por enquanto retorna `not_configured` se faltar token, o que faz o
  // scheduler marcar o post como "approved" (aguardando ação manual).
  if (!igAccount?.access_token || !igAccount?.ig_user_id) {
    return { ok: false, error: 'manual_publish_required' }
  }

  try {
    // Step 1: criar container de mídia
    const containerResp = await fetch(
      `https://graph.facebook.com/v21.0/${igAccount.ig_user_id}/media`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_url: post.image_url,
          caption: post.caption,
          access_token: igAccount.access_token,
        }),
      },
    )
    if (!containerResp.ok) {
      const err = await containerResp.json().catch(() => ({}))
      return { ok: false, error: `container: ${err?.error?.message || containerResp.statusText}` }
    }
    const container = await containerResp.json()
    if (!container.id) return { ok: false, error: 'no_container_id' }

    // Step 2: publicar o container
    const publishResp = await fetch(
      `https://graph.facebook.com/v21.0/${igAccount.ig_user_id}/media_publish`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creation_id: container.id,
          access_token: igAccount.access_token,
        }),
      },
    )
    if (!publishResp.ok) {
      const err = await publishResp.json().catch(() => ({}))
      return { ok: false, error: `publish: ${err?.error?.message || publishResp.statusText}` }
    }
    const published = await publishResp.json()
    if (!published.id) return { ok: false, error: 'no_media_id' }
    return { ok: true, mediaId: published.id }
  } catch (e) {
    return { ok: false, error: `exception: ${(e as Error).message}` }
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
  const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const CRON_SECRET = Deno.env.get('MARKETING_CRON_SECRET')

  // ── Auth: aceita JWT admin OU x-cron-secret ─────────────────────────
  const cronHeader = req.headers.get('x-cron-secret')
  const authHeader = req.headers.get('Authorization')

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  let authorized = false
  if (CRON_SECRET && cronHeader && cronHeader === CRON_SECRET) {
    authorized = true
  } else if (authHeader?.startsWith('Bearer ')) {
    const jwt = authHeader.replace('Bearer ', '')
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    })
    const { data: { user } } = await userClient.auth.getUser()
    if (user) {
      const { data: profile } = await admin
        .from('profiles')
        .select('is_admin')
        .eq('id', user.id)
        .single()
      authorized = profile?.is_admin === true
    }
  }
  if (!authorized) return json({ error: 'unauthorized' }, 401)

  // ── Config global ───────────────────────────────────────────────────
  const { data: config } = await admin
    .from('marketing_config')
    .select('*')
    .eq('id', 1)
    .single()
  if (!config) return json({ error: 'marketing_config_missing' }, 500)

  const timezone = config.timezone || 'America/Sao_Paulo'
  const stats = {
    scheduled: 0,
    published: 0,
    awaiting_manual: 0,
    failed: 0,
    generated: 0,
    errors: [] as string[],
  }

  // ── 1. SCHEDULE: approved + sem scheduled_for → marcar slot ─────────
  const { data: toSchedule } = await admin
    .from('marketing_posts')
    .select('id, post_type')
    .eq('status', 'approved')
    .is('scheduled_for', null)
  for (const p of toSchedule || []) {
    const slot = await pickNextSlot(admin, p.post_type, timezone)
    if (!slot) continue
    const { error } = await admin
      .from('marketing_posts')
      .update({ status: 'scheduled', scheduled_for: slot.toISOString() })
      .eq('id', p.id)
    if (error) stats.errors.push(`schedule ${p.id}: ${error.message}`)
    else stats.scheduled++
  }

  // ── 2. PUBLISH: scheduled + scheduled_for<=now ──────────────────────
  const { data: toPublish } = await admin
    .from('marketing_posts')
    .select(`
      id, ig_account_id, caption, image_url, post_type,
      ig_account:marketing_ig_accounts!ig_account_id(*)
    `)
    .eq('status', 'scheduled')
    .lte('scheduled_for', new Date().toISOString())

  for (const p of toPublish || []) {
    // Marcar como "publishing" para evitar duplicação se cron rodar concorrente
    const { error: lockErr } = await admin
      .from('marketing_posts')
      .update({ status: 'publishing' })
      .eq('id', p.id)
      .eq('status', 'scheduled')   // CAS — só pega quem ainda tá scheduled
    if (lockErr) { stats.errors.push(`lock ${p.id}: ${lockErr.message}`); continue }

    const igAccount = (p as any).ig_account
    const mode = igAccount?.publish_mode || 'manual'

    if (mode === 'manual' || !igAccount?.access_token) {
      // Fase 1 (atual): aguardando admin baixar e postar manualmente
      // Reverte pra "approved" pra ficar visível na lista de "pronto pra postar"
      await admin
        .from('marketing_posts')
        .update({
          status: 'approved',
          publish_error: 'Aguardando publicação manual (modo manual ou sem access_token).',
        })
        .eq('id', p.id)
      stats.awaiting_manual++
      continue
    }

    const result = await publishToInstagram(igAccount, p)
    if (result.ok) {
      await admin
        .from('marketing_posts')
        .update({
          status: 'published',
          published_at: new Date().toISOString(),
          ig_media_id: result.mediaId,
          publish_error: null,
        })
        .eq('id', p.id)
      stats.published++
    } else {
      await admin
        .from('marketing_posts')
        .update({
          status: 'failed',
          publish_error: result.error,
        })
        .eq('id', p.id)
      stats.failed++
      stats.errors.push(`publish ${p.id}: ${result.error}`)
    }
  }

  // ── 3. GENERATE: gera drafts se agente ativo e abaixo da cadência ──
  if (config.agent_enabled && config.posts_per_day > 0) {
    // Conta drafts/pending nas últimas 24h pra respeitar cadência
    const since = new Date(Date.now() - 24 * 3600_000).toISOString()
    const { count: pendingCount } = await admin
      .from('marketing_posts')
      .select('id', { count: 'exact', head: true })
      .in('status', ['draft', 'pending_approval', 'approved', 'scheduled'])
      .gte('created_at', since)

    const toGenerate = Math.max(0, (config.posts_per_day || 0) - (pendingCount || 0))

    if (toGenerate > 0) {
      // Chama recursivamente a marketing-generate via fetch interno
      const genUrl = `${SUPABASE_URL}/functions/v1/marketing-generate`

      // Precisamos de um JWT admin pra chamar. Usamos um service-role via
      // header customizado: marketing-generate aceita só JWT, então geramos
      // uma chamada usando o SERVICE_ROLE_KEY como bearer (Edge functions
      // do mesmo project aceitam service_role como bearer).
      for (let i = 0; i < toGenerate; i++) {
        try {
          const r = await fetch(genUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            },
            body: JSON.stringify({ auto_schedule: false }),
          })
          if (r.ok) stats.generated++
          else {
            const errText = await r.text()
            stats.errors.push(`generate: ${r.status} ${errText.slice(0, 200)}`)
          }
        } catch (e) {
          stats.errors.push(`generate exception: ${(e as Error).message}`)
        }
      }
    }
  }

  return json({ ok: true, stats })
})
