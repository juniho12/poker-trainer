import { memo, useCallback } from 'react'
import { ICM_LEVELS, ICM_NOTES } from '../../utils/poker'
import { POSITIONS_BY_SIZE } from '../../data/tableConfig'
import s from './Sidebar.module.css'
const STACKS = [
  { value: '5-10',  label: '5-10bb' },
  { value: '11-20', label: '11-20bb' },
  { value: '21-40', label: '21-40bb' },
  { value: '40+',   label: '40-100bb' },
  { value: '100+',  label: '100bb+' },
]

const Sidebar = memo(function Sidebar({
  tableSize,
  tournamentType, phase, position, stack, session, scenario,
  positionRandom, stackRandom,
  onTableSizeChange,
  onTournamentChange, onPhaseChange, onPositionChange, onStackChange,
  onScenarioChange, onSetPositionRandom, onSetStackRandom,
  onDealNewHand, onAIAnalyze, onResetSession,
}) {
  const allPositions = POSITIONS_BY_SIZE[tableSize] || POSITIONS_BY_SIZE[7]
  // BB não tem open range; blindWar restringe a SB e BB
  const POSITIONS = scenario === 'open'
    ? allPositions.filter(p => p !== 'BB')
    : scenario === 'blindWar'
      ? ['SB', 'BB']
      : allPositions
  const icm = ICM_LEVELS[phase] || ICM_LEVELS.early
  const icmNote = ICM_NOTES[phase] || ''
  const accuracy = session.hands ? Math.round((session.correct / session.hands) * 100) : null

  const handleReset = useCallback(() => {
    if (window.confirm('Zerar sessão?')) onResetSession()
  }, [onResetSession])

  return (
    <aside className={s.sidebar}>

      {/* ── TAMANHO DA MESA ── */}
      <div className={s.controlGroup}>
        <div className={s.label}>Mesa</div>
        <div className={s.pills}>
          {[6, 7, 8, 9].map((n) => (
            <button
              key={n}
              className={`${s.pill} ${tableSize === n ? s.active : ''}`}
              onClick={() => onTableSizeChange(n)}
            >
              {n}-max
            </button>
          ))}
        </div>
      </div>

      {/* ── CENÁRIO ── */}
      <div className={s.controlGroup}>
        <div className={s.label}>Cenário</div>
        <div className={s.pills}>
          <button
            className={`${s.pill} ${scenario === 'open' ? s.active : ''}`}
            onClick={() => onScenarioChange('open')}
          >
            Open Range
          </button>
          <button
            className={`${s.pill} ${scenario === 'vsRaise' ? s.activeBlue : ''}`}
            onClick={() => onScenarioChange('vsRaise')}
          >
            vs Raise (3-Bet)
          </button>
          <button
            className={`${s.pill} ${scenario === 'blindWar' ? s.activeOrange : ''}`}
            onClick={() => onScenarioChange('blindWar')}
          >
            Blind War (SB vs BB)
          </button>
        </div>
      </div>

      {/* ── TIPO DE TORNEIO ── */}
      <div className={s.controlGroup}>
        <div className={s.label}>Tipo de torneio</div>
        <div className={s.pills}>
          {['regular', 'bounty'].map((t) => (
            <button
              key={t}
              className={`${s.pill} ${tournamentType === t ? s.active : ''}`}
              onClick={() => onTournamentChange(t)}
            >
              {t === 'regular' ? 'Regular' : 'Bounty / PKO'}
            </button>
          ))}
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
          <option value="hu">Heads-Up</option>
        </select>
      </div>

      {/* ── POSIÇÃO ── */}
      <div className={s.controlGroup}>
        <div className={s.label}>Posição</div>
        <div className={s.pills}>
          {POSITIONS.map((pos) => (
            <button
              key={pos}
              className={`${s.pill} ${!positionRandom && position === pos ? s.active : ''}`}
              onClick={() => onPositionChange(pos)}
            >
              {pos}
            </button>
          ))}
          <button
            className={`${s.pill} ${s.pillRand} ${positionRandom ? s.activeRand : ''}`}
            onClick={() => onSetPositionRandom(!positionRandom)}
            title="A posição será sorteada a cada nova mão"
          >
            🎲 Rand
          </button>
        </div>
      </div>

      {/* ── STACK ── */}
      <div className={s.controlGroup}>
        <div className={s.label}>Stack (em BB)</div>
        <div className={s.pills}>
          {STACKS.map(({ value, label }) => (
            <button
              key={value}
              className={`${s.pill} ${!stackRandom && stack === value ? s.active : ''}`}
              onClick={() => onStackChange(value)}
            >
              {label}
            </button>
          ))}
          <button
            className={`${s.pill} ${s.pillRand} ${stackRandom ? s.activeRand : ''}`}
            onClick={() => onSetStackRandom(!stackRandom)}
            title="O stack será sorteado a cada nova mão"
          >
            🎲 Rand
          </button>
        </div>
      </div>

      <div className={s.divider} />

      {/* ── ICM ── */}
      <div className={s.sectionHeader}>Pressão ICM</div>
      <div className={s.icmBar}>
        <div className={s.icmLabel}>ICM</div>
        <div className={s.icmTrack}>
          <div className={s.icmFill} style={{ width: `${icm.pct}%`, background: icm.color }} />
        </div>
        <div className={s.icmVal} style={{ color: icm.color }}>{icm.label}</div>
      </div>
      <div className={s.icmNote}>{icmNote}</div>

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

      <button className={`${s.btn} ${s.primary}`} onClick={onDealNewHand}>▶ Nova mão</button>
      <button className={`${s.btn} ${s.ai}`} onClick={onAIAnalyze}>✦ Analisar com IA</button>
      <button className={`${s.btn} ${s.danger}`} onClick={handleReset}>↺ Zerar sessão</button>
    </aside>
  )
})

export default Sidebar
