import { memo, useMemo } from 'react'
import useGameStore from '../../store/gameStore'
import useLeaksStore from '../../store/leaksStore'
import useCbetTrainerStore from '../../store/cbetTrainerStore'
import useThreeBetTrainerStore from '../../store/threeBetTrainerStore'
import useStreetTrainerStore from '../../store/streetTrainerStore'
import { useAuth } from '../../contexts/AuthContext'
import s from './StudyGuideTab.module.css'

// ── Labels para mostrar dados do perfil ──────────────────────────────────────
const BUYIN_LABELS = {
  '<1':    'Freeroll / < $1',
  '1-5':   '$1 – $5',
  '5-10':  '$5 – $10',
  '10-30': '$10 – $30',
  '30+':   '$30+',
}
const SKILL_LABELS = {
  beginner:     'Iniciante',
  intermediate: 'Intermediário',
  advanced:     'Avançado',
}
const GOAL_LABELS = {
  open_range: 'Open ranges',
  bb_defense: 'Defender BB',
  threebet:   '3-bet / 4-bet',
  cbet:       'C-bet pós-flop',
  icm:        'ICM / Bubble / FT',
  shortstack: 'Push/Fold short stack',
  leaks:      'Analisar leaks',
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function acc(correct, total) {
  if (!total) return null
  return Math.round((correct / total) * 100)
}
function accClass(pct) {
  if (pct === null) return s.muted
  if (pct >= 70)    return s.green
  if (pct < 50)     return s.red
  return s.yellow
}
function fmtAcc(pct) {
  return pct === null ? '—' : `${pct}%`
}

// Street trainer aggregates correct/wrong per street; flatten it
function flattenStreetSession(session) {
  if (!session) return { hands: 0, correct: 0, wrong: 0 }
  const c = (session.flop?.correct || 0) + (session.turn?.correct || 0) + (session.river?.correct || 0)
  const w = (session.flop?.wrong   || 0) + (session.turn?.wrong   || 0) + (session.river?.wrong   || 0)
  return { hands: session.hands || 0, correct: c, wrong: w }
}

// ── Curriculum data ──────────────────────────────────────────────────────────
const MODULES = [
  {
    n: 1,
    title: 'Fundamentos',
    why: 'Sem isso nenhum range decorado funciona — você vai aplicar a mão certa no spot errado.',
    topics: [
      'Ordem de ação pré-flop (UTG → BB) e pós-flop (SB → BTN)',
      'Stack sizes em BB (5-10 / 11-20 / 21-40 / 40+ / 100+) e como cada faixa muda a estratégia',
      'Pot odds, MDF, equity realizada',
      'Vantagem posicional (IP vs OOP) — por que BTN abre 50%+ e UTG só 13%',
      'Blinds, antes, button — efeito no incentivo de roubar',
    ],
    drill: { tab: 'trainer', label: 'Open Range', hint: 'Stack 21-40bb, fase early' },
    accKey: 'openRange',
  },
  {
    n: 2,
    title: 'Pré-flop — Open & Defense',
    why: 'A maioria do EV vem da decisão pré-flop. Aqui treinamos abertura + defesa.',
    topics: [
      'Open range por posição (UTG ~13% → BTN ~50%)',
      'BB defense — MDF 76% vs steal do BTN; menos vs UTG',
      'Cold-call ranges (raras — preferir 3-bet ou fold)',
      'Blind war (SB vs BB): limp/raise/push para SB, fold/call/3bet para BB',
      'Squeeze: 3-bet OOP contra raise + caller (pot já maior)',
    ],
    drill: { tab: 'trainer', label: 'Open Range + BB Defense', hint: 'Use o filtro "BB defense" no sidebar' },
    accKey: 'openRange',
  },
  {
    n: 3,
    title: '3-Bet / 4-Bet / Push',
    why: 'Onde você ganha valor contra TAGs e onde sustenta range vs regs agressivos. Polarização vs linear muda por buy-in.',
    topics: [
      'Polarized vs linear: vs EP use linear (value-heavy), vs LP polarized (value + A5s/A4s)',
      'Sizing — IP 2.5-3x, OOP 3.5-4x; 4-bet ~2.2-2.5x do 3-bet',
      'Push em vez de 3-bet quando stack ≤15bb (sem fold equity pós 4-bet)',
      'Ajuste por raiser tier (EP/MP/LP) — vs LP você 3-beta mais wide',
      'ICM no 3-bet: bubble corta bluffs, joga só premium',
    ],
    drill: { tab: 'threeBetTrainer', label: '3-Bet / Flat Treino', hint: 'Hero=BB Random, Raiser=Random' },
    accKey: 'threeBet',
  },
  {
    n: 4,
    title: 'Pós-flop — C-Bet & Texturas',
    why: 'Depois do pré-flop, o c-bet é a decisão mais frequente. Errar isso vaza muito.',
    topics: [
      'Range advantage vs nut advantage — quem fez a última agressão tem range advantage',
      'IP vs OOP frequency: IP em board seco ~60-70%; OOP em board molhado ~30-40%',
      'Texturas: seco-alto (Ks7h2c), seco-baixo (8h5d2c), molhado (Qh9hTd), pareado, monotone, conectado',
      'Sizing: 33% em board seco, 50-75% em board molhado, overbet com nuts em polarized',
      'Donk bets — quase sempre erro. Não donk vs PFR.',
    ],
    drill: { tab: 'cbetTrainer', label: 'C-Bet Treino', hint: 'Use o filtro "Textura" para focar' },
    accKey: 'cbet',
  },
  {
    n: 5,
    title: 'Short Stack & ICM',
    why: 'Bubble, FT e push/fold são onde decisões erradas custam payjumps inteiros.',
    topics: [
      'Nash push/fold: stacks 1-15bb, decisão binária pré-flop',
      'ICM no bubble: tighter de SB vs BTN (calling station avg paga loose)',
      'Limp-call vs open-jam: quando o stack permite limp e quando não',
      'Final table: pressionar médio stack, deixar short morrer sozinho',
      'PKO: ajuste de equity pelo bounty do oponente (call mais wide se você cobre)',
    ],
    drill: { tab: 'trainer', label: 'Open Range short-stack', hint: 'Stack 5-10bb, fase bubble' },
    accKey: 'openRange',
  },
]

const DAILY_PLAN = [
  { mins: 5,  block: 'Warmup',  text: 'Open Range Treino com posição random — destrava a memória muscular' },
  { mins: 15, block: 'Core',    text: 'Foco no leak principal detectado em Analisar Leaks — drill direcionado' },
  { mins: 10, block: 'Stretch', text: 'Alternar diário: 3-Bet Treino ou C-Bet Treino' },
  { mins: 10, block: 'Reality', text: 'Treino Completo (mão completa pré→river) — integra tudo' },
  { mins: 5,  block: 'Review',  text: 'Voltar à Análise de Leaks e revisar a sessão mais recente' },
]

// Exploits são population-based — só temos dados confiáveis pra alguns tiers.
// Pra buy-ins fora desses tiers, melhor confiar em GTO + reads situacionais que
// dar sugestão genérica errada. Por isso `30+` é intencionalmente omitido.
const EXPLOITS_BY_BUYIN = {
  '<1': [
    {
      profile: 'Pool freeroll / play money',
      tendency: 'Extremamente loose. Joga 60-80% das mãos, paga até showdown com qualquer top pair. Sem noção de range.',
      exploit: 'Value, value, value — nunca blefe. C-bet só com mão real. ABC poker bate o pool inteiro.',
    },
    {
      profile: 'Short stack waitando ladder',
      tendency: 'Players com 5-10bb foldam demais esperando subir no payjump, mesmo sem payjump iminente.',
      exploit: 'Steal de SB/BTN contra eles printa fichas — eles não defendem.',
    },
    {
      profile: 'Maníaco all-in',
      tendency: 'Push pré-flop com qualquer Ax ou par baixo, ignora ICM.',
      exploit: 'Call wider que Nash quando você cobre — o range real é wider que o GTO sugere.',
    },
  ],
  '1-5': [
    {
      profile: 'Population pool ($1-$5)',
      tendency: 'Loose passive. Calls demais pré e pós, raramente raise sem premium, foldam pra agressão pesada.',
      exploit: 'Value bet thin no river. C-bet de 2 streets funciona. Não tente bluff river — eles pagam.',
    },
    {
      profile: 'Bingo player',
      tendency: 'Push wide no late stage com qualquer Ax ou par, ignora ICM.',
      exploit: 'Call wider que Nash quando cobre. Push back light tem fold equity ruim — só com mão real.',
    },
    {
      profile: 'ICM weak na bubble',
      tendency: 'Foldam wide na bubble por medo de bustar, mesmo com stack médio.',
      exploit: 'Open todo BTN/CO na bubble. Pressione médios stacks que querem só preservar.',
    },
    {
      profile: 'Sat qualifier',
      tendency: 'Quem ganhou ticket joga ultra tight pra preservar, especialmente perto da bubble do sat.',
      exploit: 'Open wider, bluff mais — eles não defendem perto da bubble do sat.',
    },
  ],
  '5-10': [
    {
      profile: 'Population pool ($5-$10)',
      tendency: 'Tight pré-flop, fishy pós-flop. Pouca agressão, pouco 3-bet light, muito flat-call.',
      exploit: 'Aumente steal de SB/BTN. Quando você 3-beta, é quase sempre valor — eles não 4-bet light.',
    },
    {
      profile: 'Calling station',
      tendency: 'Paga c-bet com bottom pair, gutshot, qualquer coisa. Não solta segunda dupla.',
      exploit: 'Value bet thin no river (J-high, 9-9 em board seco). C-bet menos com ar — ele não foldou no flop e não vai foldar no turn.',
    },
    {
      profile: 'Maníaco isolado',
      tendency: 'Abre wide, 3-beta wide, mas trava em 4-bet pot.',
      exploit: 'Slowplay KK/QQ contra ele em SRP. Não 3-bet bluff. Se ele 4-bet, é nuts ou commit — pague só com top.',
    },
    {
      profile: 'Nit do EP',
      tendency: 'UTG abre só AA/KK/QQ/AKs. Range muito narrow.',
      exploit: 'Fold mais wide contra UTG open. Não defenda KJo no BB. 3-bet só com AA/KK pra valor.',
    },
    {
      profile: 'ICM bubble',
      tendency: 'Médio stack joga apertado pra sobreviver até payjump.',
      exploit: 'Pressione médios stacks com open de qualquer posição. Eles foldam wide. Short stack você deixa morrer.',
    },
  ],
  '10-30': [
    {
      profile: 'Population pool ($10-$30)',
      tendency: 'Mistura de regs e recreativos. 3-bet light começa a aparecer, defesa de BB melhor, ICM mais respeitado.',
      exploit: 'Cold-call range mais tight (call multi-way só com mãos que jogam bem deep). 4-bet bluff começa a funcionar contra regs que 3-bet wide.',
    },
    {
      profile: 'ABC reg',
      tendency: 'Open ranges padrão, c-bet ~60% padrão, sem bluff de river. GTO simplificado.',
      exploit: 'Fold mais riveres contra eles. Bluff funciona menos. Foco em extrair valor de mãos médias.',
    },
    {
      profile: 'Recreational com bankroll',
      tendency: 'Vem do cash ou tem bankroll grande. Joga "solto" mas com noção de range — 3-beta light, defende BB.',
      exploit: 'Não trate como fish puro. Mas paga mais light que regs — value bet médio é melhor que blefe.',
    },
    {
      profile: 'Sat qualifier (alta entrada)',
      tendency: 'Quem ganhou ticket pra torneio grande. Tight perto da bubble do sat.',
      exploit: 'Open todo BTN/CO na bubble do sat — eles foldam pra preservar o ticket.',
    },
  ],
  // '30+' intencionalmente OMITIDO: pool varia muito por site/horário/turno.
  // Sugestões genéricas seriam erradas. Confia em GTO (módulos acima) + reads
  // situacionais de cada villain específico.
}

// ── Sub-components ───────────────────────────────────────────────────────────
function ProfileCard({ leakSummary, sessions, accuracies, profile }) {
  const hasProfileData = profile?.onboarded_at
  if (!leakSummary && !hasProfileData && Object.values(accuracies).every((a) => a === null)) {
    return (
      <div className={s.profileCard}>
        <div className={s.profileEmpty}>
          <div className={s.profileEmptyTitle}>Sem dados de treino ainda</div>
          <div className={s.profileEmptyHint}>
            Treine algumas mãos em qualquer aba ou faça uma análise em <strong>🔍 Analisar Leaks</strong> — este card vai preencher com seu perfil real.
          </div>
        </div>
      </div>
    )
  }

  const weakest = Object.entries(accuracies)
    .filter(([_, v]) => v !== null)
    .sort((a, b) => a[1] - b[1])[0]

  // Subtitle dinâmico baseado no profile do user (ou fallback genérico)
  const subtitle = hasProfileData
    ? `${SKILL_LABELS[profile.skill_level] || ''} · Buy-in ${BUYIN_LABELS[profile.avg_buyin] || profile.avg_buyin || '—'}`
    : 'MTT online · complete o onboarding pra calibrar exploits'

  return (
    <div className={s.profileCard}>
      <div className={s.profileHeader}>
        <div className={s.profileTitle}>Seu perfil</div>
        <div className={s.profileSubtitle}>{subtitle}</div>
      </div>

      <div className={s.profileGrid}>
        <Stat label="Open Range" value={fmtAcc(accuracies.openRange)} cls={accClass(accuracies.openRange)} />
        <Stat label="3-Bet"      value={fmtAcc(accuracies.threeBet)}  cls={accClass(accuracies.threeBet)} />
        <Stat label="C-Bet"      value={fmtAcc(accuracies.cbet)}      cls={accClass(accuracies.cbet)} />
        <Stat label="Mão completa" value={fmtAcc(accuracies.street)}  cls={accClass(accuracies.street)} />
      </div>

      {weakest && (
        <div className={s.profileWeakest}>
          <span className={s.weakestLabel}>Módulo mais fraco:</span>
          <strong>{weakest[0] === 'openRange' ? 'Open Range' : weakest[0] === 'threeBet' ? '3-Bet' : weakest[0] === 'cbet' ? 'C-Bet' : 'Mão completa'}</strong>
          <span className={s.weakestPct}> ({weakest[1]}%)</span>
        </div>
      )}

      {hasProfileData && profile.primary_goals?.length > 0 && (
        <div className={s.profileGoals}>
          <span className={s.goalsLabel}>🎯 Suas metas:</span>
          {profile.primary_goals.map((g) => (
            <span key={g} className={s.goalChip}>{GOAL_LABELS[g] || g}</span>
          ))}
        </div>
      )}

      {leakSummary && (
        <div className={s.profileLeak}>
          <div className={s.leakHeader}>📊 Última análise de leaks · {sessions[0].handIds?.length || leakSummary.handsAnalyzed || '—'} mãos</div>
          {leakSummary.topLeak && <div className={s.leakTop}>🎯 {leakSummary.topLeak}</div>}
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, cls }) {
  return (
    <div className={s.stat}>
      <div className={s.statLabel}>{label}</div>
      <div className={`${s.statValue} ${cls}`}>{value}</div>
    </div>
  )
}

function Module({ data, onGoto, accuracies }) {
  const pct = accuracies[data.accKey]
  return (
    <div className={s.module}>
      <div className={s.moduleHeader}>
        <div className={s.moduleN}>{data.n.toString().padStart(2, '0')}</div>
        <div className={s.moduleTitleWrap}>
          <div className={s.moduleTitle}>{data.title}</div>
          <div className={s.moduleWhy}>{data.why}</div>
        </div>
        {pct !== null && <div className={`${s.moduleAcc} ${accClass(pct)}`}>{fmtAcc(pct)}</div>}
      </div>
      <ul className={s.topics}>
        {data.topics.map((t, i) => <li key={i}>{t}</li>)}
      </ul>
      {data.drill && (
        <div className={s.drillRow}>
          <button className={s.drillBtn} onClick={() => onGoto(data.drill.tab)}>
            ▶ Treinar — {data.drill.label}
          </button>
          {data.drill.hint && <span className={s.drillHint}>{data.drill.hint}</span>}
        </div>
      )}
    </div>
  )
}

// ── Main ─────────────────────────────────────────────────────────────────────
const StudyGuideTab = memo(function StudyGuideTab() {
  const { session: orSession, setActiveTab } = useGameStore()
  const { sessions: leakSessions } = useLeaksStore()
  const { session: cbetSession }    = useCbetTrainerStore()
  const { session: tbSession }      = useThreeBetTrainerStore()
  const { session: stSession }      = useStreetTrainerStore()
  const { profile } = useAuth()

  const stFlat = useMemo(() => flattenStreetSession(stSession), [stSession])

  const accuracies = useMemo(() => ({
    openRange: acc(orSession.correct,   orSession.hands),
    cbet:      acc(cbetSession.correct, cbetSession.hands),
    threeBet:  acc(tbSession.correct,   tbSession.hands),
    street:    acc(stFlat.correct,      stFlat.correct + stFlat.wrong),
  }), [orSession, cbetSession, tbSession, stFlat])

  const latestLeak = leakSessions?.[0]?.summary || null

  return (
    <div className={s.root}>
      <header className={s.hero}>
        <h1 className={s.heroTitle}>📚 Guia de Estudos</h1>
        <p className={s.heroSub}>
          {profile?.onboarded_at && profile.avg_buyin
            ? <>Currículo calibrado pro seu perfil — <strong>{SKILL_LABELS[profile.skill_level] || profile.skill_level} · {BUYIN_LABELS[profile.avg_buyin] || profile.avg_buyin}</strong>. Cada módulo aponta pro trainer que treina aquela skill.</>
            : <>Currículo de <strong>MTT online — GTO + ICM</strong>. Cada módulo aponta pro trainer que treina aquela skill. Complete o <strong>onboarding</strong> pra calibrar exploits ao seu buy-in.</>
          }
        </p>
      </header>

      <ProfileCard
        leakSummary={latestLeak}
        sessions={leakSessions || []}
        accuracies={accuracies}
        profile={profile}
      />

      <section className={s.section}>
        <div className={s.sectionHeader}>
          <span className={s.sectionTitle}>🗺️ Roadmap por módulo</span>
          <span className={s.sectionHint}>Sequencial — domine 1 antes de pular pro 2</span>
        </div>
        <div className={s.modules}>
          {MODULES.map((m) => (
            <Module key={m.n} data={m} onGoto={setActiveTab} accuracies={accuracies} />
          ))}
        </div>
      </section>

      <section className={s.section}>
        <div className={s.sectionHeader}>
          <span className={s.sectionTitle}>📅 Plano diário (≈45 min)</span>
          <span className={s.sectionHint}>Roda essa rotina e em 2-3 semanas você vê salto</span>
        </div>
        <div className={s.planList}>
          {DAILY_PLAN.map((p, i) => (
            <div key={i} className={s.planItem}>
              <div className={s.planMins}>{p.mins}<span>min</span></div>
              <div className={s.planBody}>
                <div className={s.planBlock}>{p.block}</div>
                <div className={s.planText}>{p.text}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {(() => {
        const buyin = profile?.avg_buyin
        const exploits = buyin ? EXPLOITS_BY_BUYIN[buyin] : null
        const buyinLabel = buyin ? BUYIN_LABELS[buyin] : null

        // Caso 1: user não onboardou — sugere completar
        if (!profile?.onboarded_at) {
          return (
            <section className={s.section}>
              <div className={s.sectionHeader}>
                <span className={s.sectionTitle}>💰 Exploits por buy-in</span>
              </div>
              <div className={s.exploitsNotice}>
                Complete o <strong>onboarding</strong> em Minha Conta pra ver exploits calibrados pro seu buy-in.
                Até lá, foco no <strong>GTO (módulos acima)</strong> — funciona em qualquer nível.
              </div>
            </section>
          )
        }

        // Caso 2: user onboardou mas o buy-in dele não tem exploits confiáveis
        if (!exploits || exploits.length === 0) {
          return (
            <section className={s.section}>
              <div className={s.sectionHeader}>
                <span className={s.sectionTitle}>💰 Exploits por buy-in</span>
                <span className={s.sectionHint}>{buyinLabel}</span>
              </div>
              <div className={s.exploitsNotice}>
                Pra <strong>{buyinLabel}</strong> o pool varia muito por site/horário —
                generalizações seriam pouco confiáveis. <strong>Foque em GTO (módulos acima)</strong>{' '}
                + reads situacionais de cada villain específico.
              </div>
            </section>
          )
        }

        // Caso 3: tem exploits calibrados pro buy-in do user
        return (
          <section className={s.section}>
            <div className={s.sectionHeader}>
              <span className={s.sectionTitle}>💰 Exploits para {buyinLabel}</span>
              <span className={s.sectionHint}>Tendências comuns nessa faixa de pool</span>
            </div>
            <div className={s.exploitsGrid}>
              {exploits.map((e, i) => (
                <div key={i} className={s.exploitCard}>
                  <div className={s.exploitProfile}>{e.profile}</div>
                  <div className={s.exploitRow}>
                    <span className={s.exploitLabel}>Tendência:</span>
                    <span className={s.exploitText}>{e.tendency}</span>
                  </div>
                  <div className={s.exploitRow}>
                    <span className={`${s.exploitLabel} ${s.exploitLabelEx}`}>Exploit:</span>
                    <span className={s.exploitText}>{e.exploit}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )
      })()}

      <section className={s.section}>
        <div className={s.sectionHeader}>
          <span className={s.sectionTitle}>🎯 Atalhos para treinar agora</span>
        </div>
        <div className={s.quickLinks}>
          <button className={s.quickBtn} onClick={() => setActiveTab('streetTrainer')}>⚡ Treino Completo</button>
          <button className={s.quickBtn} onClick={() => setActiveTab('trainer')}>Open Range</button>
          <button className={s.quickBtn} onClick={() => setActiveTab('threeBetTrainer')}>3-Bet / Flat</button>
          <button className={s.quickBtn} onClick={() => setActiveTab('cbetTrainer')}>C-Bet Treino</button>
          <button className={s.quickBtn} onClick={() => setActiveTab('leaks')}>🔍 Analisar Leaks</button>
          <button className={s.quickBtn} onClick={() => setActiveTab('ai')}>IA Coach</button>
        </div>
      </section>

    </div>
  )
})

export default StudyGuideTab
