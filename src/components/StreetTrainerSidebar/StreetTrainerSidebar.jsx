import { memo, useCallback } from 'react'
import { STREET_POSITIONS, STREET_VALID_CALLERS } from '../../store/streetTrainerStore'
import s from '../Sidebar/Sidebar.module.css'

const PHASES = [
  { value: 'early',  label: 'Early' },
  { value: 'middle', label: 'Middle' },
  { value: 'bubble', label: 'Bubble' },
  { value: 'itm',    label: 'ITM' },
  { value: 'final',  label: 'Final' },
]

const STACKS = [
  { value: '5-10',  label: '5-10bb' },
  { value: '11-20', label: '11-20bb' },
  { value: '21-40', label: '21-40bb' },
  { value: '40+',   label: '40-100bb' },
  { value: '100+',  label: '100bb+' },
]

const StreetTrainerSidebar = memo(function StreetTrainerSidebar({
  heroPos, heroPosRandom, defenderPos, defenderPosRandom,
  phase, stack, session,
  onHeroPosChange, onHeroPosRandomChange,
  onDefenderPosChange, onDefenderPosRandomChange,
  onPhaseChange, onStackChange,
  onDealNewHand, onResetSession,
}) {
  const totalCorrect   = session.flop.correct + session.turn.correct + session.river.correct
  const totalWrong     = session.flop.wrong   + session.turn.wrong   + session.river.wrong
  const totalDecisions = totalCorrect + totalWrong
  const accuracy = totalDecisions > 0 ? Math.round((totalCorrect / totalDecisions) * 100) : null

  const validCallers = STREET_VALID_CALLERS[heroPos] || ['BB']

  const handleReset = useCallback(() => {
    if (window.confirm('Zerar sessão do Treino Completo?')) onResetSession()
  }, [onResetSession])

  function streetAcc(st) {
    const c = session[st].correct, w = session[st].wrong
    const total = c + w
    return total > 0 ? Math.round((c / total) * 100) : null
  }

  function accColor(pct) {
    if (pct === null) return ''
    if (pct >= 70) return s.green
    if (pct < 50)  return s.red
    return ''
  }

  return (
    <aside className={s.sidebar}>

      {/* ── POSIÇÃO DO HERO ── */}
      <div className={s.controlGroup}>
        <div className={s.label}>Sua posição (Hero)</div>
        <div className={s.pills}>
          {STREET_POSITIONS.map((pos) => (
            <button
              key={pos}
              className={`${s.pill} ${!heroPosRandom && heroPos === pos ? s.active : ''}`}
              onClick={() => onHeroPosChange(pos)}
            >
              {pos}
            </button>
          ))}
          <button
            className={`${s.pill} ${s.pillRand} ${heroPosRandom ? s.activeRand : ''}`}
            onClick={() => onHeroPosRandomChange(!heroPosRandom)}
            title="Posição sorteada a cada nova mão"
          >
            🎲 Rand
          </button>
        </div>
      </div>

      {/* ── POSIÇÃO DO DEFENSOR ── */}
      <div className={s.controlGroup}>
        <div className={s.label}>Defensor (quem chama)</div>
        <div className={s.pills}>
          {validCallers.map((pos) => (
            <button
              key={pos}
              className={`${s.pill} ${!defenderPosRandom && defenderPos === pos ? s.active : ''}`}
              onClick={() => onDefenderPosChange(pos)}
            >
              {pos}
            </button>
          ))}
          <button
            className={`${s.pill} ${s.pillRand} ${defenderPosRandom ? s.activeRand : ''}`}
            onClick={() => onDefenderPosRandomChange(!defenderPosRandom)}
            title="Defensor sorteado a cada nova mão"
          >
            🎲 Rand
          </button>
        </div>
      </div>

      {/* ── FASE ── */}
      <div className={s.controlGroup}>
        <div className={s.label}>Fase do torneio</div>
        <div className={s.pills}>
          {PHASES.map(({ value, label }) => (
            <button
              key={value}
              className={`${s.pill} ${phase === value ? s.active : ''}`}
              onClick={() => onPhaseChange(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ── STACK ── */}
      <div className={s.controlGroup}>
        <div className={s.label}>Stack (em BB)</div>
        <div className={s.pills}>
          {STACKS.map(({ value, label }) => (
            <button
              key={value}
              className={`${s.pill} ${stack === value ? s.active : ''}`}
              onClick={() => onStackChange(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className={s.divider} />

      {/* ── COMO FUNCIONA ── */}
      <div className={s.sectionHeader}>Como funciona</div>
      <div className={s.infoBlock}>
        <div className={s.infoLine}>Pré-flop: cartas do range correto</div>
        <div className={s.infoLine}>↳ defensor entra com range GTO</div>
        <div className={s.infoLine}>1. Decida c-bet/check no flop</div>
        <div className={s.infoLine}>2. Decida apostar/checar turn</div>
        <div className={s.infoLine}>3. Decida apostar/checar river</div>
        <div className={s.infoLine} style={{ color: 'var(--red)', marginTop: 4 }}>
          Erro → nova mão automaticamente
        </div>
      </div>

      <div className={s.divider} />

      {/* ── SESSÃO GERAL ── */}
      <div className={s.sectionHeader}>Sessão atual</div>
      <div className={s.stats}>
        <div className={s.statRow}>
          <span>Mãos jogadas</span>
          <span className={s.statVal}>{session.hands}</span>
        </div>
        <div className={s.statRow}>
          <span>Decisões certas</span>
          <span className={`${s.statVal} ${s.green}`}>{totalCorrect}</span>
        </div>
        <div className={s.statRow}>
          <span>Decisões erradas</span>
          <span className={`${s.statVal} ${s.red}`}>{totalWrong}</span>
        </div>
        <div className={s.statRow}>
          <span>Precisão geral</span>
          <span className={`${s.statVal} ${accColor(accuracy)}`}>
            {accuracy !== null ? `${accuracy}%` : '—'}
          </span>
        </div>
      </div>

      {/* ── PRECISÃO POR STREET ── */}
      <div className={s.sectionHeader} style={{ marginTop: 8 }}>Precisão por street</div>
      <div className={s.stats}>
        {['flop', 'turn', 'river'].map((st) => {
          const pct = streetAcc(st)
          return (
            <div key={st} className={s.statRow}>
              <span style={{ textTransform: 'capitalize' }}>{st}</span>
              <span className={`${s.statVal} ${accColor(pct)}`}>
                {pct !== null ? `${pct}%` : '—'}
                <span style={{ color: 'var(--text3)', fontWeight: 400, marginLeft: 4 }}>
                  ({session[st].correct}/{session[st].correct + session[st].wrong})
                </span>
              </span>
            </div>
          )
        })}
      </div>

      <div className={s.divider} />

      <button className={`${s.btn} ${s.primary}`} onClick={onDealNewHand}>
        ▶ Nova Mão
      </button>
      <button className={`${s.btn} ${s.danger}`} onClick={handleReset}>
        ↺ Zerar sessão
      </button>

    </aside>
  )
})

export default StreetTrainerSidebar
