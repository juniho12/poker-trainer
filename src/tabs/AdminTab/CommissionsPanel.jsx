import { memo, useState, useEffect, useMemo, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import s from './AdminTab.module.css'

const CommissionsPanel = memo(function CommissionsPanel() {
  const [events, setEvents] = useState([])
  const [influencers, setInfluencers] = useState({})
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('pending') // 'pending' | 'paid' | 'all'
  const [error, setError] = useState(null)
  const [marking, setMarking] = useState(null) // id ou 'bulk-<inf_id>'

  const load = useCallback(async () => {
    setLoading(true)
    const [evRes, infRes] = await Promise.all([
      supabase.from('commission_events').select('*').order('created_at', { ascending: false }).limit(1000),
      supabase.from('influencers').select('id, code, name, payout_method, payout_destination'),
    ])
    if (evRes.error) setError(evRes.error.message)
    else setEvents(evRes.data || [])
    if (infRes.data) {
      const map = {}
      infRes.data.forEach((i) => { map[i.id] = i })
      setInfluencers(map)
    }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => {
    if (filter === 'pending') return events.filter((e) => !e.paid_to_influencer)
    if (filter === 'paid')    return events.filter((e) => e.paid_to_influencer)
    return events
  }, [events, filter])

  // Agrupa por influencer
  const grouped = useMemo(() => {
    const g = {}
    filtered.forEach((e) => {
      if (!g[e.influencer_id]) g[e.influencer_id] = { events: [], total: 0 }
      g[e.influencer_id].events.push(e)
      g[e.influencer_id].total += Number(e.commission_value)
    })
    return g
  }, [filtered])

  const totals = useMemo(() => {
    const pending = events.filter((e) => !e.paid_to_influencer).reduce((a, e) => a + Number(e.commission_value), 0)
    const paid    = events.filter((e) => e.paid_to_influencer).reduce((a, e) => a + Number(e.commission_value), 0)
    return { pending, paid, total: pending + paid, count: events.length }
  }, [events])

  const markPaid = useCallback(async (ids, label) => {
    if (!ids.length) return
    if (!window.confirm(`Marcar ${ids.length} comissão(ões) como paga(s)?`)) return
    setMarking(label); setError(null)
    const { error } = await supabase
      .from('commission_events')
      .update({ paid_to_influencer: true, paid_at: new Date().toISOString() })
      .in('id', ids)
    if (error) setError(error.message)
    else await load()
    setMarking(null)
  }, [load])

  return (
    <div className={s.section}>
      <div className={s.sectionHead}>
        <span className={s.sectionTitle}>💰 Comissões</span>
        <button className={`${s.btn} ${s.btnGhost}`} onClick={load}>↻ Atualizar</button>
      </div>

      <div className={s.statsGrid}>
        <div className={s.stat}>
          <div className={s.statLabel}>Pendente</div>
          <div className={`${s.statValue} ${s.accent}`}>R${totals.pending.toFixed(2)}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Pago</div>
          <div className={`${s.statValue} ${s.green}`}>R${totals.paid.toFixed(2)}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Total acumulado</div>
          <div className={s.statValue}>R${totals.total.toFixed(2)}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Pagamentos contabilizados</div>
          <div className={s.statValue}>{totals.count}</div>
        </div>
      </div>

      <div className={s.toolbar}>
        <select className={s.select} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="pending">Pendentes</option>
          <option value="paid">Pagos</option>
          <option value="all">Todos</option>
        </select>
      </div>

      {error && <div className={s.error}>{error}</div>}

      {loading ? <div className={s.loading}>Carregando...</div> : Object.keys(grouped).length === 0 ? (
        <div className={s.empty}>Nenhuma comissão {filter === 'pending' ? 'pendente' : filter === 'paid' ? 'paga' : ''}.</div>
      ) : (
        Object.entries(grouped).map(([infId, { events: evs, total }]) => {
          const inf = influencers[infId]
          const pendingIds = evs.filter((e) => !e.paid_to_influencer).map((e) => e.id)
          return (
            <div key={infId} className={s.tableWrap} style={{ marginBottom: 12 }}>
              <div style={{ padding: '10px 12px', background: 'var(--bg2)', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong style={{ fontFamily: 'var(--mono)', color: 'var(--accent)' }}>
                    {inf?.code || infId.slice(0, 8)}
                  </strong>
                  <span style={{ color: 'var(--text2)', marginLeft: 8, fontSize: 12 }}>
                    {inf?.name} {inf?.payout_method && `· via ${inf.payout_method}`} {inf?.payout_destination && `· ${inf.payout_destination}`}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={s.mono}>{evs.length} eventos · R${total.toFixed(2)}</span>
                  {filter !== 'paid' && pendingIds.length > 0 && (
                    <button
                      className={`${s.btn} ${s.btnGreen}`}
                      onClick={() => markPaid(pendingIds, `bulk-${infId}`)}
                      disabled={marking === `bulk-${infId}`}
                    >
                      {marking === `bulk-${infId}` ? 'Marcando...' : `✓ Marcar todas (${pendingIds.length})`}
                    </button>
                  )}
                </div>
              </div>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>User (id)</th>
                    <th>Valor pago</th>
                    <th>%</th>
                    <th>Comissão</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {evs.map((e) => (
                    <tr key={e.id}>
                      <td className={s.mono}>{new Date(e.created_at).toLocaleDateString('pt-BR')}</td>
                      <td className={s.mono}>{e.user_id.slice(0, 8)}…</td>
                      <td>R${Number(e.payment_value).toFixed(2)}</td>
                      <td className={s.mono}>{e.commission_pct}%</td>
                      <td><strong>R${Number(e.commission_value).toFixed(2)}</strong></td>
                      <td>
                        {e.paid_to_influencer
                          ? <span className={`${s.badge} ${s.green}`}>PAGO{e.paid_at ? ` ${new Date(e.paid_at).toLocaleDateString('pt-BR')}` : ''}</span>
                          : <span className={`${s.badge} ${s.yellow}`}>PENDENTE</span>}
                      </td>
                      <td>
                        {!e.paid_to_influencer && (
                          <button className={`${s.btn} ${s.btnGreen}`} onClick={() => markPaid([e.id], `single-${e.id}`)} disabled={marking === `single-${e.id}`}>
                            ✓ Pago
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        })
      )}
    </div>
  )
})

export default CommissionsPanel
