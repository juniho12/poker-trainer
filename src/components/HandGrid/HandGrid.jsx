import { memo, useMemo, useState, useCallback } from 'react'
import { RANKS, getRangeData, normalizeStack } from '../../data/ranges'
import { get3BetRangeData } from '../../data/threeBetRanges'
import { PHASE_LABELS } from '../../utils/poker'
import s from './HandGrid.module.css'

const HandCell = memo(function HandCell({ label, action, freqs, isSelected, onClick }) {
  const pushFreq  = freqs?.push  || 0
  const raiseFreq = freqs?.raise || 0
  const limpFreq  = freqs?.limp  || 0

  const isPushRaiseMixed = pushFreq > 0 && raiseFreq > 0
  const isRaiseLimpMixed = raiseFreq > 0 && limpFreq > 0 && !isPushRaiseMixed

  let mixedStyle
  let tooltip = label
  let cellContent = label

  if (isPushRaiseMixed) {
    mixedStyle = {
      background: `linear-gradient(to right,
        rgba(168,85,247,0.45) ${pushFreq * 100}%,
        rgba(34,197,94,0.18) ${pushFreq * 100}%)`,
      borderColor: 'rgba(168,85,247,0.55)',
      color: '#c084fc',
    }
    tooltip = `${label} — Push ${Math.round(pushFreq * 100)}% / Raise ${Math.round(raiseFreq * 100)}%`
    cellContent = <span className={s.freqText}>{Math.round(pushFreq * 100)}%</span>
  } else if (isRaiseLimpMixed) {
    const rPct = Math.round(raiseFreq / (raiseFreq + limpFreq) * 100)
    mixedStyle = {
      background: `linear-gradient(to right,
        rgba(34,197,94,0.25) ${rPct}%,
        rgba(234,179,8,0.18) ${rPct}%)`,
      borderColor: 'rgba(34,197,94,0.4)',
      color: 'rgba(34,197,94,0.85)',
    }
    tooltip = `${label} — Raise ${rPct}% / Limp ${100 - rPct}%`
    cellContent = <span className={s.freqText}>{rPct}%R</span>
  }

  return (
    <div
      className={`${s.cell} ${mixedStyle ? '' : s[action]} ${isSelected ? s.selected : ''}`}
      style={mixedStyle}
      title={tooltip}
      onClick={onClick}
    >
      {cellContent}
    </div>
  )
})

// '3bet' action from get3BetRangeData maps to 'raise' CSS class (green)
function normalizeAction(action) {
  return action === '3bet' ? 'raise' : action
}

const HandGrid = memo(function HandGrid({ phase, position, stack, tableSize = 7, selectedHand, scenario, raiserPos = null }) {
  const [highlighted, setHighlighted] = useState(null)
  const isVsRaise  = scenario === 'vsRaise'
  const isBlindWar = scenario === 'blindWar'
  // BB no blind war usa grid de 3-bet com raiser=SB; SB usa grid de open
  const isBBvsRaise = isBlindWar && position === 'BB'
  const useVsRaiseGrid = isVsRaise || isBBvsRaise
  const effectiveRaiser = isBBvsRaise ? 'SB' : raiserPos

  const normStack = normalizeStack(stack)

  const grid = useMemo(
    () => useVsRaiseGrid
      ? get3BetRangeData(phase, position, normStack, tableSize, effectiveRaiser)
      : getRangeData(phase, position, normStack, tableSize),
    [phase, position, normStack, tableSize, useVsRaiseGrid, effectiveRaiser]
  )

  const { cells, playablePct } = useMemo(() => {
    const list = []
    let playable = 0
    RANKS.forEach((_, i) =>
      RANKS.forEach((_, j) => {
        const data = grid[`${i},${j}`]
        const action = normalizeAction(data?.action || 'fold')
        if (action !== 'fold') playable++
        list.push({ key: `${i},${j}`, label: data?.label || '', action, freqs: data?.freqs })
      })
    )
    return { cells: list, playablePct: Math.round((playable / 169) * 100) }
  }, [grid])

  const handleClick = useCallback((label) => {
    setHighlighted((prev) => (prev === label ? null : label))
  }, [])

  const phaseLabel = PHASE_LABELS[phase] || phase

  return (
    <div className={s.section}>
      <div className={s.gridHeader}>
        <div className={s.title}>
          {isVsRaise
            ? `VS ${raiserPos || 'RAISE'}`
            : isBBvsRaise
              ? 'BLIND WAR — BB vs SB'
              : isBlindWar
                ? 'BLIND WAR — SB vs BB'
                : 'RANGE'
          } — {position} · {phaseLabel} · {normStack}bb — {playablePct}% hands
        </div>
        <div className={s.hint}>Clique em uma mão para detalhes</div>
      </div>

      <div className={s.grid}>
        {cells.map(({ key, label, action, freqs }) => (
          <HandCell
            key={key}
            label={label}
            action={action}
            freqs={freqs}
            isSelected={label !== '' && (label === selectedHand || label === highlighted)}
            onClick={() => handleClick(label)}
          />
        ))}
      </div>

      <div className={s.legend}>
        <div className={s.legendItem}><div className={`${s.dot} ${s.dotPush}`} />All-in/Push</div>
        <div className={s.legendItem}><div className={`${s.dot} ${s.dotRaise}`} />
          {useVsRaiseGrid ? '3-Bet' : 'Open Raise/Steal'}
        </div>
        {!useVsRaiseGrid && <div className={s.legendItem}><div className={`${s.dot} ${s.dotLimp}`} />Limp</div>}
        <div className={s.legendItem}><div className={`${s.dot} ${s.dotCall}`} />
          {useVsRaiseGrid ? 'Call' : 'Call/Flat'}
        </div>
        <div className={s.legendItem}><div className={`${s.dot} ${s.dotFold}`} />Fold</div>
      </div>
    </div>
  )
})

export default HandGrid
