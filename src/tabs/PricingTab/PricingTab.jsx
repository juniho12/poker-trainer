import { memo, useState, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabase'
import s from './PricingTab.module.css'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

const PLANS = [
  { id: 'monthly',   title: 'Mensal',     price: 70,  period: '/mês', per_month: 70, badge: null },
  { id: 'quarterly', title: 'Trimestral', price: 180, period: '/trim', per_month: 60, badge: '14% off' },
  { id: 'annual',    title: 'Anual',      price: 600, period: '/ano', per_month: 50, badge: 'MAIS POPULAR · 29% off', highlight: true },
]

function formatCpf(raw) {
  const d = raw.replace(/\D/g, '').slice(0, 14)
  if (d.length <= 11) {
    return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2}).*/, '$1.$2.$3-$4')
            .replace(/(\d{3})(\d{3})(\d{3}).*/, '$1.$2.$3-')
            .replace(/(\d{3})(\d{3}).*/, '$1.$2.')
            .replace(/(\d{3}).*/, '$1.')
  }
  return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2}).*/, '$1.$2.$3/$4-$5')
}

const PricingTab = memo(function PricingTab() {
  const { profile, user } = useAuth()
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [cpf, setCpf] = useState(profile?.cpf || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const status = profile?.subscription_status
  const isActive = status === 'active'

  const handleCheckout = useCallback(async () => {
    if (!selectedPlan) return
    const cpfDigits = cpf.replace(/\D/g, '')
    if (cpfDigits.length !== 11 && cpfDigits.length !== 14) {
      setError('CPF/CNPJ inválido. Digite só os números (11 dígitos pra CPF, 14 pra CNPJ).')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Sessão expirada. Faça login novamente.')

      const res = await fetch(`${SUPABASE_URL}/functions/v1/create-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
          'apikey': SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ plan: selectedPlan, cpfCnpj: cpfDigits }),
      })

      const data = await res.json()
      if (!res.ok) {
        if (data.error === 'already_active') throw new Error('Você já tem uma assinatura ativa.')
        throw new Error(data.detail || data.error || 'Erro ao criar checkout.')
      }

      if (data.invoiceUrl) {
        // Redireciona pra página de pagamento Asaas
        window.location.href = data.invoiceUrl
      } else {
        setError('Cobrança criada, mas link de pagamento não retornou. Veja em "Minha Conta".')
        setLoading(false)
      }
    } catch (err) {
      setError(err?.message || 'Erro inesperado.')
      setLoading(false)
    }
  }, [selectedPlan, cpf])

  if (isActive) {
    return (
      <div className={s.root}>
        <div className={s.activeCard}>
          <div className={s.activeIcon}>✓</div>
          <h1 className={s.activeTitle}>Você já é assinante</h1>
          <p className={s.activeText}>
            Plano atual: <strong>{profile.current_plan === 'monthly' ? 'Mensal' : profile.current_plan === 'quarterly' ? 'Trimestral' : 'Anual'}</strong>.
            Pra trocar de plano você precisa cancelar o atual em <strong>Minha Conta</strong> e assinar de novo.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className={s.root}>
      <header className={s.head}>
        <h1 className={s.title}>Escolha um plano</h1>
        <p className={s.subtitle}>
          {status === 'trialing'
            ? `Seu trial termina em ${profile?.trial_ends_at ? new Date(profile.trial_ends_at).toLocaleDateString('pt-BR') : 'breve'}. Assine pra não perder acesso.`
            : status === 'past_due'
              ? 'Seu pagamento está atrasado. Renove sua assinatura abaixo.'
              : status === 'canceled'
                ? 'Sua assinatura foi cancelada. Você pode reassinar a qualquer momento.'
                : 'Comece sua assinatura — Pix, Boleto ou Cartão de Crédito.'}
        </p>
        {profile?.referral_code_used && (
          <div className={s.refTag}>
            🎉 Cupom <strong>{profile.referral_code_used}</strong> ativo — desconto aplicado no checkout
          </div>
        )}
      </header>

      <div className={s.plansGrid}>
        {PLANS.map((plan) => {
          const isSelected = selectedPlan === plan.id
          return (
            <div
              key={plan.id}
              className={`${s.planCard} ${plan.highlight ? s.planHighlight : ''} ${isSelected ? s.planSelected : ''}`}
              onClick={() => setSelectedPlan(plan.id)}
            >
              {plan.badge && <div className={s.planBadge}>{plan.badge}</div>}
              <div className={s.planTitle}>{plan.title}</div>
              <div className={s.planPrice}>
                <span className={s.planCurrency}>R$</span>
                <span className={s.planValue}>{plan.price}</span>
                <span className={s.planPeriod}>{plan.period}</span>
              </div>
              <div className={s.planPerMonth}>
                {plan.id === 'monthly' ? 'cobrado mensalmente' : `equivale a R$${plan.per_month}/mês`}
              </div>
              <div className={s.planSelectMark}>
                {isSelected ? '● selecionado' : '○ selecionar'}
              </div>
            </div>
          )
        })}
      </div>

      <div className={s.checkoutPanel}>
        <h2 className={s.checkoutTitle}>Dados para emissão da nota</h2>
        <p className={s.checkoutHint}>
          O Asaas exige CPF/CNPJ para emitir cobrança e nota fiscal. Você só preenche uma vez.
        </p>

        <div className={s.fieldGroup}>
          <label className={s.label}>CPF ou CNPJ</label>
          <input
            type="text"
            className={s.input}
            placeholder="000.000.000-00"
            value={cpf}
            onChange={(e) => setCpf(formatCpf(e.target.value))}
            disabled={loading}
            inputMode="numeric"
          />
        </div>

        {error && <div className={s.error}>{error}</div>}

        <button
          className={s.payBtn}
          disabled={!selectedPlan || loading || cpf.replace(/\D/g, '').length < 11}
          onClick={handleCheckout}
        >
          {loading
            ? 'Criando cobrança...'
            : selectedPlan
              ? `Pagar com Pix / Boleto / Cartão →`
              : 'Selecione um plano acima'}
        </button>

        <div className={s.checkoutLegal}>
          Você será redirecionado pra página segura da Asaas pra completar o pagamento.
          Sem cartão guardado por nós. Cancele a qualquer momento.
        </div>
      </div>
    </div>
  )
})

export default PricingTab
