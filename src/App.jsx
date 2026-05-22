import { lazy, Suspense, useCallback, useState, useEffect } from 'react'
import useGameStore from './store/gameStore'
import useLeaksStore from './store/leaksStore'
import useCbetTrainerStore from './store/cbetTrainerStore'
import useStreetTrainerStore from './store/streetTrainerStore'
import useThreeBetTrainerStore from './store/threeBetTrainerStore'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import Auth from './components/Auth/Auth'
import Onboarding from './components/Onboarding/Onboarding'
import Landing from './components/Landing/Landing'
import Header from './components/Header/Header'
import Sidebar from './components/Sidebar/Sidebar'
import CBetTrainerSidebar from './components/CBetTrainerSidebar/CBetTrainerSidebar'
import StreetTrainerSidebar from './components/StreetTrainerSidebar/StreetTrainerSidebar'
import ThreeBetTrainerSidebar from './components/ThreeBetTrainerSidebar/ThreeBetTrainerSidebar'
import {
  useAICoach,
  buildHandAnalysisPrompt,
  buildMDAPrompt,
  buildCbetPrompt,
  buildImportPrompt,
} from './hooks/useAICoach'
import { BOARD_LABELS, SPR_LABELS } from './data/cbet'
import s from './App.module.css'

const StudyGuideTab      = lazy(() => import('./tabs/StudyGuideTab/StudyGuideTab'))
const AccountTab         = lazy(() => import('./tabs/AccountTab/AccountTab'))
const PricingTab         = lazy(() => import('./tabs/PricingTab/PricingTab'))
const InfluencerTab      = lazy(() => import('./tabs/InfluencerTab/InfluencerTab'))
const AdminTab           = lazy(() => import('./tabs/AdminTab/AdminTab'))

// ── URL routing ────────────────────────────────────────────────────────────
const TAB_TO_PATH = {
  studyGuide:      '/guia',
  streetTrainer:   '/treino',
  trainer:         '/open-range',
  threeBetTrainer: '/3bet',
  cbetTrainer:     '/cbet',
  cbet:            '/cbet-ref',
  leaks:           '/leaks',
  mda:             '/mda',
  ai:              '/ia-coach',
  account:         '/conta',
  pricing:         '/planos',
  influencer:      '/influencer',
  admin:           '/admin',
}
const PATH_TO_TAB = Object.fromEntries(
  Object.entries(TAB_TO_PATH).map(([tab, path]) => [path, tab])
)
const DEFAULT_TAB_PATH = '/guia'
const StreetTrainerTab   = lazy(() => import('./tabs/StreetTrainerTab/StreetTrainerTab'))
const TrainerTab         = lazy(() => import('./tabs/TrainerTab/TrainerTab'))
const ThreeBetTrainerTab = lazy(() => import('./tabs/ThreeBetTrainerTab/ThreeBetTrainerTab'))
const CBetTrainerTab     = lazy(() => import('./tabs/CBetTrainerTab/CBetTrainerTab'))
const CBetTab            = lazy(() => import('./tabs/CBetTab/CBetTab'))
const LeaksTab         = lazy(() => import('./tabs/LeaksTab/LeaksTab'))
const MDATab           = lazy(() => import('./tabs/MDATab/MDATab'))
const AITab            = lazy(() => import('./tabs/AITab/AITab'))

