import { memo, useEffect, useState, useMemo, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabase'
import s from './InfluencerTab.module.css'

const InfluencerTab = memo(function InfluencerTab() {
  const { user } = useAuth()
  const [influencer, setInfluencer] = useState(null)
  const [events, setEvents] = useState([])
  const [referrals, setReferrals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!user?.id) return
    let cancel = false
    setLoading(true)
    ;(async () => {
      try {
        // 1. Acha o influencer ligado a este user
        const { data: inf, error: infErr } = await supabase
          .from('influencers')
          .select('id, code, name, discount_pct, commission_pct, active, payout_method, payout_destination')
          .eq('user_id', user.id)
          .maybeSingle()
        if (infErr) throw infErr
        if (!inf) { setInfluencer(null); setLoading(false); return }
        if (cancel) return
        setInfluencer(inf)

        // 2. Lista de commission_events (RLS já filtra por influencer)
        const { data: evs } = await supabase
          .from('commission_events')
          .select('id, user_id, payment_value, commission_value, commission_pct, paid_to_influencer, paid_at, created_at, subscription_id')
          .eq('influencer_id', inf.id)
          .order('created_at', { ascending: false })
          .limit(200)
        if (cancel) return
        setEvents(evs || [])

        // 3. Tenta listar referrals — mas só admin tem RLS pra ler outros profiles.
        // Pra um influencer comum, listamos por user_ids únicos dos commission_events
        const uniqueUserIds = [...new Set((evs || []).map((e) => e.user_id))]
        if (uniqueUserIds.length > 0) {
          // Não dá pra fazer SELECT em outros profiles via RLS de user comum.
          // Mostramos apenas user_id parcial pra preservar privacidade.
          setReferrals(uniqueUserIds.map((id) => ({
            user_id: id,
            short_id: id.slice(0, 8),
          })))
        }
      } catch (e) {
        if (!cancel) setError(e?.message || String(e))
      } finally {
        if (!cancel) setLoading(false)
      }
    })()
    return () => { cancel = true }
  }, [user?.id])

  const agg = useMemo(() => {
    const total      = events.reduce((a, e) => a + Number(e.commission_value), 0)
    const paid       = events.filter((e) => e.paid_to_influencer).reduce((a, e) => a + Number(e.commission_value), 0)
    const unpaid     = total - paid
    const gross      = events.reduce((a, e) => a + Number(e.payment_value), 0)
    const last30     = events.filter((e) => new Date(e.created_at) > new Date(Date.now() - 30 * 86400_000))
    const monthValue = last30.reduce((a, e) => a + Number(e.commission_value), 0)
    return { total, paid, unpaid, gross, monthValue, count: events.length, refCount: referrals.length }
  }, [events, referrals])

  const handleCopyLink = useCallback(() => {
    if (!influencer) return
    const url = `${window.location.origin}/?ref=${influencer.code}`
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }, [influencer])

  if (loading) return <div className={s.root}><div className={s.empty}>Carregando dashboard...</div></div>
  if (error) return <div className={s.root}><div className={s.errorBox}>Erro: {error}</div></div>

  if (!influencer) {
    return (
      <div className={s.root}>
        <div className={s.empty}>
          <div className={s.emptyIcon}>🎯</div>
          <h2 className={s.emptyTitle}>Você não está cadastrado como influencer</h2>
          <p className={s.emptyText}>
            O cadastro de influencer é feito pelo time admin. Se você quer virar parceiro
            (5% de desconto pros seus indicados + 10% de comissão recorrente), entre em contato.
          </p>
        </div>
      </div>
    )
  }

  const refUrl = `${window.location.origin}/?ref=${influencer.code}`

  return (
    <div className={s.root}>
      <header className={s.head}>
        <h1 className={s.title}>🎯 Dashboard de Influencer</h1>
        <p className={s.subtitle}>
          Você é parceiro do Poker Trainer. Divulgue seu link e ganhe {influencer.commission_pct}% de comissão recorrente em cada pagamento dos seus indicados.
        </p>
      </header>

      {/* ── Stats ─────────────────────────────────────────── */}
      <section className={s.section}>
        <div className={s.statsGrid}>
          <div className={s.stat}>
            <div className={s.statLabel}>Indicados ativos</div>
            <div className={s.statValue}>{agg.refCount}</div>
          </div>
          <div className={s.stat}>
            <div className={s.statLabel}>Comissões geradas</div>
            <div className={s.statValue}>R${agg.total.toFixed(2)}</div>
          </div>
          <div className={s.stat}>
            <div className={s.statLabel}>Recebido</div>
            <div className={`${s.statValue} ${s.green}`}>R${agg.paid.toFixed(2)}</div>
          </div>
          <div className={s.stat}>
            <div className={s.statLabel}>A receber</div>
            <div className={`${s.statValue} ${s.accent}`}>R${agg.unpaid.toFixed(2)}</div>
          </div>
          <div className={s.stat}>
            <div className={s.statLabel}>Últimos 30 dias</div>
            <div className={s.statValue}>R${agg.monthValue.toFixed(2)}</div>
          </div>
          <div className={s.stat}>
            <div className={s.statLabel}>Pagamentos contabilizados</div>
            <div className={s.statValue}>{agg.count}</div>
          </div>
        </div>
      </section>

      {/* ── Seu código + link ─────────────────────────────── */}
      <section className={s.section}>
        <div className={s.sectionHeader}>
          <span className={s.sectionTitle}>🔗 Seu link de divulgação</span>
        </div>
        <div className={s.card}>
          <div className={s.codeBlock}>
            <div className={s.codeLabel}>Cupom</div>
            <div className={s.codeValue}>{influencer.code}</div>
            <div className={s.codeMeta}>
              {influencer.discount_pct}% off pro indicado · {influencer.commission_pct}% pra você
            </div>
          </div>
          <div className={s.linkRow}>
            <input className={s.linkInput} value={refUrl} readOnly />
            <button className={s.copyBtn} onClick={handleCopyLink}>
              {copied ? '✓ Copiado' : '📋 Copiar'}
            </button>
          </div>
          <div className={s.payoutInfo}>
            <div><strong>Forma de pagamento:</strong> {influencer.payout_method || 'não configurada'}</div>
            {influencer.payout_destination && (
              <div><strong>Destino:</strong> {influencer.payout_destination}</div>
            )}
          </div>
        </div>
      </section>

      {/* ── Histórico de comissões ────────────────────────── */}
      <section className={s.section}>
        <div className={s.sectionHeader}>
          <span className={s.sectionTitle}>💰 Histórico de comissões ({events.length})</span>
        </div>
        <div className={s.card}>
          {events.length === 0 ? (
            <div className={s.empty}>
              Nenhum pagamento recebido ainda. Compartilhe seu link pra começar a gerar comissões.
            </div>
          ) : (
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Indicado</th>
                  <th>Valor pago</th>
                  <th>Comissão</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id}>
                    <td>{new Date(e.created_at).toLocaleDateString('pt-BR')}</td>
                    <td className={s.mono}>{e.user_id.slice(0, 8)}…</td>
                    <td>R${Number(e.payment_value).toFixed(2)}</td>
                    <td className={s.accent}>R${Number(e.commission_value).toFixed(2)}</td>
                    <td>
                      {e.paid_to_influencer
                        ? <span className={s.badgeGreen}>✓ Recebido</span>
                        : <span className={s.badgePending}>⏳ A receber</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

    </div>
  )
})

export default InfluencerTab
