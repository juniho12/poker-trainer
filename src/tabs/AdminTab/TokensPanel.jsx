import { memo, useState, useEffect, useMemo, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import s from './AdminTab.module.css'

const TokensPanel = memo(function TokensPanel() {
  const [rows, setRows] = useState([])
  const [byEndpoint, setByEndpoint] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [sortBy, setSortBy] = useState('tokens_30d') // 'tokens_30d' | 'cost_usd_30d' | 'calls_30d'

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    const [sumRes, epRes] = await Promise.all([
      supabase.from('admin_user_token_summary').select('*').order('tokens_30d', { ascending: false }).limit(100),
      supabase.from('claude_usage')
        .select('endpoint, input_tokens, output_tokens, total_cost_usd')
        .gte('created_at', new Date(Date.now() - 30 * 86400_000).toISOString()),
    ])
    if (sumRes.error) setError(sumRes.error.message)
    else setRows(sumRes.data || [])
    if (epRes.data) {
      const agg = {}
      epRes.data.forEach((r) => {
        const e = r.endpoint || 'unknown'
        if (!agg[e]) agg[e] = { tokens: 0, calls: 0, cost: 0 }
        agg[e].tokens += (r.input_tokens || 0) + (r.output_tokens || 0)
        agg[e].calls  += 1
        agg[e].cost   += Number(r.total_cost_usd || 0)
      })
      setByEndpoint(Object.entries(agg).sort((a, b) => b[1].tokens - a[1].tokens))
    }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const totals = useMemo(() => {
    return rows.reduce((acc, r) => ({
      tokens: acc.tokens + Number(r.tokens_30d || 0),
      cost:   acc.cost   + Number(r.cost_usd_30d || 0),
      calls:  acc.calls  + Number(r.calls_30d || 0),
      users:  acc.users + (Number(r.tokens_30d) > 0 ? 1 : 0),
    }), { tokens: 0, cost: 0, calls: 0, users: 0 })
  }, [rows])

  const sorted = useMemo(() => {
    return [...rows].sort((a, b) => Number(b[sortBy]) - Number(a[sortBy]))
  }, [rows, sortBy])

  return (
    <div className={s.section}>
      <div className={s.sectionHead}>
        <span className={s.sectionTitle}>🤖 Tokens da Claude API · últimos 30 dias</span>
        <button className={`${s.btn} ${s.btnGhost}`} onClick={load}>↻ Atualizar</button>
      </div>

      <div className={s.statsGrid}>
        <div className={s.stat}>
          <div className={s.statLabel}>Tokens consumidos</div>
          <div className={s.statValue}>{totals.tokens.toLocaleString('pt-BR')}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Custo (USD)</div>
          <div className={`${s.statValue} ${s.red}`}>${totals.cost.toFixed(2)}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Chamadas</div>
          <div className={s.statValue}>{totals.calls.toLocaleString('pt-BR')}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Users ativos (IA)</div>
          <div className={s.statValue}>{totals.users}</div>
        </div>
      </div>

      {error && <div className={s.error}>{error}</div>}

      {/* Distribuição por endpoint */}
      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>Feature (endpoint)</th>
              <th>Chamadas</th>
              <th>Tokens</th>
              <th>Custo</th>
              <th>% do total</th>
            </tr>
          </thead>
          <tbody>
            {byEndpoint.map(([ep, data]) => (
              <tr key={ep}>
                <td className={s.mono}>{ep}</td>
                <td className={s.mono}>{data.calls}</td>
                <td className={s.mono}>{data.tokens.toLocaleString('pt-BR')}</td>
                <td className={s.mono}>${data.cost.toFixed(4)}</td>
                <td className={s.mono}>{totals.tokens > 0 ? Math.round(data.tokens / totals.tokens * 100) : 0}%</td>
              </tr>
            ))}
            {byEndpoint.length === 0 && (
              <tr><td colSpan={5} className={s.empty}>Sem chamadas nos últimos 30 dias.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className={s.toolbar}>
        <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--text3)' }}>Ordenar:</span>
        <select className={s.select} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="tokens_30d">Tokens</option>
          <option value="cost_usd_30d">Custo</option>
          <option value="calls_30d">Chamadas</option>
        </select>
      </div>

      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>User</th>
              <th>Status</th>
              <th>Plano</th>
              <th>Tokens 30d</th>
              <th>Chamadas</th>
              <th>Custo</th>
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={6} className={s.loading}>Carregando...</td></tr> :
              sorted.filter((r) => Number(r.tokens_30d) > 0).slice(0, 50).map((r) => (
                <tr key={r.user_id}>
                  <td className={s.mono}>
                    {r.email}
                    {r.is_admin && <span className={`${s.badge} ${s.accent}`} style={{ marginLeft: 6 }}>ADMIN</span>}
                  </td>
                  <td><span className={`${s.badge} ${s.muted}`}>{r.subscription_status}</span></td>
                  <td className={s.mono}>{r.current_plan || '—'}</td>
                  <td className={s.mono}>{Number(r.tokens_30d).toLocaleString('pt-BR')}</td>
                  <td className={s.mono}>{r.calls_30d}</td>
                  <td className={s.mono}>${Number(r.cost_usd_30d).toFixed(4)}</td>
                </tr>
              ))
            }
            {!loading && sorted.filter((r) => Number(r.tokens_30d) > 0).length === 0 && (
              <tr><td colSpan={6} className={s.empty}>Nenhum user com uso de IA nos últimos 30d.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
})

export default TokensPanel
