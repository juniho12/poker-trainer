import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)

  // Carrega session inicial + escuta mudanças
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }

    let mounted = true

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session)
      setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      if (!mounted) return
      setSession(sess)
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [])

  // Quando session muda, carrega o profile (1 fetch por mudança de usuário)
  useEffect(() => {
    if (!isSupabaseConfigured || !session?.user?.id) {
      setProfile(null)
      return
    }
    let mounted = true
    setProfileLoading(true)
    supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
      .then(({ data, error }) => {
        if (!mounted) return
        if (error) {
          console.error('[auth] erro carregando profile:', error)
          setProfile(null)
        } else {
          setProfile(data)
        }
        setProfileLoading(false)
      })
    return () => { mounted = false }
  }, [session?.user?.id])

  const signUp = useCallback(async ({ email, password, displayName, referralCode }) => {
    if (!isSupabaseConfigured) throw new Error('Supabase não configurado')

    // Captura referral_code do parâmetro ou do localStorage (caso usuário tenha
    // visitado a landing com ?ref= e voltado depois)
    const code = (referralCode || (typeof window !== 'undefined'
      ? window.localStorage.getItem('referral_code') : null) || '').trim()

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: displayName || email.split('@')[0],
          ...(code ? { referral_code: code } : {}),
        },
      },
    })
    if (error) throw error
    // Limpa o code do localStorage depois de usar (não persiste pra futuros signups)
    if (code && typeof window !== 'undefined') {
      window.localStorage.removeItem('referral_code')
    }
    return data
  }, [])

  const signIn = useCallback(async ({ email, password }) => {
    if (!isSupabaseConfigured) throw new Error('Supabase não configurado')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    return data
  }, [])

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured) return
    const { error } = await supabase.auth.signOut()
    if (error) console.error('[auth] erro no signOut:', error)
  }, [])

  const resetPassword = useCallback(async (email) => {
    if (!isSupabaseConfigured) throw new Error('Supabase não configurado')
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/?reset=1`,
    })
    if (error) throw error
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!isSupabaseConfigured || !session?.user?.id) return null
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
    if (error) { console.error('[auth] refresh profile:', error); return null }
    setProfile(data)
    return data
  }, [session?.user?.id])

  const updateProfile = useCallback(async (patch) => {
    if (!isSupabaseConfigured || !session?.user?.id) {
      throw new Error('Supabase não configurado ou sessão ausente')
    }
    const { data, error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', session.user.id)
      .select()
      .single()
    if (error) throw error
    setProfile(data)
    return data
  }, [session?.user?.id])

  const value = {
    isConfigured: isSupabaseConfigured,
    session,
    user: session?.user || null,
    profile,
    loading,
    profileLoading,
    signUp,
    signIn,
    signOut,
    resetPassword,
    refreshProfile,
    updateProfile,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>')
  return ctx
}
