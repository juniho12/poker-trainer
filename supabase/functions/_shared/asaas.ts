// ════════════════════════════════════════════════════════════════════════════
// Asaas client helpers — compartilhado entre Edge Functions
// ────────────────────────────────────────────────────────────────────────────
// Secrets:
//   ASAAS_API_KEY  — chave da API (sandbox ou produção)
//   ASAAS_ENV      — 'sandbox' (default) ou 'production'
// ════════════════════════════════════════════════════════════════════════════

export function asaasBaseUrl(): string {
  const env = (Deno.env.get('ASAAS_ENV') || 'sandbox').toLowerCase()
  return env === 'production'
    ? 'https://www.asaas.com/api/v3'
    : 'https://sandbox.asaas.com/api/v3'
}

export function asaasHeaders(): Record<string, string> {
  const key = Deno.env.get('ASAAS_API_KEY')
  if (!key) throw new Error('ASAAS_API_KEY não configurada')
  return {
    'Content-Type': 'application/json',
    'access_token': key,
    'User-Agent': 'PokerTrainer/1.0',
  }
}

export async function asaasFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const url = `${asaasBaseUrl()}${path}`
  const res = await fetch(url, {
    ...init,
    headers: { ...asaasHeaders(), ...(init.headers || {}) },
  })
  return res
}

export interface AsaasCustomerInput {
  name: string
  email: string
  cpfCnpj: string
  externalReference?: string
}

export async function asaasCreateCustomer(input: AsaasCustomerInput): Promise<{ id: string }> {
  const res = await asaasFetch('/customers', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!res.ok) {
    const detail = await res.text()
    throw new Error(`Asaas createCustomer falhou (${res.status}): ${detail}`)
  }
  return res.json()
}

export interface AsaasSubscriptionInput {
  customer: string
  billingType: 'BOLETO' | 'CREDIT_CARD' | 'PIX' | 'UNDEFINED'
  value: number
  cycle: 'MONTHLY' | 'QUARTERLY' | 'YEARLY'
  nextDueDate: string  // YYYY-MM-DD
  description: string
  externalReference?: string
  discount?: { value: number; dueDateLimitDays: number; type: 'FIXED' | 'PERCENTAGE' }
}

export async function asaasCreateSubscription(input: AsaasSubscriptionInput): Promise<any> {
  const res = await asaasFetch('/subscriptions', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!res.ok) {
    const detail = await res.text()
    throw new Error(`Asaas createSubscription falhou (${res.status}): ${detail}`)
  }
  return res.json()
}

export async function asaasGetSubscriptionPayments(subscriptionId: string): Promise<any> {
  const res = await asaasFetch(`/payments?subscription=${encodeURIComponent(subscriptionId)}&limit=10`)
  if (!res.ok) {
    const detail = await res.text()
    throw new Error(`Asaas listar pagamentos falhou (${res.status}): ${detail}`)
  }
  return res.json()
}

export async function asaasCancelSubscription(subscriptionId: string): Promise<void> {
  const res = await asaasFetch(`/subscriptions/${encodeURIComponent(subscriptionId)}`, {
    method: 'DELETE',
  })
  if (!res.ok) {
    const detail = await res.text()
    throw new Error(`Asaas cancelSubscription falhou (${res.status}): ${detail}`)
  }
}

// CORS comum
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, asaas-access-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS, DELETE',
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// Validação básica de CPF/CNPJ (só dígitos, formato)
export function normalizeCpfCnpj(raw: string): string | null {
  const digits = (raw || '').replace(/\D/g, '')
  if (digits.length === 11 || digits.length === 14) return digits
  return null
}
