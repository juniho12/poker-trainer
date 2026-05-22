import { memo, useState, useEffect, useMemo, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import s from './AdminTab.module.css'

const STATUS_COLORS = { active: 'green', pending: 'cyan', past_due: 'yellow', canceled: 'red' }
const PLAN_LABELS   = { monthly: 'Mensal', quarterly: 'Trimestral', annual: 'Anual' }

const SubscriptionsPanel = memo(function SubscriptionsPanel() {
  const [subs, setSubs] = useState([])
  const [revenue, setRevenue] = useState([])
  const [profilesMap, setProfilesMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [planFilter, setPlanFilter] = useState('all')

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    const [subsRes, revRes] = await Promise.all([
      supabase.from('subscriptions').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('admin_revenue_summary').select('*'),
    ])
    if (subsRes.error) { setError(subsRes.error.message); setLoading(false); return }
    setSubs(subsRes.data || [])
    setRevenue(revRes.data || [])

    // Carrega emails dos profiles
    const userIds = [...new Set((subsRes.data || []).map((s) => s.user_id))]
    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, email, display_name')
        .in('id', userIds)
      if (profs) {
        const map = {}
        profs.forEach((p) => { map[p.id] = p })
        setProfilesMap(map)
      }
    }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => {
    return subs.filter((sub) => {
      if (statusFilter !== 'all' && sub.status !== statusFilter) return false
      if (planFilter !== 'all' && sub.plan !== planFilter) return false
      return true
    })
  }, [subs, statusFilter, planFilter])

  // Agregados de receita
  const stats = useMemo(() => {
    const out = { active: 0, pending: 0, past_due: 0, canceled: 0, mrr: 0, totalCollected: 0 }
    revenue.forEach((r) => {
      out[r.status] = (out[r.status] || 0) + Number(r.count)
      if (r.status === 'active') {
        // Normaliza por plano pro MRR (mensal=1, trim=1/3, anual=1/12)
        const monthly = r.plan === 'monthly' ? Number(r.total_value)
          : r.plan === 'quarterly' ? Number(r.total_value) / 3
          : r.plan === 'annual'    ? Number(r.total_value) / 12
          : 0
        out.mrr += monthly
      }
      out.totalCollected += Number(r.total_value)
    })
    return out
  }, [revenue])

  return (
    <div className={s.section}>
      <div className={s.sectionHead}>
        <span className={s.sectionTitle}>💳 Assinaturas ({filtered.length}/{subs.length})</span>
        <button className={`${s.btn} ${s.btnGhost}`} onClick={load}>↻ Atualizar</button>
      </div>

      <div className={s.statsGrid}>
        <div className={s.stat}>
          <div className={s.statLabel}>MRR estimado</div>
          <div className={`${s.statValue} ${s.green}`}>R${stats.mrr.toFixed(2)}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Ativos</div>
          <div className={`${s.statValue} ${s.green}`}>{stats.active}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Pendentes</div>
          <div className={s.statValue}>{stats.pending}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Atrasados</div>
          <div className={`${s.statValue} ${s.red}`}>{stats.past_due}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Cancelados</div>
          <div className={s.statValue}>{stats.canceled}</div>
        </div>
      </div>

      <div className={s.toolbar}>
        <select className={s.select} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">Todos status</option>
          <option value="active">Ativos</option>
          <option value="pending">Pendentes</option>
          <option value="past_due">Atrasados</option>
          <option value="canceled">Cancelados</option>
        </select>
        <select className={s.select} value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}>
          <option value="all">Todos planos</option>
          <option value="monthly">Mensal</option>
          <option value="quarterly">Trimestral</option>
          <option value="annual">Anual</option>
        </select>
      </div>

      {error && <div className={s.error}>{error}</div>}

      {loading ? <div className={s.loading}>Carregando...</div> : filtered.length === 0 ? (
        <div className={s.empty}>Nenhuma assinatura com esses filtros.</div>
      ) : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>User</th>
                <th>Plano</th>
                <th>Status</th>
                <th>Valor</th>
                <th>Desconto</th>
                <th>Cupom</th>
                <th>Próx. cobr.</th>
                <th>Criada</th>
                <th>Asaas ID</th>
                <th>Pagamento</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((sub) => {
                const prof = profilesMap[sub.user_id]
                return (
                  <tr key={sub.id}>
                    <td className={s.mono}>{prof?.email || sub.user_id.slice(0, 8)}</td>
                    <td>{PLAN_LABELS[sub.plan] || sub.plan}</td>
                    <td><span className={`${s.badge} ${s[STATUS_COLORS[sub.status] || 'muted']}`}>{sub.status}</span></td>
                    <td className={s.mono}>R${Number(sub.value).toFixed(2)}</td>
                    <td className={s.mono}>{Number(sub.discount_pct) > 0 ? `${sub.discount_pct}%` : '—'}</td>
                    <td className={s.mono}>{sub.influencer_code || '—'}</td>
                    <td className={s.mono}>{sub.next_due_date ? new Date(sub.next_due_date).toLocaleDateString('pt-BR') : '—'}</td>
                    <td className={s.mono}>{new Date(sub.created_at).toLocaleDateString('pt-BR')}</td>
                    <td className={s.mono} style={{ fontSize: 10 }}>{sub.asaas_subscription_id?.slice(-8) || '—'}</td>
                    <td>
                      {sub.last_invoice_url && sub.status === 'pending' && (
                        <a href={sub.last_invoice_url} target="_blank" rel="noopener noreferrer" className={`${s.btn} ${s.btnGhost}`} style={{ textDecoration: 'none' }}>
                          🔗 Cobrança
                        </a>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
})

export default SubscriptionsPanel
