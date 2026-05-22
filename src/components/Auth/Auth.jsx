import { memo, useState, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import s from './Auth.module.css'

const Auth = memo(function Auth({ initialMode = 'signin', onBack }) {
  const { signIn, signUp, resetPassword } = useAuth()
  const [mode, setMode] = useState(initialMode) // 'signin' | 'signup' | 'forgot'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [info, setInfo] = useState(null)

  // Mostra código de referral capturado se houver
  const refCode = typeof window !== 'undefined'
    ? window.localStorage.getItem('referral_code')
    : null

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      if (mode === 'signin') {
        await signIn({ email, password })
      } else if (mode === 'signup') {
        await signUp({ email, password, displayName })
        setInfo('Conta criada. Verifique seu email pra confirmar (se a confirmação estiver ativa).')
      } else if (mode === 'forgot') {
        await resetPassword(email)
        setInfo('Enviamos um link de reset pro seu email.')
      }
    } catch (err) {
      setError(err?.message || 'Erro inesperado.')
    } finally {
      setLoading(false)
    }
  }, [mode, email, password, displayName, signIn, signUp, resetPassword])

  return (
    <div className={s.root}>
      <div className={s.card}>
        <div className={s.brandRow}>
          <div className={s.brand}>
            <span className={s.brandMain}>POKER</span>
            <span className={s.brandSep}>_</span>
            <span className={s.brandMain}>TRAINER</span>
            <span className={s.brandTag}>// AI COACH</span>
          </div>
          {onBack && (
            <button className={s.backBtn} onClick={onBack} type="button">
              ← voltar
            </button>
          )}
        </div>

        {refCode && mode === 'signup' && (
          <div className={s.refTag}>
            🎉 Indicado por <strong>{refCode}</strong> · desconto será aplicado na assinatura
          </div>
        )}

        <h1 className={s.title}>
          {mode === 'signin' && 'Entrar na sua conta'}
          {mode === 'signup' && 'Criar conta · 7 dias grátis'}
          {mode === 'forgot' && 'Recuperar senha'}
        </h1>

        <p className={s.subtitle}>
          {mode === 'signin' && 'Use seu email e senha pra continuar treinando.'}
          {mode === 'signup' && 'Sem cartão de crédito. Comece a treinar agora.'}
          {mode === 'forgot' && 'Vamos te mandar um link pra criar uma nova senha.'}
        </p>

        <form className={s.form} onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <label className={s.field}>
              <span className={s.label}>Nome</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Como devemos te chamar?"
                autoComplete="name"
                className={s.input}
              />
            </label>
          )}

          <label className={s.field}>
            <span className={s.label}>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@exemplo.com"
              required
              autoComplete="email"
              className={s.input}
            />
          </label>

          {mode !== 'forgot' && (
            <label className={s.field}>
              <span className={s.label}>Senha</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="mínimo 6 caracteres"
                minLength={6}
                required
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                className={s.input}
              />
            </label>
          )}

          {error && <div className={s.error}>{error}</div>}
          {info && <div className={s.info}>{info}</div>}

          <button type="submit" className={s.primaryBtn} disabled={loading}>
            {loading
              ? 'Aguarde...'
              : mode === 'signin'
                ? 'Entrar'
                : mode === 'signup'
                  ? 'Criar conta'
                  : 'Enviar link de reset'
            }
          </button>
        </form>

        <div className={s.switchRow}>
          {mode === 'signin' && (
            <>
              <button className={s.linkBtn} onClick={() => { setMode('signup'); setError(null); setInfo(null) }}>
                Criar conta nova
              </button>
              <span className={s.dot}>·</span>
              <button className={s.linkBtn} onClick={() => { setMode('forgot'); setError(null); setInfo(null) }}>
                Esqueci a senha
              </button>
            </>
          )}
          {mode === 'signup' && (
            <button className={s.linkBtn} onClick={() => { setMode('signin'); setError(null); setInfo(null) }}>
              Já tenho conta · entrar
            </button>
          )}
          {mode === 'forgot' && (
            <button className={s.linkBtn} onClick={() => { setMode('signin'); setError(null); setInfo(null) }}>
              ← Voltar pro login
            </button>
          )}
        </div>

        {mode === 'signup' && (
          <div className={s.legal}>
            Ao criar conta você concorda em receber emails sobre sua assinatura.
            Você pode cancelar a qualquer momento.
          </div>
        )}
      </div>
    </div>
  )
})

export default Auth