function AppShell() {
  // ── Open Range store ──────────────────────────────────────────
  const {
    tableSize, setTableSize,
    tournamentType, phase, position, stack, scenario,
    currentHand, answered, session, history,
    activeTab, activeInnerTab,
    cbetPos, cbetBoard, cbetSPR,
    setTournamentType, setPhase, setPosition, setStack, setScenario,
    setActiveTab, setActiveInnerTab,
    setCbetPos, setCbetBoard, setCbetSPR,
    positionRandom, stackRandom, setPositionRandom, setStackRandom,
    dealNewHand, playerAction, resetSession,
    drillMode, endDrill,
  } = useGameStore()

  const { markDrillCompleted } = useLeaksStore()
  const { profile } = useAuth()

  // ── URL routing: state → URL ─────────────────────────────────────────────
  useEffect(() => {
    const desired = TAB_TO_PATH[activeTab]
    if (desired && window.location.pathname !== desired) {
      window.history.pushState({}, '', desired)
    }
  }, [activeTab])

  // ── URL routing: URL → state (initial + popstate) ────────────────────────
  useEffect(() => {
    const applyPath = (path) => {
      const tab = PATH_TO_TAB[path]
      if (tab) {
        // Bloqueia rotas restritas se user não tem permissão
        if (tab === 'admin' && !profile?.is_admin) {
          window.history.replaceState({}, '', '/conta')
          setActiveTab('account')
          return
        }
        if (tab === 'influencer' && !profile?.is_influencer && !profile?.is_admin) {
          window.history.replaceState({}, '', '/conta')
          setActiveTab('account')
          return
        }
        setActiveTab(tab)
      } else {
        // Visitor path (/, /login, /signup) ou unknown: redireciona pro tab atual
        const target = TAB_TO_PATH[activeTab] || DEFAULT_TAB_PATH
        window.history.replaceState({}, '', target)
      }
    }

    applyPath(window.location.pathname)

    const onPop = () => applyPath(window.location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.is_admin, profile?.is_influencer])

  const handleDrillEnd = useCallback(() => {
    if (drillMode?.sessionId && drillMode?.drillId) {
      markDrillCompleted(drillMode.sessionId, drillMode.drillId, {
        correct: drillMode.correct,
        total: 10,
      })
    }
    endDrill()
    setActiveTab('leaks')
  }, [drillMode, markDrillCompleted, endDrill, setActiveTab])

  // ── Street Trainer store ──────────────────────────────────────
  const {
    heroPos: stHeroPos, heroPosRandom: stHeroPosRandom,
    defenderPos: stDefenderPos, defenderPosRandom: stDefenderPosRandom,
    phase: stPhase, stack: stStack, session: stSession,
    setHeroPos: stSetHeroPos, setHeroPosRandom: stSetHeroPosRandom,
    setDefenderPos: stSetDefenderPos, setDefenderPosRandom: stSetDefenderPosRandom,
    setPhase: stSetPhase, setStack: stSetStack,
    dealNewHand: stDealNewHand, resetSession: stResetSession,
  } = useStreetTrainerStore()

  // ── C-Bet Trainer store ───────────────────────────────────────
  const {
    heroPos, callerPos, phase: cbetPhase, stack: cbetStack,
    textureFilter, session: cbetSession,
    heroPosRandom, callerPosRandom,
    setHeroPos, setCallerPos, setPhase: setCbetPhase, setStack: setCbetStack,
    setTextureFilter, dealNewScenario, resetSession: resetCbetSession,
    setHeroPosRandom, setCallerPosRandom,
  } = useCbetTrainerStore()

  // ── 3-Bet Trainer store ───────────────────────────────────────
  const {
    heroPos: tbHeroPos, raiserPos: tbRaiserPos,
    phase: tbPhase, stack: tbStack, session: tbSession,
    heroPosRandom: tbHeroPosRandom, raiserPosRandom: tbRaiserPosRandom,
    setHeroPos: tbSetHeroPos, setRaiserPos: tbSetRaiserPos,
    setPhase: tbSetPhase, setStack: tbSetStack,
    setHeroPosRandom: tbSetHeroPosRandom, setRaiserPosRandom: tbSetRaiserPosRandom,
    dealNewScenario: tbDealNewScenario, resetSession: tbResetSession,
  } = useThreeBetTrainerStore()

  // ── AI coaches ────────────────────────────────────────────────
  const handCoach   = useAICoach({ endpoint: 'hand_analysis' })
  const cbetCoach   = useAICoach({ endpoint: 'cbet' })
  const mdaCoach    = useAICoach({ endpoint: 'mda' })
  const importCoach = useAICoach({ endpoint: 'import', maxTokens: 2000, lightSystem: true })

  const handleAnalyzeHand = useCallback(() => {
    if (!currentHand) { alert('Jogue uma mão primeiro!'); return }
    handCoach.run(buildHandAnalysisPrompt({ currentHand, position, phase, stack, tournamentType, history }))
  }, [currentHand, position, phase, stack, tournamentType, history, handCoach])

  const handleCbetAI = useCallback(() => {
    cbetCoach.run(buildCbetPrompt({ cbetPos, cbetBoard, cbetSPR, phase, tournamentType, boardLabels: BOARD_LABELS, sprLabels: SPR_LABELS }))
  }, [cbetPos, cbetBoard, cbetSPR, phase, tournamentType, cbetCoach])

  const handleMDAAnalyze = useCallback(() => {
    if (history.length < 3) { alert('Jogue pelo menos 3 mãos antes da análise MDA.'); return }
    mdaCoach.run(buildMDAPrompt({ history }))
  }, [history, mdaCoach])

  const handleImport = useCallback((text) => {
    if (!text.trim()) return
    importCoach.run(buildImportPrompt(text))
  }, [importCoach])

  return (
    <div className={s.root}>
      <Header activeTab={activeTab} onTabChange={setActiveTab} />

      <div className={s.app}>

        {/* ── Sidebar condicional por aba ── */}
        {activeTab === 'trainer' && (
          <Sidebar
            tableSize={tableSize}
            tournamentType={tournamentType}
            phase={phase}
            position={position}
            stack={stack}
            session={session}
            scenario={scenario}
            onTableSizeChange={setTableSize}
            onTournamentChange={setTournamentType}
            onPhaseChange={setPhase}
            onPositionChange={setPosition}
            onStackChange={setStack}
            onScenarioChange={setScenario}
            positionRandom={positionRandom}
            stackRandom={stackRandom}
            onSetPositionRandom={setPositionRandom}
            onSetStackRandom={setStackRandom}
            onDealNewHand={dealNewHand}
            onAIAnalyze={handleAnalyzeHand}
            onResetSession={resetSession}
          />
        )}

        {activeTab === 'streetTrainer' && (
          <StreetTrainerSidebar
            heroPos={stHeroPos}
            heroPosRandom={stHeroPosRandom}
            defenderPos={stDefenderPos}
            defenderPosRandom={stDefenderPosRandom}
            phase={stPhase}
            stack={stStack}
            session={stSession}
            onHeroPosChange={stSetHeroPos}
            onHeroPosRandomChange={stSetHeroPosRandom}
            onDefenderPosChange={stSetDefenderPos}
            onDefenderPosRandomChange={stSetDefenderPosRandom}
            onPhaseChange={stSetPhase}
            onStackChange={stSetStack}
            onDealNewHand={stDealNewHand}
            onResetSession={stResetSession}
          />
        )}

        {activeTab === 'cbetTrainer' && (
          <CBetTrainerSidebar
            heroPos={heroPos}
            callerPos={callerPos}
            phase={cbetPhase}
            stack={cbetStack}
            textureFilter={textureFilter}
            session={cbetSession}
            heroPosRandom={heroPosRandom}
            callerPosRandom={callerPosRandom}
            onHeroPosChange={setHeroPos}
            onCallerPosChange={setCallerPos}
            onPhaseChange={setCbetPhase}
            onStackChange={setCbetStack}
            onTextureChange={setTextureFilter}
            onSetHeroPosRandom={setHeroPosRandom}
            onSetCallerPosRandom={setCallerPosRandom}
            onDealNewScenario={dealNewScenario}
            onResetSession={resetCbetSession}
          />
        )}

        {activeTab === 'threeBetTrainer' && (
          <ThreeBetTrainerSidebar
            heroPos={tbHeroPos}
            raiserPos={tbRaiserPos}
            phase={tbPhase}
            stack={tbStack}
            session={tbSession}
            heroPosRandom={tbHeroPosRandom}
            raiserPosRandom={tbRaiserPosRandom}
            onHeroPosChange={tbSetHeroPos}
            onRaiserPosChange={tbSetRaiserPos}
            onPhaseChange={tbSetPhase}
            onStackChange={tbSetStack}
            onSetHeroPosRandom={tbSetHeroPosRandom}
            onSetRaiserPosRandom={tbSetRaiserPosRandom}
            onDealNewScenario={tbDealNewScenario}
            onResetSession={tbResetSession}
          />
        )}

        <main className={s.main}>
          <Suspense fallback={<div className={s.loading}>Carregando...</div>}>
            {activeTab === 'studyGuide' && <StudyGuideTab />}
            {activeTab === 'account' && <AccountTab />}
            {activeTab === 'pricing' && <PricingTab />}
            {activeTab === 'influencer' && <InfluencerTab />}
            {activeTab === 'admin' && <AdminTab />}
            {activeTab === 'streetTrainer' && <StreetTrainerTab />}
            {activeTab === 'trainer' && (
              <TrainerTab
                currentHand={currentHand}
                position={position}
                phase={phase}
                stack={stack}
                tableSize={tableSize}
                tournamentType={tournamentType}
                scenario={scenario}
                answered={answered}
                history={history}
                onAction={playerAction}
                onDealNewHand={dealNewHand}
                drillMode={drillMode}
                onDrillEnd={handleDrillEnd}
                aiLoading={handCoach.loading}
                aiResult={handCoach.result}
                aiError={handCoach.error}
              />
            )}
            {activeTab === 'threeBetTrainer' && <ThreeBetTrainerTab />}
            {activeTab === 'cbetTrainer' && <CBetTrainerTab />}
            {activeTab === 'leaks' && <LeaksTab />}
            {activeTab === 'cbet' && (
              <CBetTab
                cbetPos={cbetPos}
                cbetBoard={cbetBoard}
                cbetSPR={cbetSPR}
                onSetPos={setCbetPos}
                onSetBoard={setCbetBoard}
                onSetSPR={setCbetSPR}
                onAIAnalyze={handleCbetAI}
                aiLoading={cbetCoach.loading}
                aiResult={cbetCoach.result}
                aiError={cbetCoach.error}
              />
            )}
            {activeTab === 'mda' && (
              <MDATab
                history={history}
                activeInnerTab={activeInnerTab}
                onSetInnerTab={setActiveInnerTab}
                onMDAAnalyze={handleMDAAnalyze}
                mdaLoading={mdaCoach.loading}
                mdaResult={mdaCoach.result}
                mdaError={mdaCoach.error}
                onImport={handleImport}
                importLoading={importCoach.loading}
                importResult={importCoach.result}
                importError={importCoach.error}
              />
            )}
            {activeTab === 'ai' && <AITab />}
          </Suspense>
        </main>

      </div>
    </div>
  )
}

// ── Setup warning (Supabase env vars ausentes) ─────────────────────────────
function SetupWarning({ onBypass }) {
  return (
    <div className={s.setupRoot}>
      <div className={s.setupCard}>
        <h1 className={s.setupTitle}>⚙ Configuração SaaS pendente</h1>
        <p className={s.setupText}>
          Defina <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> no <code>.env</code> da raiz do projeto.
        </p>
        <p className={s.setupText}>
          Passo a passo completo em <code>SAAS_SETUP.md</code> na raiz do repo.
        </p>
        <p className={s.setupTextMuted}>
          Todos os trainers, leaks e Guia de Estudos funcionam local (via <code>localStorage</code>).
          Login/onboarding/cobrança só ativam quando você completar o setup.
        </p>
        <button className={s.setupBypassBtn} onClick={onBypass}>
          Continuar sem login →
        </button>
      </div>
    </div>
  )
}

// ── Loading splash ─────────────────────────────────────────────────────────
function LoadingSplash() {
  return (
    <div className={s.loadingRoot}>
      <div className={s.loadingPulse}>POKER<span>_</span>TRAINER</div>
      <div className={s.loadingTag}>carregando sua sessão...</div>
    </div>
  )
}

// ── Gate ───────────────────────────────────────────────────────────────────
const BYPASS_KEY = 'dev_bypass_auth'

function GatedApp() {
  const { isConfigured, loading, user, profile, profileLoading } = useAuth()
  const [devBypass, setDevBypass] = useState(
    () => typeof window !== 'undefined' && window.localStorage.getItem(BYPASS_KEY) === '1'
  )
  // Visitor state: começa em 'landing'; clicar nos CTAs leva pra Auth
  const [visitorScreen, setVisitorScreen] = useState('landing') // 'landing' | 'auth'
  const [authMode, setAuthMode] = useState('signin')            // 'signin' | 'signup'

  // Hidrata leaksStore do Supabase quando user muda (login → hydrate, logout → reset)
  useEffect(() => {
    if (user?.id) {
      useLeaksStore.getState().hydrate(user.id)
    } else {
      useLeaksStore.getState().reset()
    }
  }, [user?.id])

  // ── URL routing pro fluxo visitor (só roda quando user é null) ───────────
  useEffect(() => {
    if (user) return
    const applyPath = (path) => {
      if (path === '/signup') {
        setVisitorScreen('auth'); setAuthMode('signup')
      } else if (path === '/login') {
        setVisitorScreen('auth'); setAuthMode('signin')
      } else if (path !== '/' && PATH_TO_TAB[path]) {
        // Tentou rota de app sem login → manda pro login
        window.history.replaceState({}, '', '/login')
        setVisitorScreen('auth'); setAuthMode('signin')
      } else {
        setVisitorScreen('landing')
      }
    }
    applyPath(window.location.pathname)
    const onPop = () => applyPath(window.location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [user])

  // ── visitor state → URL ──────────────────────────────────────────────────
  useEffect(() => {
    if (user) return
    let path = '/'
    if (visitorScreen === 'auth') path = authMode === 'signup' ? '/signup' : '/login'
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path)
    }
  }, [user, visitorScreen, authMode])

  // Quando o Supabase estiver configurado, ignora o bypass automaticamente
  if (isConfigured) {
    if (loading) return <LoadingSplash />
    if (!user) {
      // Visitante (não autenticado): landing primeiro, depois Auth
      if (visitorScreen === 'auth') {
        return (
          <Auth
            initialMode={authMode}
            onBack={() => setVisitorScreen('landing')}
          />
        )
      }
      return (
        <Landing
          onSignup={() => { setAuthMode('signup'); setVisitorScreen('auth') }}
          onSignin={() => { setAuthMode('signin'); setVisitorScreen('auth') }}
        />
      )
    }
    // Esperando profile carregar (1ª query depois do login)
    if (!profile && profileLoading) return <LoadingSplash />
    // Primeiro login: precisa fazer onboarding
    if (profile && !profile.onboarded_at) return <Onboarding />
    return <AppShell />
  }

  // Supabase não configurado: oferece bypass para dev local
  if (devBypass) return <AppShell />
  return <SetupWarning onBypass={() => {
    window.localStorage.setItem(BYPASS_KEY, '1')
    setDevBypass(true)
  }} />
}

export default function App() {
  return (
    <AuthProvider>
      <GatedApp />
    </AuthProvider>
  )
}
