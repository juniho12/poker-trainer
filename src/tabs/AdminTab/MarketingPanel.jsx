import { memo, useState, useEffect, useCallback, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import s from './AdminTab.module.css'
import m from './MarketingPanel.module.css'

// ── Sub-secções dentro do painel ──────────────────────────────────────────
const SUBSECTIONS = [
  { id: 'overview',  label: '📊 Visão geral' },
  { id: 'queue',     label: '🗂 Fila de aprovação' },
  { id: 'history',   label: '📜 Histórico' },
  { id: 'accounts',  label: '📱 Contas IG' },
  { id: 'features',  label: '✨ Funcionalidades' },
  { id: 'config',    label: '⚙ Config do agente' },
]

// ── Helpers ───────────────────────────────────────────────────────────────
const STATUS_LABEL = {
  draft:            { label: 'Rascunho', cls: 'muted' },
  pending_approval: { label: 'Aguardando',  cls: 'yellow' },
  approved:         { label: 'Aprovado', cls: 'cyan' },
  rejected:         { label: 'Rejeitado', cls: 'red' },
  scheduled:        { label: 'Agendado', cls: 'accent' },
  publishing:       { label: 'Publicando', cls: 'yellow' },
  published:        { label: 'Publicado', cls: 'green' },
  failed:           { label: 'Falhou', cls: 'red' },
}

function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

// ════════════════════════════════════════════════════════════════════════════
// MAIN PANEL
// ════════════════════════════════════════════════════════════════════════════
const MarketingPanel = memo(function MarketingPanel() {
  const [section, setSection] = useState('overview')

  return (
    <div className={s.section}>
      <div className={s.sectionHead}>
        <span className={s.sectionTitle}>📣 Agente de Marketing — IA → Instagram</span>
      </div>

      <nav className={m.subNav}>
        {SUBSECTIONS.map((sub) => (
          <button
            key={sub.id}
            className={`${m.subTab} ${section === sub.id ? m.subTabActive : ''}`}
            onClick={() => setSection(sub.id)}
          >
            {sub.label}
          </button>
        ))}
      </nav>

      {section === 'overview' && <OverviewSection onJumpToQueue={() => setSection('queue')} />}
      {section === 'queue'    && <QueueSection />}
      {section === 'history'  && <HistorySection />}
      {section === 'accounts' && <AccountsSection />}
      {section === 'features' && <FeaturesSection />}
      {section === 'config'   && <ConfigSection />}
    </div>
  )
})

// ════════════════════════════════════════════════════════════════════════════
// OVERVIEW — stats + ações rápidas (gerar, rodar scheduler)
// ════════════════════════════════════════════════════════════════════════════
function OverviewSection({ onJumpToQueue }) {
  const [stats, setStats] = useState({ pending: 0, scheduled: 0, published_30d: 0, drafts: 0 })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null) // 'generate' | 'scheduler' | null
  const [msg, setMsg] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    const since30 = new Date(Date.now() - 30 * 86400_000).toISOString()
    const [{ count: pending }, { count: scheduled }, { count: published30 }, { count: drafts }] = await Promise.all([
      supabase.from('marketing_posts').select('id', { count: 'exact', head: true }).eq('status', 'pending_approval'),
      supabase.from('marketing_posts').select('id', { count: 'exact', head: true }).in('status', ['scheduled', 'approved']),
      supabase.from('marketing_posts').select('id', { count: 'exact', head: true }).eq('status', 'published').gte('published_at', since30),
      supabase.from('marketing_posts').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
    ])
    setStats({
      pending: pending || 0,
      scheduled: scheduled || 0,
      published_30d: published30 || 0,
      drafts: drafts || 0,
    })
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const invokeFunction = useCallback(async (name, body) => {
    setBusy(name); setMsg(null)
    const { data, error } = await supabase.functions.invoke(name, { body: body || {} })
    setBusy(null)
    if (error) {
      setMsg({ type: 'error', text: `${name}: ${error.message}` })
      return null
    }
    setMsg({ type: 'info', text: `${name}: ${JSON.stringify(data?.stats || data?.ok || data)}` })
    await load()
    return data
  }, [load])

  return (
    <div className={m.subsection}>
      <div className={s.statsGrid}>
        <div className={s.stat}>
          <div className={s.statLabel}>Aguardando aprovação</div>
          <div className={`${s.statValue} ${stats.pending > 0 ? s.statValue + ' ' : ''}`}>{stats.pending}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Agendados / aprovados</div>
          <div className={s.statValue}>{stats.scheduled}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Publicados (30d)</div>
          <div className={`${s.statValue} ${s.green}`}>{stats.published_30d}</div>
        </div>
        <div className={s.stat}>
          <div className={s.statLabel}>Rascunhos</div>
          <div className={s.statValue}>{stats.drafts}</div>
        </div>
      </div>

      <div className={m.actionsRow}>
        <button
          className={`${s.btn} ${s.btnPrimary}`}
          disabled={busy === 'generate'}
          onClick={() => invokeFunction('marketing-generate', { post_type: 'feed' })}
        >
          {busy === 'generate' ? 'Gerando...' : '✨ Gerar post agora (feed)'}
        </button>
        <button
          className={`${s.btn} ${s.btnGhost}`}
          disabled={busy === 'generate'}
          onClick={() => invokeFunction('marketing-generate', { post_type: 'story' })}
        >
          {busy === 'generate' ? 'Gerando...' : '🎞 Gerar story'}
        </button>
        <button
          className={`${s.btn} ${s.btnGhost}`}
          disabled={busy === 'scheduler'}
          onClick={() => invokeFunction('marketing-scheduler')}
        >
          {busy === 'scheduler' ? 'Rodando...' : '⏰ Rodar scheduler agora'}
        </button>
        <button className={`${s.btn} ${s.btnGhost}`} onClick={load}>↻ Atualizar</button>
      </div>

      {msg && (
        <div className={msg.type === 'error' ? s.error : s.info}>{msg.text}</div>
      )}

      {stats.pending > 0 && (
        <div className={m.callout}>
          <span>⚠ Você tem <strong>{stats.pending}</strong> post(s) aguardando sua aprovação.</span>
          <button className={`${s.btn} ${s.btnPrimary}`} onClick={onJumpToQueue}>Ir pra fila →</button>
        </div>
      )}

      {loading && <div className={s.loading}>Carregando estatísticas...</div>}
    </div>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// QUEUE — fila de aprovação (pending_approval)
// ════════════════════════════════════════════════════════════════════════════
function QueueSection() {
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('pending_approval')

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    let q = supabase
      .from('marketing_posts')
      .select(`
        *,
        feature:marketing_features!feature_id(slug, title),
        ig_account:marketing_ig_accounts!ig_account_id(username, display_name)
      `)
      .order('created_at', { ascending: false })
      .limit(50)
    if (filter !== 'all') q = q.eq('status', filter)
    const { data, error } = await q
    if (error) setError(error.message)
    else setPosts(data || [])
    setLoading(false)
  }, [filter])

  useEffect(() => { load() }, [load])

  const updateStatus = useCallback(async (post, newStatus, notes) => {
    setSavingId(post.id)
    const patch = {
      status: newStatus,
      reviewed_at: new Date().toISOString(),
      review_notes: notes ?? post.review_notes,
    }
    const { error } = await supabase
      .from('marketing_posts')
      .update(patch)
      .eq('id', post.id)
    setSavingId(null)
    if (error) { setError(error.message); return }
    await load()
  }, [load])

  const editCaption = useCallback(async (post, newCaption) => {
    setSavingId(post.id)
    const { error } = await supabase
      .from('marketing_posts')
      .update({ caption: newCaption })
      .eq('id', post.id)
    setSavingId(null)
    if (error) setError(error.message)
    else await load()
  }, [load])

  const deletePost = useCallback(async (post) => {
    if (!confirm('Apagar este post definitivamente?')) return
    setSavingId(post.id)
    const { error } = await supabase.from('marketing_posts').delete().eq('id', post.id)
    setSavingId(null)
    if (error) setError(error.message)
    else await load()
  }, [load])

  return (
    <div className={m.subsection}>
      <div className={m.filterRow}>
        <span className={m.filterLabel}>Filtro:</span>
        <select className={s.select} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="pending_approval">Aguardando aprovação</option>
          <option value="draft">Rascunhos</option>
          <option value="approved">Aprovados (aguardando agendar)</option>
          <option value="scheduled">Agendados</option>
          <option value="rejected">Rejeitados</option>
          <option value="failed">Falhou ao publicar</option>
          <option value="all">Todos</option>
        </select>
        <button className={`${s.btn} ${s.btnGhost}`} onClick={load}>↻ Atualizar</button>
      </div>

      {error && <div className={s.error}>{error}</div>}

      {loading ? <div className={s.loading}>Carregando posts...</div> :
        posts.length === 0 ? (
          <div className={s.empty}>Nenhum post nesse filtro.</div>
        ) : (
          <div className={m.cardGrid}>
            {posts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                saving={savingId === p.id}
                onApprove={() => updateStatus(p, 'approved')}
                onReject={() => {
                  const notes = prompt('Motivo da rejeição (opcional):')
                  updateStatus(p, 'rejected', notes || null)
                }}
                onSendBackToDraft={() => updateStatus(p, 'draft')}
                onEditCaption={(text) => editCaption(p, text)}
                onDelete={() => deletePost(p)}
              />
            ))}
          </div>
        )
      }
    </div>
  )
}

