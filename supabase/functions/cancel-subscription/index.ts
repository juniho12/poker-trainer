// ════════════════════════════════════════════════════════════════════════════
// cancel-subscription — Edge Function
// ────────────────────────────────────────────────────────────────────────────
// Cancela a subscription do user no Asaas + atualiza local.
// User mantém acesso até a próxima data de cobrança (next_due_date).
// ════════════════════════════════════════════════════════════════════════════

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'
import { asaasCancelSubscription, corsHeaders, json } from '../_shared/asaas.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'missing_auth' }, 401)
  const jwt = authHeader.replace('Bearer ', '')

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

  // Pega a subscription mais recente do user que não está cancelada
  const { data: sub, error: subErr } = await admin
    .from('subscriptions')
    .select('id, asaas_subscription_id, status, next_due_date')
    .eq('user_id', user.id)
    .in('status', ['pending', 'active', 'past_due'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (subErr || !sub) return json({ error: 'no_active_subscription' }, 404)
  if (!sub.asaas_subscription_id) return json({ error: 'no_asaas_id' }, 500)

  // Cancela no Asaas
  try {
    await asaasCancelSubscription(sub.asaas_subscription_id)
  } catch (e) {
    return json({ error: 'asaas_cancel_failed', detail: String(e) }, 502)
  }

  // Marca local como canceled. O profile.subscription_status NÃO muda imediatamente
  // — user mantém acesso até next_due_date. O webhook SUBSCRIPTION_DELETED também
  // dispara mas pode demorar; fazemos update otimista aqui.
  await admin.from('subscriptions')
    .update({ status: 'canceled', canceled_at: new Date().toISOString() })
    .eq('id', sub.id)

  // Status do profile só atualiza quando o ciclo atual realmente termina
  // (fica como 'active' até a próxima cobrança falhar — então 'canceled' via webhook).
  // Se quiser que o user perca acesso imediato, descomente:
  // await admin.from('profiles').update({ subscription_status: 'canceled' }).eq('id', user.id)

  return json({
    ok: true,
    canceled_at: new Date().toISOString(),
    access_until: sub.next_due_date,
  })
})
