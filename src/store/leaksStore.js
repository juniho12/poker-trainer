import { create } from 'zustand'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

const MAX_SESSIONS = 5
const LEGACY_LS_KEY = 'poker-leaks-v1'

// Converte uma row do DB (snake_case) pro shape que os componentes esperam (camelCase)
function rowToSession(row) {
  return {
    id: row.id.toString(),
    savedAt: row.saved_at,
    summary: row.summary,
    positionBreakdown: row.position_breakdown,
    narrative: row.narrative || '',
    drills: row.drills || [],
    handIds: row.hand_ids || [],
  }
}

// Migração one-shot do localStorage legado pro Supabase.
// Roda uma vez quando o user loga e o DB está vazio. Depois apaga a key.
async function migrateLegacyLocalStorage(userId) {
  if (typeof window === 'undefined') return false
  let legacy
  try { legacy = JSON.parse(window.localStorage.getItem(LEGACY_LS_KEY)) } catch { return false }
  const sessions = legacy?.state?.sessions
  if (!Array.isArray(sessions) || sessions.length === 0) return false

  const rows = sessions.slice(0, MAX_SESSIONS).map((s) => ({
    user_id: userId,
    saved_at: s.savedAt || new Date().toISOString(),
    summary: s.summary || null,
    position_breakdown: s.positionBreakdown || null,
    narrative: s.narrative || '',
    drills: s.drills || [],
    hand_ids: s.handIds || [],
  }))
  const { error } = await supabase.from('leak_sessions').insert(rows)
  if (error) {
    console.error('[leaks] erro migrando localStorage legado:', error)
    return false
  }
  window.localStorage.removeItem(LEGACY_LS_KEY)
  console.info('[leaks] migrou', rows.length, 'sessões do localStorage pro Supabase')
  return true
}

const useLeaksStore = create((set, get) => ({
  sessions: [],
  loading: false,
  hydratedFor: null,        // user_id atualmente hidratado (evita re-hydrate desnecessário)

  // ── Hydrate do Supabase ─────────────────────────────────────────────────
  hydrate: async (userId) => {
    if (!isSupabaseConfigured || !userId) {
      set({ sessions: [], loading: false, hydratedFor: null })
      return
    }
    if (get().hydratedFor === userId) return  // já hidratou nesta sessão

    set({ loading: true })
    const { data, error } = await supabase
      .from('leak_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('saved_at', { ascending: false })
      .limit(MAX_SESSIONS)

    if (error) {
      console.error('[leaks] erro hidratando:', error)
      set({ sessions: [], loading: false, hydratedFor: userId })
      return
    }

    // Se DB vazio, tenta migrar localStorage legado
    if ((!data || data.length === 0)) {
      const migrated = await migrateLegacyLocalStorage(userId)
      if (migrated) {
        const { data: data2 } = await supabase
          .from('leak_sessions')
          .select('*')
          .eq('user_id', userId)
          .order('saved_at', { ascending: false })
          .limit(MAX_SESSIONS)
        set({
          sessions: (data2 || []).map(rowToSession),
          loading: false,
          hydratedFor: userId,
        })
        return
      }
    }

    set({
      sessions: (data || []).map(rowToSession),
      loading: false,
      hydratedFor: userId,
    })
  },

  // Reset (chamado quando user faz logout)
  reset: () => set({ sessions: [], loading: false, hydratedFor: null }),

  // ── CRUD ────────────────────────────────────────────────────────────────
  saveSession: async ({ summary, positionBreakdown, narrative, drills, handIds }) => {
    if (!isSupabaseConfigured) return null
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user?.id) return null

    const drillsWithMeta = (drills || []).map((d) => ({ ...d, completed: false, score: null }))

    const { data, error } = await supabase
      .from('leak_sessions')
      .insert({
        user_id: session.user.id,
        summary: summary || null,
        position_breakdown: positionBreakdown || null,
        narrative: narrative || '',
        drills: drillsWithMeta,
        hand_ids: handIds || [],
      })
      .select()
      .single()

    if (error) { console.error('[leaks] saveSession:', error); return null }

    // Re-busca pro caso do trigger ter podado sessões antigas
    const { data: refreshed } = await supabase
      .from('leak_sessions')
      .select('*')
      .eq('user_id', session.user.id)
      .order('saved_at', { ascending: false })
      .limit(MAX_SESSIONS)
    set({ sessions: (refreshed || []).map(rowToSession), hydratedFor: session.user.id })

    return data.id.toString()
  },

  markDrillCompleted: async (sessionId, drillId, score) => {
    const sess = get().sessions.find((s) => s.id === sessionId)
    if (!sess) return
    const newDrills = (sess.drills || []).map((d) =>
      d.id === drillId ? { ...d, completed: true, score } : d
    )
    // Update otimista local
    set({
      sessions: get().sessions.map((s) =>
        s.id === sessionId ? { ...s, drills: newDrills } : s
      ),
    })
    const { error } = await supabase
      .from('leak_sessions')
      .update({ drills: newDrills })
      .eq('id', sessionId)
    if (error) console.error('[leaks] markDrillCompleted:', error)
  },

  deleteSession: async (sessionId) => {
    set({ sessions: get().sessions.filter((s) => s.id !== sessionId) })
    const { error } = await supabase.from('leak_sessions').delete().eq('id', sessionId)
    if (error) console.error('[leaks] deleteSession:', error)
  },

  // ── Util: união de Hand IDs já analisados (pra dedup) ──────────────────
  getKnownHandIds: () => {
    const ids = new Set()
    for (const s of get().sessions) {
      (s.handIds || []).forEach((id) => ids.add(id))
    }
    return ids
  },
}))

export default useLeaksStore