function PostCard({ post, saving, onApprove, onReject, onSendBackToDraft, onEditCaption, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(post.caption || '')
  const statusInfo = STATUS_LABEL[post.status] || { label: post.status, cls: 'muted' }

  useEffect(() => { setDraft(post.caption || '') }, [post.caption])

  return (
    <div className={m.postCard}>
      <div className={m.postImageWrap}>
        {post.image_url ? (
          <img src={post.image_url} alt="post" className={m.postImage} />
        ) : (
          <div className={m.postImagePlaceholder}>sem imagem</div>
        )}
        <span className={`${s.badge} ${s[statusInfo.cls]} ${m.postBadge}`}>{statusInfo.label}</span>
        <span className={`${s.badge} ${s.muted} ${m.postBadgeType}`}>{post.post_type}</span>
      </div>

      <div className={m.postBody}>
        <div className={m.postMeta}>
          <span className={s.mono}>{post.feature?.title || '—'}</span>
          <span className={s.mono}>·</span>
          <span className={s.mono}>{post.ig_account?.username ? `@${post.ig_account.username}` : 'sem conta IG'}</span>
        </div>

        {editing ? (
          <textarea
            className={m.captionEdit}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={8}
          />
        ) : (
          <p className={m.caption}>{post.caption}</p>
        )}

        <div className={m.postFooter}>
          <span className={m.postFooterDate}>
            {post.scheduled_for
              ? <>📅 {formatDateTime(post.scheduled_for)}</>
              : post.published_at
                ? <>✓ {formatDateTime(post.published_at)}</>
                : <>criado {formatDateTime(post.created_at)}</>}
          </span>
          {post.generation_cost_usd && (
            <span className={m.postCost}>${Number(post.generation_cost_usd).toFixed(4)}</span>
          )}
        </div>

        {post.review_notes && (
          <div className={m.reviewNotes}>📝 {post.review_notes}</div>
        )}
        {post.publish_error && (
          <div className={s.error}>{post.publish_error}</div>
        )}

        <div className={m.postActions}>
          {editing ? (
            <>
              <button className={`${s.btn} ${s.btnGhost}`} onClick={() => { setEditing(false); setDraft(post.caption) }}>Cancelar</button>
              <button className={`${s.btn} ${s.btnPrimary}`} onClick={() => { onEditCaption(draft); setEditing(false) }} disabled={saving}>Salvar texto</button>
            </>
          ) : (
            <>
              <button className={`${s.btn} ${s.btnGhost}`} onClick={() => setEditing(true)} disabled={saving}>✎ Editar</button>
              {post.image_url && (
                <a className={`${s.btn} ${s.btnGhost}`} href={post.image_url} target="_blank" rel="noreferrer" download>⬇ Imagem</a>
              )}
              {(post.status === 'pending_approval' || post.status === 'draft') && (
                <>
                  <button className={`${s.btn} ${s.btnDanger}`} onClick={onReject} disabled={saving}>✕ Rejeitar</button>
                  <button className={`${s.btn} ${s.btnGreen}`} onClick={onApprove} disabled={saving}>✓ Aprovar</button>
                </>
              )}
              {post.status === 'approved' && (
                <button className={`${s.btn} ${s.btnGhost}`} onClick={onSendBackToDraft} disabled={saving}>↩ Voltar pra revisão</button>
              )}
              {(post.status === 'rejected' || post.status === 'failed' || post.status === 'draft') && (
                <button className={`${s.btn} ${s.btnDanger}`} onClick={onDelete} disabled={saving}>🗑 Apagar</button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// HISTORY — published / scheduled / failed
// ════════════════════════════════════════════════════════════════════════════
function HistorySection() {
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('marketing_posts')
      .select(`
        *,
        feature:marketing_features!feature_id(title),
        ig_account:marketing_ig_accounts!ig_account_id(username)
      `)
      .in('status', ['scheduled', 'published', 'failed'])
      .order('scheduled_for', { ascending: false, nullsFirst: false })
      .limit(100)
    setPosts(data || [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  return (
    <div className={m.subsection}>
      <div className={s.sectionHead}>
        <span className={s.sectionTitle}>Histórico de posts</span>
        <button className={`${s.btn} ${s.btnGhost}`} onClick={load}>↻ Atualizar</button>
      </div>

      {loading ? <div className={s.loading}>Carregando...</div> :
        posts.length === 0 ? <div className={s.empty}>Nenhum post agendado/publicado ainda.</div> : (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Tipo</th>
                  <th>Feature</th>
                  <th>Conta</th>
                  <th>Agendado / Publicado</th>
                  <th>Texto</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((p) => {
                  const status = STATUS_LABEL[p.status] || { label: p.status, cls: 'muted' }
                  return (
                    <tr key={p.id}>
                      <td><span className={`${s.badge} ${s[status.cls]}`}>{status.label}</span></td>
                      <td className={s.mono}>{p.post_type}</td>
                      <td className={s.mono}>{p.feature?.title || '—'}</td>
                      <td className={s.mono}>{p.ig_account?.username ? `@${p.ig_account.username}` : '—'}</td>
                      <td className={s.mono}>{formatDateTime(p.published_at || p.scheduled_for)}</td>
                      <td className={m.tdTruncate}>{p.caption?.slice(0, 80)}{p.caption?.length > 80 ? '...' : ''}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )
      }
    </div>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// ACCOUNTS — CRUD de contas IG
// ════════════════════════════════════════════════════════════════════════════
const emptyAccount = {
  username: '', display_name: '',
  ig_user_id: '', fb_page_id: '',
  access_token: '', app_id: '', app_secret: '',
  publish_mode: 'manual',
  brand_voice: '',
  hashtags_default: '',
  active: true,
  notes: '',
}

function AccountsSection() {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(emptyAccount)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('marketing_ig_accounts')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) setError(error.message)
    else setList(data || [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const startCreate = () => { setCreating(true); setEditingId(null); setForm(emptyAccount); setError(null) }
  const startEdit = (a) => {
    setEditingId(a.id); setCreating(false); setError(null)
    setForm({
      username: a.username || '',
      display_name: a.display_name || '',
      ig_user_id: a.ig_user_id || '',
      fb_page_id: a.fb_page_id || '',
      access_token: a.access_token || '',
      app_id: a.app_id || '',
      app_secret: a.app_secret || '',
      publish_mode: a.publish_mode || 'manual',
      brand_voice: a.brand_voice || '',
      hashtags_default: (a.hashtags_default || []).join(' '),
      active: a.active,
      notes: a.notes || '',
    })
  }
  const cancel = () => { setCreating(false); setEditingId(null); setForm(emptyAccount); setError(null) }

  const submit = useCallback(async () => {
    setError(null)
    if (!form.username.trim()) { setError('Username é obrigatório.'); return }
    setSaving(true)
    const payload = {
      username: form.username.trim().replace(/^@/, ''),
      display_name: form.display_name.trim() || null,
      ig_user_id: form.ig_user_id.trim() || null,
      fb_page_id: form.fb_page_id.trim() || null,
      access_token: form.access_token.trim() || null,
      app_id: form.app_id.trim() || null,
      app_secret: form.app_secret.trim() || null,
      publish_mode: form.publish_mode,
      brand_voice: form.brand_voice.trim() || null,
      hashtags_default: form.hashtags_default
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((h) => (h.startsWith('#') ? h : `#${h}`)),
      active: form.active,
      notes: form.notes.trim() || null,
    }
    const { error: dbErr } = creating
      ? await supabase.from('marketing_ig_accounts').insert(payload)
      : await supabase.from('marketing_ig_accounts').update(payload).eq('id', editingId)
    setSaving(false)
    if (dbErr) { setError(dbErr.message); return }
    await load()
    cancel()
  }, [form, creating, editingId, load])

  const toggleActive = useCallback(async (a) => {
    await supabase.from('marketing_ig_accounts').update({ active: !a.active }).eq('id', a.id)
    await load()
  }, [load])

  return (
    <div className={m.subsection}>
      <div className={s.sectionHead}>
        <span className={s.sectionTitle}>Contas Instagram ({list.length})</span>
        <button className={`${s.btn} ${s.btnPrimary}`} onClick={startCreate}>+ Nova conta</button>
      </div>

      <div className={m.note}>
        💡 Para publicação automática: a conta precisa ser <strong>Business</strong> ou <strong>Creator</strong>,
        vinculada a uma Página do Facebook, e você precisa criar um App no Meta Developers pra gerar
        <code> access_token</code> de longa duração (60 dias). Enquanto não configurar, o agente roda em modo manual:
        gera o post, você aprova, baixa a imagem e publica direto no Instagram.
      </div>

      {(creating || editingId) && (
        <div className={s.editorRow}>
          <div className={s.editorGrid}>
            <div className={s.field}>
              <label className={s.fieldLabel}>Username (sem @)</label>
              <input className={s.fieldInput} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="pokertrainer.br" />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>Nome de exibição</label>
              <input className={s.fieldInput} value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} placeholder="Poker Trainer BR" />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>Modo de publicação</label>
              <select className={s.fieldInput} value={form.publish_mode} onChange={(e) => setForm({ ...form, publish_mode: e.target.value })}>
                <option value="manual">Manual (admin posta)</option>
                <option value="auto">Automático (via Graph API)</option>
              </select>
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>Status</label>
              <label className={s.fieldCheckbox}>
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                Conta ativa
              </label>
            </div>
            <div className={s.field} style={{ gridColumn: '1 / -1' }}>
              <label className={s.fieldLabel}>Tom de voz da marca (instrução pra IA)</label>
              <input className={s.fieldInput} value={form.brand_voice} onChange={(e) => setForm({ ...form, brand_voice: e.target.value })} placeholder="casual, direto, com humor leve de poker, sem clichê motivacional" />
            </div>
            <div className={s.field} style={{ gridColumn: '1 / -1' }}>
              <label className={s.fieldLabel}>Hashtags padrão (separadas por espaço)</label>
              <input className={s.fieldInput} value={form.hashtags_default} onChange={(e) => setForm({ ...form, hashtags_default: e.target.value })} placeholder="poker mtt pokertraining" />
            </div>
            <div className={s.field} style={{ gridColumn: '1 / -1', borderTop: '1px dashed var(--border)', paddingTop: 10, marginTop: 4 }}>
              <span className={s.fieldLabel} style={{ marginBottom: 6, display: 'block' }}>Graph API (preenche quando for ativar modo automático)</span>
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>Instagram User ID</label>
              <input className={s.fieldInput} value={form.ig_user_id} onChange={(e) => setForm({ ...form, ig_user_id: e.target.value })} placeholder="17841400000000000" />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>Facebook Page ID</label>
              <input className={s.fieldInput} value={form.fb_page_id} onChange={(e) => setForm({ ...form, fb_page_id: e.target.value })} placeholder="100000000000000" />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>App ID</label>
              <input className={s.fieldInput} value={form.app_id} onChange={(e) => setForm({ ...form, app_id: e.target.value })} />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>App Secret</label>
              <input type="password" className={s.fieldInput} value={form.app_secret} onChange={(e) => setForm({ ...form, app_secret: e.target.value })} />
            </div>
            <div className={s.field} style={{ gridColumn: '1 / -1' }}>
              <label className={s.fieldLabel}>Access Token (long-lived, 60d)</label>
              <input type="password" className={s.fieldInput} value={form.access_token} onChange={(e) => setForm({ ...form, access_token: e.target.value })} placeholder="EAAB..." />
            </div>
            <div className={s.field} style={{ gridColumn: '1 / -1' }}>
              <label className={s.fieldLabel}>Notas internas</label>
              <input className={s.fieldInput} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>
          {error && <div className={s.error}>{error}</div>}
          <div className={s.editorActions}>
            <button className={`${s.btn} ${s.btnGhost}`} onClick={cancel}>Cancelar</button>
            <button className={`${s.btn} ${s.btnPrimary}`} onClick={submit} disabled={saving}>
              {saving ? 'Salvando...' : (creating ? 'Criar' : 'Salvar')}
            </button>
          </div>
        </div>
      )}

      {error && !(creating || editingId) && <div className={s.error}>{error}</div>}

      {loading ? <div className={s.loading}>Carregando...</div> :
        list.length === 0 ? <div className={s.empty}>Nenhuma conta cadastrada.</div> : (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Nome</th>
                  <th>Modo</th>
                  <th>Token</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id} className={editingId === a.id ? s.selected : ''}>
                    <td><span className={`${s.badge} ${s.accent}`}>@{a.username}</span></td>
                    <td>{a.display_name || '—'}</td>
                    <td className={s.mono}>{a.publish_mode}</td>
                    <td className={s.mono}>{a.access_token ? '✓' : '—'}</td>
                    <td>
                      <span className={`${s.badge} ${a.active ? s.green : s.muted}`}>
                        {a.active ? 'ATIVO' : 'INATIVO'}
                      </span>
                    </td>
                    <td>
                      <div className={s.actionsCell}>
                        <button className={`${s.btn} ${s.btnGhost}`} onClick={() => startEdit(a)}>Editar</button>
                        <button className={`${s.btn} ${a.active ? s.btnDanger : s.btnGreen}`} onClick={() => toggleActive(a)}>
                          {a.active ? 'Desativar' : 'Ativar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      }
    </div>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// FEATURES — toggle quais features o agente usa
// ════════════════════════════════════════════════════════════════════════════
function FeaturesSection() {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('marketing_features')
      .select('*')
      .order('title', { ascending: true })
    setList(data || [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const toggle = useCallback(async (f) => {
    await supabase.from('marketing_features').update({ enabled: !f.enabled }).eq('id', f.id)
    await load()
  }, [load])

  return (
    <div className={m.subsection}>
      <div className={s.sectionHead}>
        <span className={s.sectionTitle}>Funcionalidades disponíveis pro agente ({list.length})</span>
      </div>

      <div className={m.note}>
        💡 Funcionalidades marcadas como ativas entram na rotação do agente. O sistema escolhe
        sorteando entre as ativas, priorizando as menos usadas nos últimos 14 dias.
      </div>

      {loading ? <div className={s.loading}>Carregando...</div> : (
        <div className={m.featureGrid}>
          {list.map((f) => (
            <div key={f.id} className={`${m.featureCard} ${!f.enabled ? m.featureCardDisabled : ''}`}>
              <div className={m.featureHead}>
                <span className={s.mono} style={{ fontWeight: 700, color: 'var(--text)', fontSize: 13 }}>{f.title}</span>
                <button
                  className={`${s.btn} ${f.enabled ? s.btnGreen : s.btnGhost}`}
                  onClick={() => toggle(f)}
                >
                  {f.enabled ? 'Ativa' : 'Inativa'}
                </button>
              </div>
              <p className={m.featureDesc}>{f.description}</p>
              {f.marketing_angles?.length > 0 && (
                <div className={m.tagRow}>
                  {f.marketing_angles.slice(0, 3).map((a, i) => (
                    <span key={i} className={`${s.badge} ${s.muted}`}>{a}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// CONFIG — config global do agente
// ════════════════════════════════════════════════════════════════════════════
function ConfigSection() {
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [info, setInfo] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('marketing_config')
      .select('*')
      .eq('id', 1)
      .single()
    if (error) setError(error.message)
    else setConfig(data)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const save = useCallback(async () => {
    if (!config) return
    setSaving(true); setError(null); setInfo(null)
    const { error } = await supabase
      .from('marketing_config')
      .update({
        agent_enabled: config.agent_enabled,
        posts_per_day: Number(config.posts_per_day),
        stories_per_day: Number(config.stories_per_day),
        text_model: config.text_model,
        image_provider: config.image_provider,
        image_style_preset: config.image_style_preset,
        require_approval: config.require_approval,
        auto_approve_after_hours: config.auto_approve_after_hours ? Number(config.auto_approve_after_hours) : null,
        timezone: config.timezone,
      })
      .eq('id', 1)
    setSaving(false)
    if (error) setError(error.message)
    else setInfo('Configuração salva.')
  }, [config])

  if (loading) return <div className={s.loading}>Carregando config...</div>
  if (!config) return <div className={s.error}>Config não encontrada. Rode a migration 0007.</div>

  return (
    <div className={m.subsection}>
      <div className={s.editorRow}>
        <div className={s.editorGrid}>
          <div className={s.field} style={{ gridColumn: '1 / -1' }}>
            <label className={s.fieldCheckbox}>
              <input
                type="checkbox"
                checked={config.agent_enabled}
                onChange={(e) => setConfig({ ...config, agent_enabled: e.target.checked })}
              />
              <strong>Agente autônomo ativo</strong> — quando ligado, o scheduler gera posts automaticamente
              respeitando a cadência abaixo.
            </label>
          </div>

          <div className={s.field}>
            <label className={s.fieldLabel}>Posts (feed) por dia</label>
            <input type="number" min="0" max="10" className={s.fieldInput}
              value={config.posts_per_day}
              onChange={(e) => setConfig({ ...config, posts_per_day: e.target.value })} />
          </div>

          <div className={s.field}>
            <label className={s.fieldLabel}>Stories por dia</label>
            <input type="number" min="0" max="20" className={s.fieldInput}
              value={config.stories_per_day}
              onChange={(e) => setConfig({ ...config, stories_per_day: e.target.value })} />
          </div>

          <div className={s.field}>
            <label className={s.fieldLabel}>Modelo de texto (Claude)</label>
            <select className={s.fieldInput} value={config.text_model}
              onChange={(e) => setConfig({ ...config, text_model: e.target.value })}>
              <option value="claude-haiku-4-5-20251001">Haiku 4.5 (rápido, barato)</option>
              <option value="claude-sonnet-4-6">Sonnet 4.6 (qualidade alta)</option>
              <option value="claude-opus-4-7">Opus 4.7 (top)</option>
            </select>
          </div>

          <div className={s.field}>
            <label className={s.fieldLabel}>Provedor de imagem</label>
            <select className={s.fieldInput} value={config.image_provider}
              onChange={(e) => setConfig({ ...config, image_provider: e.target.value })}>
              <option value="pollinations">Pollinations.ai (grátis)</option>
              <option value="huggingface">Hugging Face (free token)</option>
              <option value="openai">OpenAI gpt-image-1 (pago)</option>
              <option value="stability">Stability AI (pago)</option>
            </select>
          </div>

          <div className={s.field} style={{ gridColumn: '1 / -1' }}>
            <label className={s.fieldLabel}>Preset de estilo de imagem (concatenado em todo prompt)</label>
            <input className={s.fieldInput} value={config.image_style_preset || ''}
              onChange={(e) => setConfig({ ...config, image_style_preset: e.target.value })} />
          </div>

          <div className={s.field}>
            <label className={s.fieldCheckbox}>
              <input type="checkbox"
                checked={config.require_approval}
                onChange={(e) => setConfig({ ...config, require_approval: e.target.checked })}
              />
              Exigir aprovação do admin antes de agendar
            </label>
          </div>

          <div className={s.field}>
            <label className={s.fieldLabel}>Auto-aprovar após (horas, opcional)</label>
            <input type="number" min="0" className={s.fieldInput}
              value={config.auto_approve_after_hours ?? ''}
              onChange={(e) => setConfig({ ...config, auto_approve_after_hours: e.target.value })}
              placeholder="vazio = nunca" />
          </div>

          <div className={s.field}>
            <label className={s.fieldLabel}>Timezone</label>
            <input className={s.fieldInput} value={config.timezone}
              onChange={(e) => setConfig({ ...config, timezone: e.target.value })} />
          </div>
        </div>

        {error && <div className={s.error}>{error}</div>}
        {info && <div className={s.info}>{info}</div>}

        <div className={s.editorActions}>
          <button className={`${s.btn} ${s.btnGhost}`} onClick={load}>Recarregar</button>
          <button className={`${s.btn} ${s.btnPrimary}`} onClick={save} disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar config'}
          </button>
        </div>
      </div>

      <div className={m.note}>
        🤖 <strong>Como rodar o agente continuamente:</strong> a Edge Function <code>marketing-scheduler</code>
        precisa ser chamada periodicamente (a cada 5-15 min). Opções:
        <br />— Supabase pg_cron + http extension (recomendado);
        <br />— Cron job externo (GitHub Actions, Vercel Cron) batendo na URL com header <code>x-cron-secret</code>;
        <br />— Manualmente pelo botão "Rodar scheduler agora" na aba Visão geral (pra testar).
      </div>
    </div>
  )
}

export default MarketingPanel
