import { memo, useState, useEffect, useMemo, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import s from './AdminTab.module.css'

const STATUS_COLORS = {
  active: 'green', trialing: 'cyan', past_due: 'yellow',
  canceled: 'red', comped: 'accent',
}

const UsersPanel = memo(function UsersPanel() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, display_name, subscription_status, current_plan, trial_ends_at, is_admin, is_influencer, created_at, onboarded_at, avg_buyin, skill_level, referral_code_used')
      .order('created_at', { ascending: false })
      .limit(500)
    if (error) setError(error.message)
    else setUsers(data || [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.subscription_status !== statusFilter) return false
      if (!q) return true
      return (u.email || '').toLowerCase().includes(q) || (u.display_name || '').toLowerCase().includes(q)
    })
  }, [users, search, statusFilter])

  const startEdit = (u) => {
    setEditingId(u.id)
    setDraft({
      subscription_status: u.subscription_status,
      current_plan: u.current_plan || '',
      trial_ends_at: u.trial_ends_at ? new Date(u.trial_ends_at).toISOString().slice(0, 10) : '',
      is_admin: u.is_admin,
      is_influencer: u.is_influencer,
    })
    setError(null)
  }

  const cancelEdit = () => { setEditingId(null); setDraft({}); setError(null) }

  const saveEdit = useCallback(async () => {
    setSaving(true); setError(null)
    const patch = {
      subscription_status: draft.subscription_status,
      current_plan: draft.current_plan || null,
      is_admin: draft.is_admin,
      is_influencer: draft.is_influencer,
    }
    if (draft.trial_ends_at) {
      patch.trial_ends_at = new Date(draft.trial_ends_at + 'T23:59:59').toISOString()
    }
    const { error } = await supabase.from('profiles').update(patch).eq('id', editingId)
    if (error) { setError(error.message); setSaving(false); return }
    await load()
    setEditingId(null); setDraft({}); setSaving(false)
  }, [draft, editingId, load])

  const extendTrial = useCallback(async (uid, days = 7) => {
    const user = users.find((u) => u.id === uid)
    if (!user) return
    const current = user.trial_ends_at ? new Date(user.trial_ends_at) : new Date()
    const future = current > new Date() ? current : new Date()
    future.setDate(future.getDate() + days)
    const { error } = await supabase.from('profiles').update({
      trial_ends_at: future.toISOString(),
      subscription_status: 'trialing',
    }).eq('id', uid)
    if (error) setError(error.message)
    else await load()
  }, [users, load])

  const giveComp = useCallback(async (uid) => {
    if (!window.confirm('Dar acesso vitalício gratuito (comp) pra este user?')) return
    const { error } = await supabase.from('profiles').update({
      subscription_status: 'comped',
      current_plan: 'annual',
    }).eq('id', uid)
    if (error) setError(error.message)
    else await load()
  }, [load])

  return (
    <div className={s.section}>
      <div className={s.sectionHead}>
        <span className={s.sectionTitle}>👥 Usuários ({filtered.length}/{users.length})</span>
        <button className={`${s.btn} ${s.btnGhost}`} onClick={load}>↻ Atualizar</button>
      </div>

      <div className={s.toolbar}>
        <input
          className={s.searchInput}
          placeholder="Buscar por email ou nome..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className={s.select} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">Todos status</option>
          <option value="trialing">Trial</option>
          <option value="active">Ativos</option>
          <option value="past_due">Atrasados</option>
          <option value="canceled">Cancelados</option>
          <option value="comped">Comped</option>
        </select>
      </div>

      {error && <div className={s.error}>{error}</div>}

      {loading ? <div className={s.loading}>Carregando users...</div> : filtered.length === 0 ? (
        <div className={s.empty}>Nenhum user com esses filtros.</div>
      ) : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>Email</th>
                <th>Nome</th>
                <th>Status</th>
                <th>Plano</th>
                <th>Trial até</th>
                <th>Flags</th>
                <th>Criado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <Row key={u.id}
                  u={u}
                  isEditing={editingId === u.id}
                  draft={draft}
                  setDraft={setDraft}
                  saving={saving}
                  onEdit={() => startEdit(u)}
                  onCancel={cancelEdit}
                  onSave={saveEdit}
                  onExtendTrial={() => extendTrial(u.id)}
                  onComp={() => giveComp(u.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
})

function Row({ u, isEditing, draft, setDraft, saving, onEdit, onCancel, onSave, onExtendTrial, onComp }) {
  return (
    <>
      <tr className={isEditing ? s.selected : ''}>
        <td className={s.mono}>{u.email}</td>
        <td>{u.display_name || '—'}</td>
        <td><span className={`${s.badge} ${s[STATUS_COLORS[u.subscription_status] || 'muted']}`}>{u.subscription_status}</span></td>
        <td className={s.mono}>{u.current_plan || '—'}</td>
        <td className={s.mono}>{u.trial_ends_at ? new Date(u.trial_ends_at).toLocaleDateString('pt-BR') : '—'}</td>
        <td>
          {u.is_admin && <span className={`${s.badge} ${s.accent}`}>ADMIN</span>}
          {u.is_influencer && <span className={`${s.badge} ${s.green}`} style={{ marginLeft: 4 }}>INF</span>}
        </td>
        <td className={s.mono}>{new Date(u.created_at).toLocaleDateString('pt-BR')}</td>
        <td>
          <div className={s.actionsCell}>
            {!isEditing && <>
              <button className={`${s.btn} ${s.btnGhost}`} onClick={onEdit}>Editar</button>
              <button className={`${s.btn} ${s.btnGhost}`} onClick={onExtendTrial} title="Estender trial por +7d">+7d trial</button>
              <button className={`${s.btn} ${s.btnGreen}`} onClick={onComp} title="Dar acesso vitalício">Comp</button>
            </>}
          </div>
        </td>
      </tr>
      {isEditing && (
        <tr>
          <td colSpan={8}>
            <div className={s.editorRow}>
              <div className={s.editorGrid}>
                <div className={s.field}>
                  <label className={s.fieldLabel}>Status</label>
                  <select className={s.fieldInput} value={draft.subscription_status} onChange={(e) => setDraft({ ...draft, subscription_status: e.target.value })}>
                    <option value="trialing">trialing</option>
                    <option value="active">active</option>
                    <option value="past_due">past_due</option>
                    <option value="canceled">canceled</option>
                    <option value="comped">comped</option>
                  </select>
                </div>
                <div className={s.field}>
                  <label className={s.fieldLabel}>Plano</label>
                  <select className={s.fieldInput} value={draft.current_plan} onChange={(e) => setDraft({ ...draft, current_plan: e.target.value })}>
                    <option value="">— nenhum —</option>
                    <option value="monthly">monthly</option>
                    <option value="quarterly">quarterly</option>
                    <option value="annual">annual</option>
                  </select>
                </div>
                <div className={s.field}>
                  <label className={s.fieldLabel}>Trial termina</label>
                  <input type="date" className={s.fieldInput} value={draft.trial_ends_at} onChange={(e) => setDraft({ ...draft, trial_ends_at: e.target.value })} />
                </div>
                <label className={s.fieldCheckbox}>
                  <input type="checkbox" checked={draft.is_admin} onChange={(e) => setDraft({ ...draft, is_admin: e.target.checked })} />
                  <span>is_admin</span>
                </label>
                <label className={s.fieldCheckbox}>
                  <input type="checkbox" checked={draft.is_influencer} onChange={(e) => setDraft({ ...draft, is_influencer: e.target.checked })} />
                  <span>is_influencer</span>
                </label>
              </div>
              <div className={s.editorActions}>
                <button className={`${s.btn} ${s.btnGhost}`} onClick={onCancel}>Cancelar</button>
                <button className={`${s.btn} ${s.btnPrimary}`} onClick={onSave} disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

export default UsersPanel
