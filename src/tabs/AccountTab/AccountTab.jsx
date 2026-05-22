import { memo, useState, useCallback, useMemo, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import useGameStore from '../../store/gameStore'
import { supabase } from '../../lib/supabase'
import s from './AccountTab.module.css'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

// Cotas espelhadas do Edge Function (mantêm-se em sync manualmente — Phase 4 pode mover pro DB)
const QUOTA_BY_STATUS = {
  trialing: 50_000,
  active:   150_000,
  past_due: 10_000,
  canceled: 0,
  comped:   Number.MAX_SAFE_INTEGER,
}
const QUOTA_BY_PLAN = {
  monthly:   150_000,
  quarterly: 500_000,
  annual:    2_000_000,
}
const ENDPOINT_LABELS = {
  leaks:         'Análise de Leaks',
  cbet:          'C-Bet AI',
  mda:           'MDA',
  hand_analysis: 'Análise de Mão',
  free_chat:     'IA Coach (chat)',
  import:        'Import',
}

// ── Labels para mostrar valores legíveis ─────────────────────────────────
const BUYIN_LABELS = {
  '<1':    'Freeroll / < $1',
  '1-5':   '$1 – $5',
  '5-10':  '$5 – $10',
  '10-30': '$10 – $30',
  '30+':   '$30+',
}
const FORMAT_LABELS = {
  mtt_regular: 'MTT Regular',
  turbo:       'Turbo / Hyper',
  pko:         'PKO / Bounty',
  spin:        'Spin & Go',
  cash:        'Cash Game',
}
const SKILL_LABELS = {
  beginner:     'Iniciante',
  intermediate: 'Intermediário',
  advanced:     'Avançado',
}
const VOLUME_LABELS = {
  casual:  'Casual (1-3/sem)',
  serious: 'Sério (4-10/sem)',
  pro:     'Profissional (10+/sem)',
}
const GOAL_LABELS = {
  open_range: 'Open ranges',
  bb_defense: 'Defender BB',
  threebet:   '3-bet / 4-bet',
  cbet:       'C-bet pós-flop',
  icm:        'ICM / Bubble / FT',
  shortstack: 'Push/Fold short stack',
  leaks:      'Analisar leaks',
}
const PLAN_LABELS = {
  monthly:   'Mensal · R$70',
  quarterly: 'Trimestral · R$180',
  annual:    'Anual · R$600',
}

const STATUS_LABELS = {
  trialing:  { label: 'Trial ativo',     color: 'cyan' },
  active:    { label: 'Assinatura ativa', color: 'green' },
  past_due:  { label: 'Pagamento atrasado', color: 'yellow' },
  canceled:  { label: 'Cancelada',       color: 'red' },
  comped:    { label: 'Cortesia',         color: 'green' },
}

// ── Componente ───────────────────────────────────────────────────────────
const AccountTab = memo(function AccountTab() {
  const { user, profile, updateProfile, refreshProfile, signOut } = useAuth()
  const setActiveTab = useGameStore((st) => st.setActiveTab)

  const [displayName, setDisplayName] = useState(profile?.display_name || '')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState(null)
  const [subscription, setSubscription] = useState(null)
  const [canceling, setCanceling] = useState(false)
  const [cancelMsg, setCancelMsg] = useState(null)

  // Carrega subscription mais recente
  useEffect(() => {
    if (!user?.id) return
    let cancel = false
    supabase
      .from('subscriptions')
      .select('id, plan, status, value, last_invoice_url, next_due_date, canceled_at, created_at, influencer_code, discount_pct')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => { if (!cancel) setSubscription(data) })
    return () => { cancel = true }
  }, [user?.id])

  const handleCancel = useCallback(async () => {
    if (!subscription) return
    if (!window.confirm('Cancelar sua assinatura? Você mantém acesso até o fim do período pago.')) return
    setCanceling(true); setCancelMsg(null); setError(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch(`${SUPABASE_URL}/functions/v1/cancel-subscription`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
          'apikey': SUPABASE_ANON_KEY,
        },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || data.error || 'Erro ao cancelar.')
      setCancelMsg(`Cancelamento confirmado. Acesso até ${data.access_until ? new Date(data.access_until).toLocaleDateString('pt-BR') : 'fim do ciclo'}.`)
      setSubscription((prev) => prev ? { ...prev, status: 'canceled', canceled_at: data.canceled_at } : prev)
      await refreshProfile()
    } catch (err) {
      setError(err?.message || 'Erro inesperado.')
    } finally {
      setCanceling(false)
    }
  }, [subscription, refreshProfile])

  const trialEndsAt = profile?.trial_ends_at ? new Date(profile.trial_ends_at) : null
  const trialDaysLeft = trialEndsAt
    ? Math.max(0, Math.ceil((trialEndsAt - new Date()) / (1000 * 60 * 60 * 24)))
    : null

  const accountCreated = useMemo(() => {
    if (!profile?.created_at) return null
    return new Date(profile.created_at).toLocaleDateString('pt-BR', {
      day: '2-digit', month: 'long', year: 'numeric',
    })
  }, [profile?.created_at])

  const status = STATUS_LABELS[profile?.subscription_status] || { label: '—', color: 'muted' }

  const handleSaveName = useCallback(async () => {
    if (!displayName.trim() || displayName === profile?.display_name) return
    setSaving(true); setError(null); setSaved(false)
    try {
      await updateProfile({ display_name: displayName.trim() })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setError(err?.message || 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }, [displayName, profile, updateProfile])

  const handleRedoOnboarding = useCallback(async () => {
    if (!window.confirm('Refazer o questionário de onboarding? Suas respostas atuais serão sobrescritas.')) return
    try {
      await updateProfile({ onboarded_at: null })
      // Onboarding gate vai detectar e mostrar wizard de novo
    } catch (err) {
      setError(err?.message || 'Erro.')
    }
  }, [updateProfile])

  if (!profile) {
    return (
      <div className={s.root}>
        <div className={s.empty}>Carregando perfil...</div>
      </div>
    )
  }

  return (
    <div className={s.root}>

      <header className={s.head}>
        <h1 className={s.title}>Minha Conta</h1>
        <p className={s.subtitle}>Edite seu perfil, veja status da assinatura e refaça o onboarding se quiser ajustar suas respostas.</p>
      </header>

      {/* ── PERFIL ── */}
      <section className={s.section}>
        <div className={s.sectionHeader}>
          <span className={s.sectionTitle}>👤 Perfil</span>
        </div>
        <div className={s.card}>
          <div className={s.fieldGroup}>
            <label className={s.label}>Nome</label>
            <div className={s.editRow}>
              <input
                className={s.input}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Como devemos te chamar?"
              />
              <button
                className={s.primaryBtn}
                onClick={handleSaveName}
                disabled={saving || !displayName.trim() || displayName === profile.display_name}
              >
                {saving ? 'Salvando...' : saved ? '✓ Salvo' : 'Salvar'}
              </button>
            </div>
          </div>

          <div className={s.fieldGroup}>
            <label className={s.label}>Email</label>
            <div className={s.readonly}>{user?.email}</div>
          </div>

          <div className={s.fieldGroup}>
            <label className={s.label}>Conta criada em</label>
            <div className={s.readonly}>{accountCreated || '—'}</div>
          </div>

          {error && <div className={s.error}>{error}</div>}
        </div>
      </section>

      {/* ── ASSINATURA ── */}
      <section className={s.section}>
        <div className={s.sectionHeader}>
          <span className={s.sectionTitle}>💳 Assinatura</span>
        </div>
        <div className={s.card}>
          <div className={s.statusRow}>
            <div className={s.statusMain}>
              <span className={`${s.statusBadge} ${s[`status_${status.color}`]}`}>{status.label}</span>
              {profile.current_plan && (
                <span className={s.planLabel}>{PLAN_LABELS[profile.current_plan]}</span>
              )}
            </div>
            {profile.is_admin && <span className={s.adminTag}>ADMIN — acesso irrestrito</span>}
          </div>

          {profile.subscription_status === 'trialing' && (
            <div className={s.trialInfo}>
              <div className={s.trialDays}>
                <span className={s.trialNum}>{trialDaysLeft}</span>
                <span className={s.trialUnit}>{trialDaysLeft === 1 ? 'dia restante' : 'dias restantes'}</span>
              </div>
              <div className={s.trialText}>
                Termina em {trialEndsAt?.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })}.
                Depois disso você precisa assinar pra continuar usando o trainer e o IA Coach.
              </div>
            </div>
          )}

          {/* Pagamento pendente: link pra Asaas */}
          {subscription?.status === 'pending' && subscription.last_invoice_url && (
            <div className={s.pendingBox}>
              <div className={s.pendingTitle}>⏳ Pagamento pendente</div>
              <div className={s.pendingDesc}>
                Sua cobrança está aguardando pagamento. Clique no link abaixo pra pagar via Pix, Boleto ou Cartão.
              </div>
              <a href={subscription.last_invoice_url} target="_blank" rel="noopener noreferrer" className={s.payLink}>
                💳 Pagar agora →
              </a>
            </div>
          )}

          {/* Detalhes da subscription */}
          {subscription && (
            <div className={s.subDetails}>
              <div className={s.subRow}>
                <span className={s.subLabel}>Plano</span>
                <span className={s.subValue}>
                  {subscription.plan === 'monthly' ? 'Mensal R$70' : subscription.plan === 'quarterly' ? 'Trimestral R$180' : 'Anual R$600'}
                </span>
              </div>
              <div className={s.subRow}>
                <span className={s.subLabel}>Valor cobrado</span>
                <span className={s.subValue}>
                  R${Number(subscription.value).toFixed(2)}
                  {subscription.discount_pct > 0 && (
                    <span className={s.subDiscount}> ({subscription.discount_pct}% off · {subscription.influencer_code})</span>
                  )}
                </span>
              </div>
              {subscription.next_due_date && (
                <div className={s.subRow}>
                  <span className={s.subLabel}>Próxima cobrança</span>
                  <span className={s.subValue}>{new Date(subscription.next_due_date).toLocaleDateString('pt-BR')}</span>
                </div>
              )}
              {subscription.canceled_at && (
                <div className={s.subRow}>
                  <span className={s.subLabel}>Cancelada em</span>
                  <span className={s.subValue}>{new Date(subscription.canceled_at).toLocaleDateString('pt-BR')}</span>
                </div>
              )}
            </div>
          )}

          {cancelMsg && <div className={s.info}>{cancelMsg}</div>}

          {/* CTAs */}
          <div className={s.subActions}>
            {(!profile.subscription_status ||
              profile.subscription_status === 'trialing' ||
              profile.subscription_status === 'past_due' ||
              profile.subscription_status === 'canceled') && !profile.is_admin && (
              <button className={s.primaryBtn} onClick={() => setActiveTab('pricing')}>
                {profile.subscription_status === 'past_due' ? 'Renovar agora' : 'Assinar — escolher plano'}
              </button>
            )}
            {subscription && (subscription.status === 'active' || subscription.status === 'past_due') && (
              <button
                className={s.dangerBtn}
                onClick={handleCancel}
                disabled={canceling}
              >
                {canceling ? 'Cancelando...' : '✕ Cancelar assinatura'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ── USO DA IA ── */}
      <TokenUsageCard userId={user?.id} profile={profile} />

      {/* ── ONBOARDING ANSWERS ── */}
      <section className={s.section}>
        <div className={s.sectionHeader}>
          <span className={s.sectionTitle}>🎯 Suas respostas de onboarding</span>
          <button className={s.linkBtn} onClick={handleRedoOnboarding}>
            ↻ Refazer
          </button>
        </div>
        <div className={s.card}>
          {!profile.onboarded_at ? (
            <div className={s.empty}>Você ainda não preencheu o onboarding.</div>
          ) : (
            <div className={s.answerGrid}>
              <Answer label="Buy-in médio" value={BUYIN_LABELS[profile.avg_buyin] || '—'} />
              <Answer label="Nível"        value={SKILL_LABELS[profile.skill_level] || '—'} />
              <Answer label="Volume"       value={VOLUME_LABELS[profile.weekly_volume] || '—'} />
              <Answer
                label="Formatos"
                value={(profile.formats || []).map((f) => FORMAT_LABELS[f] || f).join(', ') || '—'}
              />
              <Answer
                label="Metas principais"
                value={(profile.primary_goals || []).map((g) => GOAL_LABELS[g] || g).join(', ') || '—'}
                span
              />
            </div>
          )}
        </div>
      </section>

      {/* ── PERIGO ── */}
      <section className={s.section}>
        <div className={s.sectionHeader}>
          <span className={s.sectionTitleDanger}>⚠ Zona perigosa</span>
        </div>
        <div className={`${s.card} ${s.cardDanger}`}>
          <div className={s.dangerRow}>
            <div>
              <div className={s.dangerTitle}>Sair da conta</div>
              <div className={s.dangerDesc}>Encerra a sessão neste navegador. Suas configurações ficam salvas.</div>
            </div>
            <button className={s.dangerBtn} onClick={signOut}>↪ Sair</button>
          </div>
        </div>
      </section>

    </div>
  )
})

function Answer({ label, value, span }) {
  return (
    <div className={`${s.answer} ${span ? s.answerSpan : ''}`}>
      <div className={s.answerLabel}>{label}</div>
      <div className={s.answerValue}>{value}</div>
    </div>
  )
}

// ── Card de uso de tokens (Chunk 1C) ─────────────────────────────────────
function TokenUsageCard({ userId, profile }) {
  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState([])
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!userId) return
    let cancel = false
    setLoading(true)
    supabase
      .from('claude_usage')
      .select('endpoint, input_tokens, output_tokens, total_cost_usd, created_at')
      .eq('user_id', userId)
      .gte('created_at', new Date(Date.now() - 30 * 86400_000).toISOString())
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (cancel) return
        if (error) { setError(error.message); setRows([]) }
        else setRows(data || [])
        setLoading(false)
      })
    return () => { cancel = true }
  }, [userId])

  const agg = useMemo(() => {
    const totals = { input: 0, output: 0, cost: 0, calls: rows.length }
    const byEndpoint = {}
    rows.forEach((r) => {
      totals.input  += r.input_tokens  || 0
      totals.output += r.output_tokens || 0
      totals.cost   += Number(r.total_cost_usd || 0)
      const e = r.endpoint || 'unknown'
      if (!byEndpoint[e]) byEndpoint[e] = { tokens: 0, calls: 0, cost: 0 }
      byEndpoint[e].tokens += (r.input_tokens || 0) + (r.output_tokens || 0)
      byEndpoint[e].calls  += 1
      byEndpoint[e].cost   += Number(r.total_cost_usd || 0)
    })
    return {
      ...totals,
      total: totals.input + totals.output,
      byEndpoint: Object.entries(byEndpoint).sort((a, b) => b[1].tokens - a[1].tokens),
    }
  }, [rows])

  const isAdmin = profile?.is_admin
  const quota = isAdmin
    ? null
    : profile?.subscription_status === 'active' && profile?.current_plan
      ? QUOTA_BY_PLAN[profile.current_plan] ?? 150_000
      : QUOTA_BY_STATUS[profile?.subscription_status] ?? 0

  const pctUsed = quota ? Math.min(100, (agg.total / quota) * 100) : 0
  const remaining = quota ? Math.max(0, quota - agg.total) : null
  const pctClass = pctUsed >= 90 ? s.status_red : pctUsed >= 70 ? s.status_yellow : s.status_green

  return (
    <section className={s.section}>
      <div className={s.sectionHeader}>
        <span className={s.sectionTitle}>🤖 Uso da Claude API · últimos 30 dias</span>
      </div>
      <div className={s.card}>

        {loading && <div className={s.empty}>Carregando consumo...</div>}
        {error && <div className={s.error}>Erro: {error}</div>}

        {!loading && !error && (
          <>
            <div className={s.tokenMain}>
              <div className={s.tokenStat}>
                <div className={s.tokenStatLabel}>Tokens consumidos</div>
                <div className={s.tokenStatValue}>{agg.total.toLocaleString('pt-BR')}</div>
              </div>
              <div className={s.tokenStat}>
                <div className={s.tokenStatLabel}>Chamadas</div>
                <div className={s.tokenStatValue}>{agg.calls.toLocaleString('pt-BR')}</div>
              </div>
              <div className={s.tokenStat}>
                <div className={s.tokenStatLabel}>Custo (USD)</div>
                <div className={s.tokenStatValue}>${agg.cost.toFixed(4)}</div>
              </div>
              {!isAdmin && quota !== null && (
                <div className={s.tokenStat}>
                  <div className={s.tokenStatLabel}>Restante</div>
                  <div className={`${s.tokenStatValue} ${remaining === 0 ? s.status_red : ''}`}>
                    {remaining.toLocaleString('pt-BR')}
                  </div>
                </div>
              )}
            </div>

            {!isAdmin && quota !== null && (
              <div className={s.tokenBar}>
                <div className={s.tokenBarLabel}>
                  <span>{Math.round(pctUsed)}% da cota usada ({quota.toLocaleString('pt-BR')} tokens / 30d)</span>
                </div>
                <div className={s.tokenBarTrack}>
                  <div
                    className={`${s.tokenBarFill} ${pctClass}`}
                    style={{ width: `${pctUsed}%` }}
                  />
                </div>
              </div>
            )}

            {isAdmin && (
              <div className={s.adminNoQuota}>
                ⭐ Como admin, você tem cota ilimitada. Esses números são informativos.
              </div>
            )}

            {agg.byEndpoint.length > 0 && (
              <div className={s.endpointList}>
                <div className={s.endpointHeader}>Distribuição por feature</div>
                {agg.byEndpoint.map(([ep, data]) => (
                  <div key={ep} className={s.endpointRow}>
                    <span className={s.endpointName}>{ENDPOINT_LABELS[ep] || ep}</span>
                    <span className={s.endpointMeta}>
                      {data.calls} chamada{data.calls !== 1 ? 's' : ''} ·{' '}
                      {data.tokens.toLocaleString('pt-BR')} tokens ·{' '}
                      ${data.cost.toFixed(4)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {agg.calls === 0 && (
              <div className={s.empty}>
                Nenhuma chamada à IA registrada nos últimos 30 dias.
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}

export default AccountTab
