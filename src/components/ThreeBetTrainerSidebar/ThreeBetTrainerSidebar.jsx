import { memo, useCallback } from 'react'
import { HERO_POSITIONS, VALID_RAISERS } from '../../store/threeBetTrainerStore'
import s from '../Sidebar/Sidebar.module.css'

const STACKS = [
  { value: '5-10',  label: '5-10bb' },
  { value: '11-20', label: '11-20bb' },
  { value: '21-40', label: '21-40bb' },
  { value: '40+',   label: '40-100bb' },
  { value: '100+',  label: '100bb+' },
]

const ThreeBetTrainerSidebar = memo(function ThreeBetTrainerSidebar({
  heroPos, raiserPos, phase, stack, session,
  heroPosRandom, raiserPosRandom,
  onHeroPosChange, onRaiserPosChange, onPhaseChange, onStackChange,
  onSetHeroPosRandom, onSetRaiserPosRandom,
  onDealNewScenario, onResetSession,
}) {
  const raiserOptions = VALID_RAISERS[heroPos] || ['UTG']
  const accuracy = session.hands ? Math.round((session.correct / session.hands) * 100) : null

  const handleReset = useCallback(() => {
    if (window.confirm('Zerar sessão do 3-Bet Treino?')) onResetSession()
  }, [onResetSession])

  return (
    <aside className={s.sidebar}>

      {/* ── POSIÇÃO DO HERO ── */}
      <div className={s.controlGroup}>
        <div className={s.labelRow}>
          <div className={s.label}>Sua posição (Hero)</div>
        </div>
        <div className={s.pills}>
          {HERO_POSITIONS.map((pos) => (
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
            onClick={() => onSetHeroPosRandom(!heroPosRandom)}
            title="A posição do hero será sorteada a cada nova mão"
          >
            🎲 Rand
          </button>
        </div>
      </div>

      {/* ── RAISER ── */}
      <div className={s.controlGroup}>
        <div className={s.labelRow}>
          <div className={s.label}>Quem abriu (Raiser)</div>
        </div>
        <div className={s.pills}>
          {raiserOptions.map((pos) => (
            <button
              key={pos}
              className={`${s.pill} ${!raiserPosRandom && raiserPos === pos ? s.active : ''}`}
              onClick={() => onRaiserPosChange(pos)}
            >
              {pos}
            </button>
          ))}
          <button
            className={`${s.pill} ${s.pillRand} ${raiserPosRandom ? s.activeRand : ''}`}
            onClick={() => onSetRaiserPosRandom(!raiserPosRandom)}
            title="O raiser será sorteado a cada nova mão"
          >
            🎲 Rand
          </button>
        </div>
      </div>

      {/* ── FASE ── */}
      <div className={s.controlGroup}>
        <div className={s.label}>Fase do torneio</div>
        <select className={s.select} value={phase} onChange={(e) => onPhaseChange(e.target.value)}>
          <option value="early">Início (Early)</option>
          <option value="middle">Médio (Middle)</option>
          <option value="bubble">Bolha (Bubble)</option>
          <option value="itm">No dinheiro (ITM)</option>
          <option value="final">Mesa final</option>
        </select>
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

      {/* ── SESSÃO ── */}
      <div className={s.sectionHeader}>Sessão atual</div>
      <div className={s.stats}>
        <div className={s.statRow}>
          <span>Mãos jogadas</span>
          <span className={s.statVal}>{session.hands}</span>
        </div>
        <div className={s.statRow}>
          <span>Corretas</span>
          <span className={`${s.statVal} ${s.green}`}>{session.correct}</span>
        </div>
        <div className={s.statRow}>
          <span>Erradas</span>
          <span className={`${s.statVal} ${s.red}`}>{session.wrong}</span>
        </div>
        <div className={s.statRow}>
          <span>Precisão</span>
          <span className={`${s.statVal} ${accuracy !== null && accuracy >= 70 ? s.green : accuracy !== null && accuracy < 50 ? s.red : ''}`}>
            {accuracy !== null ? `${accuracy}%` : '—'}
          </span>
        </div>
      </div>

      <div className={s.divider} />

      <button className={`${s.btn} ${s.primary}`} onClick={onDealNewScenario}>
        ▶ Nova mão
      </button>
      <button className={`${s.btn} ${s.danger}`} onClick={handleReset}>
        ↺ Zerar sessão
      </button>

    </aside>
  )
})

export default ThreeBetTrainerSidebar
