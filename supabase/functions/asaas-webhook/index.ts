// ════════════════════════════════════════════════════════════════════════════
// asaas-webhook — Edge Function
// ────────────────────────────────────────────────────────────────────────────
// Recebe eventos da Asaas. Valida token, dedup por event id, atualiza
// subscription_status do profile e gera commission_events quando aplicável.
//
// Eventos tratados:
//   PAYMENT_CONFIRMED / PAYMENT_RECEIVED → status=active, registra comissão
//   PAYMENT_OVERDUE                       → status=past_due
//   PAYMENT_REFUNDED                      → log apenas
//   SUBSCRIPTION_INACTIVATED              → status=canceled
//   SUBSCRIPTION_DELETED                  → status=canceled
//
// Segurança:
//   Verifica header 'asaas-access-token' contra ASAAS_WEBHOOK_SECRET (configurado
//   no dashboard do Asaas em "Webhooks").
// ════════════════════════════════════════════════════════════════════════════

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'
import { corsHeaders, json } from '../_shared/asaas.ts'

const ACTIVE_EVENTS  = new Set(['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'])
const OVERDUE_EVENTS = new Set(['PAYMENT_OVERDUE'])
const CANCEL_EVENTS  = new Set(['SUBSCRIPTION_INACTIVATED', 'SUBSCRIPTION_DELETED'])

function planToStatus(eventType: string): string | null {
  if (ACTIVE_EVENTS.has(eventType))  return 'active'
  if (OVERDUE_EVENTS.has(eventType)) return 'past_due'
  if (CANCEL_EVENTS.has(eventType))  return 'canceled'
  return null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  // ── 1. Valida token ─────────────────────────────────────────────────────
  const expectedSecret = Deno.env.get('ASAAS_WEBHOOK_SECRET')
  const givenSecret = req.headers.get('asaas-access-token')
  if (expectedSecret && givenSecret !== expectedSecret) {
    return json({ error: 'invalid_webhook_secret' }, 401)
  }

  // ── 2. Body ────────────────────────────────────────────────────────────
  let event: any
  try { event = await req.json() } catch { return json({ error: 'invalid_json' }, 400) }

  const eventId = event?.id || event?.event_id
  const eventType = event?.event
  if (!eventId || !eventType) {
    return json({ error: 'missing_event_fields' }, 400)
  }

  // ── 3. Supabase service role ───────────────────────────────────────────
  const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // ── 4. Idempotência ────────────────────────────────────────────────────
  const { error: dupErr } = await admin.from('asaas_webhook_events').insert({
    asaas_event_id: eventId,
    event_type: eventType,
    payload: event,
  })
  if (dupErr) {
    // Conflito = evento já processado → 200 (Asaas para de tentar)
    if (dupErr.code === '23505') {
      return json({ ok: true, dedup: true })
    }
    console.error('[webhook] erro inserindo event:', dupErr)
    return json({ error: 'db_insert_failed', detail: dupErr.message }, 500)
  }

  // ── 5. Processa por tipo ───────────────────────────────────────────────
  const payment = event.payment
  const subscriptionId = payment?.subscription || event.subscription?.id

  if (!subscriptionId) {
    console.warn('[webhook] evento sem subscription:', eventType)
    return json({ ok: true, note: 'no_subscription_in_payload' })
  }

  // Acha a subscription local
  const { data: sub } = await admin
    .from('subscriptions')
    .select('id, user_id, plan, influencer_id, influencer_code, value')
    .eq('asaas_subscription_id', subscriptionId)
    .maybeSingle()

  if (!sub) {
    console.warn('[webhook] subscription não encontrada:', subscriptionId)
    return json({ ok: true, note: 'sub_not_found_locally' })
  }

  const newStatus = planToStatus(eventType)

  // ── 6. Atualiza subscription + profile ─────────────────────────────────
  if (newStatus) {
    const updates: Record<string, unknown> = { status: newStatus }
    if (newStatus === 'canceled') updates.canceled_at = new Date().toISOString()
    if (payment?.invoiceUrl) updates.last_invoice_url = payment.invoiceUrl

    await admin.from('subscriptions').update(updates).eq('id', sub.id)

    const profileUpdate: Record<string, unknown> = { subscription_status: newStatus }
    if (newStatus === 'active') profileUpdate.current_plan = sub.plan
    if (newStatus === 'canceled') profileUpdate.current_plan = null
    await admin.from('profiles').update(profileUpdate).eq('id', sub.user_id)
  }

  // ── 7. Registra comissão se foi pagamento + tem influencer ─────────────
  if (ACTIVE_EVENTS.has(eventType) && sub.influencer_id && payment?.value) {
    const paymentId = payment.id
    const paymentValue = Number(payment.value) || 0

    // Lê commission_pct atual do influencer (pode ter mudado depois do signup)
    const { data: inf } = await admin
      .from('influencers')
      .select('commission_pct, active')
      .eq('id', sub.influencer_id)
      .single()

    if (inf && inf.active) {
      const commissionPct = Number(inf.commission_pct)
      const commissionValue = Math.round((paymentValue * commissionPct / 100) * 100) / 100

      // Insert ignora se asaas_payment_id duplicado (unique constraint)
      const { error: commErr } = await admin.from('commission_events').insert({
        influencer_id: sub.influencer_id,
        user_id: sub.user_id,
        subscription_id: sub.id,
        asaas_payment_id: paymentId,
        payment_value: paymentValue,
        commission_pct: commissionPct,
        commission_value: commissionValue,
      })
      if (commErr && commErr.code !== '23505') {
        console.error('[webhook] erro registrando comissão:', commErr)
      }
    }
  }

  return json({ ok: true, eventType, newStatus })
})
