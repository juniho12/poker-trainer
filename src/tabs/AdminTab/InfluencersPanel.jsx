import { memo, useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import s from './AdminTab.module.css'

const PAYOUT_METHODS = [
  { value: '', label: '—' },
  { value: 'pix', label: 'Pix' },
  { value: 'transfer', label: 'Transferência' },
  { value: 'manual', label: 'Manual' },
]

const emptyForm = {
  code: '', name: '', email: '',
  discount_pct: 5, commission_pct: 10,
  payout_method: '', payout_destination: '',
  notes: '',
}

const InfluencersPanel = memo(function InfluencersPanel() {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('influencers')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) setError(error.message)
    else setList(data || [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const startCreate = () => { setCreating(true); setEditingId(null); setForm(emptyForm); setError(null) }
  const startEdit = (inf) => {
    setEditingId(inf.id); setCreating(false); setError(null)
    setForm({
      code: inf.code,
      name: inf.name,
      email: inf.email || '',
      discount_pct: inf.discount_pct,
      commission_pct: inf.commission_pct,
      payout_method: inf.payout_method || '',
      payout_destination: inf.payout_destination || '',
      notes: inf.notes || '',
    })
  }
  const cancelForm = () => { setEditingId(null); setCreating(false); setForm(emptyForm); setError(null) }

  const submitForm = useCallback(async () => {
    setError(null)
    if (!form.code.trim() || !form.name.trim()) {
      setError('Código e Nome são obrigatórios.'); return
    }
    setSaving(true)
    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      email: form.email.trim() || null,
      discount_pct: Number(form.discount_pct),
      commission_pct: Number(form.commission_pct),
      payout_method: form.payout_method || null,
      payout_destination: form.payout_destination || null,
      notes: form.notes || null,
    }
    let dbErr
    if (creating) {
      const { error } = await supabase.from('influencers').insert(payload)
      dbErr = error
    } else {
      const { error } = await supabase.from('influencers').update(payload).eq('id', editingId)
      dbErr = error
    }
    if (dbErr) { setError(dbErr.message); setSaving(false); return }
    await load()
    cancelForm()
    setSaving(false)
  }, [form, creating, editingId, load])

  const toggleActive = useCallback(async (inf) => {
    const { error } = await supabase.from('influencers').update({ active: !inf.active }).eq('id', inf.id)
    if (error) setError(error.message)
    else await load()
  }, [load])

  return (
    <div className={s.section}>
      <div className={s.sectionHead}>
        <span className={s.sectionTitle}>🎯 Influencers ({list.length})</span>
        <button className={`${s.btn} ${s.btnPrimary}`} onClick={startCreate}>+ Novo influencer</button>
      </div>

      {(creating || editingId) && (
        <div className={s.editorRow}>
          <div className={s.editorGrid}>
            <div className={s.field}>
              <label className={s.fieldLabel}>Código (cupom)</label>
              <input className={s.fieldInput} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="RAFAEL5" />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>Nome</label>
              <input className={s.fieldInput} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Rafael Silva" />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>Email</label>
              <input className={s.fieldInput} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="rafael@email.com" />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>Desconto pro indicado (%)</label>
              <input type="number" min="0" max="100" step="0.5" className={s.fieldInput} value={form.discount_pct} onChange={(e) => setForm({ ...form, discount_pct: e.target.value })} />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>Comissão (%)</label>
              <input type="number" min="0" max="100" step="0.5" className={s.fieldInput} value={form.commission_pct} onChange={(e) => setForm({ ...form, commission_pct: e.target.value })} />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>Forma de pagamento</label>
              <select className={s.fieldInput} value={form.payout_method} onChange={(e) => setForm({ ...form, payout_method: e.target.value })}>
                {PAYOUT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>Destino (chave Pix / conta)</label>
              <input className={s.fieldInput} value={form.payout_destination} onChange={(e) => setForm({ ...form, payout_destination: e.target.value })} placeholder="chave Pix" />
            </div>
            <div className={s.field} style={{ gridColumn: '1 / -1' }}>
              <label className={s.fieldLabel}>Notas internas</label>
              <input className={s.fieldInput} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="observações privadas" />
            </div>
          </div>
          {error && <div className={s.error}>{error}</div>}
          <div className={s.editorActions}>
            <button className={`${s.btn} ${s.btnGhost}`} onClick={cancelForm}>Cancelar</button>
            <button className={`${s.btn} ${s.btnPrimary}`} onClick={submitForm} disabled={saving}>
              {saving ? 'Salvando...' : (creating ? 'Criar' : 'Salvar')}
            </button>
          </div>
        </div>
      )}

      {error && !(creating || editingId) && <div className={s.error}>{error}</div>}

      {loading ? <div className={s.loading}>Carregando...</div> : list.length === 0 ? (
        <div className={s.empty}>Nenhum influencer cadastrado. Clica em "+ Novo influencer".</div>
      ) : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>Código</th>
                <th>Nome</th>
                <th>Email</th>
                <th>Desconto</th>
                <th>Comissão</th>
                <th>Conta vinculada</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((inf) => (
                <tr key={inf.id} className={editingId === inf.id ? s.selected : ''}>
                  <td><span className={`${s.badge} ${s.accent}`}>{inf.code}</span></td>
                  <td>{inf.name}</td>
                  <td className={s.mono}>{inf.email || '—'}</td>
                  <td className={s.mono}>{inf.discount_pct}%</td>
                  <td className={s.mono}>{inf.commission_pct}%</td>
                  <td className={s.mono}>{inf.user_id ? '✓ linkada' : '—'}</td>
                  <td>
                    <span className={`${s.badge} ${inf.active ? s.green : s.muted}`}>
                      {inf.active ? 'ATIVO' : 'INATIVO'}
                    </span>
                  </td>
                  <td>
                    <div className={s.actionsCell}>
                      <button className={`${s.btn} ${s.btnGhost}`} onClick={() => startEdit(inf)}>Editar</button>
                      <button className={`${s.btn} ${inf.active ? s.btnDanger : s.btnGreen}`} onClick={() => toggleActive(inf)}>
                        {inf.active ? 'Desativar' : 'Ativar'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
})

export default InfluencersPanel
