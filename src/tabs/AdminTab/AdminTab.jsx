import { memo, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import UsersPanel         from './UsersPanel'
import InfluencersPanel   from './InfluencersPanel'
import CommissionsPanel   from './CommissionsPanel'
import TokensPanel        from './TokensPanel'
import SubscriptionsPanel from './SubscriptionsPanel'
import MarketingPanel     from './MarketingPanel'
import s from './AdminTab.module.css'

const SECTIONS = [
  { id: 'users',         label: '👥 Usuários' },
  { id: 'subscriptions', label: '💳 Assinaturas' },
  { id: 'influencers',   label: '🎯 Influencers' },
  { id: 'commissions',   label: '💰 Comissões' },
  { id: 'tokens',        label: '🤖 Tokens IA' },
  { id: 'marketing',     label: '📣 Marketing IA' },
]

const AdminTab = memo(function AdminTab() {
  const { profile } = useAuth()
  const [section, setSection] = useState('users')

  if (!profile?.is_admin) {
    return (
      <div className={s.root}>
        <div className={s.deny}>
          <div className={s.denyIcon}>🚫</div>
          <h1>Acesso restrito</h1>
          <p>Você precisa ser admin pra ver esta área.</p>
        </div>
      </div>
    )
  }

  return (
    <div className={s.root}>
      <header className={s.head}>
        <h1 className={s.title}>🛡 Painel Admin</h1>
        <p className={s.subtitle}>Gestão de users, assinaturas, influencers e tokens.</p>
      </header>

      <nav className={s.subNav}>
        {SECTIONS.map((sec) => (
          <button
            key={sec.id}
            className={`${s.subTab} ${section === sec.id ? s.subTabActive : ''}`}
            onClick={() => setSection(sec.id)}
          >
            {sec.label}
          </button>
        ))}
      </nav>

      <main className={s.panel}>
        {section === 'users'         && <UsersPanel />}
        {section === 'subscriptions' && <SubscriptionsPanel />}
        {section === 'influencers'   && <InfluencersPanel />}
        {section === 'commissions'   && <CommissionsPanel />}
        {section === 'tokens'        && <TokensPanel />}
        {section === 'marketing'     && <MarketingPanel />}
      </main>
    </div>
  )
})

export default AdminTab
