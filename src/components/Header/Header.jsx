import { memo, useState, useRef, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import useGameStore from '../../store/gameStore'
import s from './Header.module.css'

const TABS = [
  { id: 'studyGuide',    label: '📚 Guia de Estudos' },
  { id: 'streetTrainer', label: '⚡ Treino Completo' },
  { id: 'trainer',       label: 'Open Range' },
  { id: 'threeBetTrainer', label: '3-Bet / Flat' },
  { id: 'cbetTrainer',   label: 'C-Bet Treino' },
  { id: 'cbet',          label: 'C-Bet Ref.' },
  { id: 'leaks',         label: '🔍 Analisar Leaks' },
  { id: 'mda',           label: 'MDA + Histórico' },
  { id: 'ai',            label: 'IA Coach' },
]

function UserMenu() {
  const { user, profile, signOut, isConfigured } = useAuth()
  const setActiveTab = useGameStore((st) => st.setActiveTab)
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [open])

  if (!isConfigured || !user) return null

  const name = profile?.display_name || user.email?.split('@')[0] || 'eu'
  const initial = name[0]?.toUpperCase() || '?'

  const trialEndsAt = profile?.trial_ends_at ? new Date(profile.trial_ends_at) : null
  const trialDaysLeft = trialEndsAt
    ? Math.max(0, Math.ceil((trialEndsAt - new Date()) / (1000 * 60 * 60 * 24)))
    : null
  const isTrialing = profile?.subscription_status === 'trialing'

  return (
    <div className={s.userMenuWrap} ref={ref}>
      <button className={`${s.userBtn} ${profile?.is_admin ? s.userBtnAdmin : ''}`} onClick={() => setOpen((v) => !v)}>
        <span className={s.avatar}>{initial}</span>
        <span className={s.userName}>{name}</span>
        {profile?.is_admin && <span className={s.adminBadge}>ADMIN</span>}
        {isTrialing && trialDaysLeft !== null && !profile?.is_admin && (
          <span className={s.trialBadge}>{trialDaysLeft}d trial</span>
        )}
      </button>
      {open && (
        <div className={s.dropdown}>
          <div className={s.dropdownHeader}>
            <div className={s.dropdownName}>{name}</div>
            <div className={s.dropdownEmail}>{user.email}</div>
          </div>
          <div className={s.dropdownDivider} />
          <div className={s.dropdownRow}>
            <span className={s.rowLabel}>Plano</span>
            <span className={s.rowValue}>
              {profile?.subscription_status === 'trialing'
                ? `Trial — ${trialDaysLeft}d restantes`
                : profile?.subscription_status === 'active'
                  ? (profile.current_plan || 'ativo')
                  : (profile?.subscription_status || '—')}
            </span>
          </div>
          {profile?.is_admin && (
            <div className={s.dropdownRow}>
              <span className={s.rowLabel}>Acesso</span>
              <span className={`${s.rowValue} ${s.rowAdmin}`}>admin</span>
            </div>
          )}
          <div className={s.dropdownDivider} />
          <button
            className={s.dropdownLink}
            onClick={() => { setOpen(false); setActiveTab('account') }}
          >
            👤 Minha Conta
          </button>
          {profile?.subscription_status !== 'active' && !profile?.is_admin && (
            <button
              className={`${s.dropdownLink} ${s.dropdownLinkAccent}`}
              onClick={() => { setOpen(false); setActiveTab('pricing') }}
            >
              💎 Assinar / Ver planos
            </button>
          )}
          {profile?.is_influencer && (
            <button
              className={s.dropdownLink}
              onClick={() => { setOpen(false); setActiveTab('influencer') }}
            >
              🎯 Dashboard Influencer
            </button>
          )}
          {profile?.is_admin && (
            <button
              className={`${s.dropdownLink} ${s.dropdownLinkAdmin}`}
              onClick={() => { setOpen(false); setActiveTab('admin') }}
            >
              🛡 Painel Admin
            </button>
          )}
          <button className={s.dropdownAction} onClick={() => { setOpen(false); signOut() }}>
            ↪ Sair
          </button>
        </div>
      )}
    </div>
  )
}

const Header = memo(function Header({ activeTab, onTabChange }) {
  return (
    <header className={s.header}>
      <div className={s.logo}>
        POKER<span>_</span>TRAINER <span>// AI COACH</span>
      </div>
      <nav className={s.navTabs}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            className={`${s.navTab} ${activeTab === tab.id ? s.active : ''}`}
            onClick={() => onTabChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      <UserMenu />
    </header>
  )
})

export default Header
