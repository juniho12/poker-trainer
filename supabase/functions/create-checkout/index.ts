// ════════════════════════════════════════════════════════════════════════════
// create-checkout — Edge Function
// ────────────────────────────────────────────────────────────────────────────
// Fluxo:
//   1. Valida JWT do user
//   2. Recebe { plan, cpfCnpj } do body
//   3. Garante que user não tem subscription ativa
//   4. Resolve influencer pelo profiles.referral_code_used (se houver)
//   5. Cria/reutiliza customer no Asaas
//   6. Cria subscription com desconto se referido
//   7. Espelha em public.subscriptions (status='pending')
//   8. Retorna { invoiceUrl } para o frontend redirecionar
// ════════════════════════════════════════════════════════════════════════════

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'
import {
  asaasCreateCustomer,
  asaasCreateSubscription,
  asaasGetSubscriptionPayments,
  normalizeCpfCnpj,
  corsHeaders,
  json,
} from '../_shared/asaas.ts'

const PLAN_CONFIG: Record<string, { value: number; cycle: 'MONTHLY'|'QUARTERLY'|'YEARLY'; label: string }> = {
  monthly:   { value: 70,  cycle: 'MONTHLY',   label: 'Plano Mensal' },
  quarterly: { value: 180, cycle: 'QUARTERLY', label: 'Plano Trimestral' },
  annual:    { value: 600, cycle: 'YEARLY',    label: 'Plano Anual' },
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  // 1. Validar JWT
  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'missing_auth' }, 401)
  const jwt = authHeader.replace('Bearer ', '')

  // 2. Body
  let body: any
  try { body = await req.json() } catch { return json({ error: 'invalid_json' }, 400) }
  const { plan, cpfCnpj } = body || {}
  if (!plan || !PLAN_CONFIG[plan]) {
    return json({ error: 'invalid_plan', valid: Object.keys(PLAN_CONFIG) }, 400)
  }
  const normalizedCpf = normalizeCpfCnpj(cpfCnpj || '')
  if (!normalizedCpf) return json({ error: 'invalid_cpf' }, 400)

  // 3. Supabase clients
  const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
  const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  })
  const { data: { user }, error: userErr } = await userClient.auth.getUser()
  if (userErr || !user) return json({ error: 'invalid_session' }, 401)

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // 4. Profile
  const { data: profile, error: profErr } = await admin
    .from('profiles')
    .select('id, email, display_name, cpf, asaas_customer_id, subscription_status, referral_code_used')
    .eq('id', user.id)
    .single()
  if (profErr || !profile) return json({ error: 'profile_not_found' }, 404)

  // 5. Bloqueia se já tem subscription ativa
  if (profile.subscription_status === 'active') {
    return json({ error: 'already_active' }, 409)
  }

  // 6. Resolve influencer
  let influencerId: string | null = null
  let influencerCode: string | null = profile.referral_code_used || null
  let discountPct = 0

  if (influencerCode) {
    const { data: inf } = await admin
      .from('influencers')
      .select('id, code, discount_pct, active')
      .eq('code', influencerCode)
      .eq('active', true)
      .maybeSingle()
    if (inf) {
      influencerId = inf.id
      discountPct = Number(inf.discount_pct) || 0
    } else {
      // Código foi salvo mas o influencer não existe/não está ativo — limpa
      influencerCode = null
    }
  }

  // 7. Calcula valor
  const planCfg = PLAN_CONFIG[plan]
  const baseValue = planCfg.value
  const value = Math.round((baseValue * (1 - discountPct / 100)) * 100) / 100

  // 8. Customer no Asaas
  let asaasCustomerId = profile.asaas_customer_id
  try {
    if (!asaasCustomerId) {
      const cust = await asaasCreateCustomer({
        name: profile.display_name || profile.email?.split('@')[0] || 'Cliente',
        email: profile.email!,
        cpfCnpj: normalizedCpf,
        externalReference: user.id,
      })
      asaasCustomerId = cust.id
      await admin.from('profiles')
        .update({ cpf: normalizedCpf, asaas_customer_id: asaasCustomerId })
        .eq('id', user.id)
    } else if (!profile.cpf) {
      // Customer já existe no Asaas mas CPF não foi salvo localmente
      await admin.from('profiles').update({ cpf: normalizedCpf }).eq('id', user.id)
    }
  } catch (e) {
    return json({ error: 'asaas_customer_failed', detail: String(e) }, 502)
  }

  // 9. Subscription no Asaas
  const today = new Date().toISOString().slice(0, 10)
  let asaasSub: any
  try {
    asaasSub = await asaasCreateSubscription({
      customer: asaasCustomerId!,
      billingType: 'UNDEFINED', // user escolhe Pix/Boleto/CC na hora
      value,
      cycle: planCfg.cycle,
      nextDueDate: today,
      description: `Poker Trainer — ${planCfg.label}`,
      externalReference: user.id,
    })
  } catch (e) {
    return json({ error: 'asaas_subscription_failed', detail: String(e) }, 502)
  }

  // 10. Pega URL da 1ª cobrança
  let invoiceUrl: string | null = null
  try {
    const payments = await asaasGetSubscriptionPayments(asaasSub.id)
    const first = payments?.data?.[0]
    invoiceUrl = first?.invoiceUrl || null
  } catch (e) {
    console.warn('[create-checkout] erro listando pagamentos:', e)
  }

  // 11. Espelha em subscriptions
  await admin.from('subscriptions').insert({
    user_id: user.id,
    asaas_customer_id: asaasCustomerId,
    asaas_subscription_id: asaasSub.id,
    plan,
    status: 'pending',
    value,
    base_value: baseValue,
    discount_pct: discountPct,
    influencer_id: influencerId,
    influencer_code: influencerCode,
    last_invoice_url: invoiceUrl,
    next_due_date: today,
  })

  return json({
    invoiceUrl,
    subscriptionId: asaasSub.id,
    plan,
    value,
    discount_pct: discountPct,
    influencer_code: influencerCode,
  })
})
