import { memo } from 'react'
import { getEVInfo } from '../../utils/poker'
import { get3BetEVInfo } from '../../data/threeBetRanges'
import s from './FeedbackCard.module.css'

const ACTION_LABELS = {
  fold:  'Fold',
  call:  'Call',
  raise: 'Open Raise / Steal',
  push:  'All-in Push',
  '3bet': '3-Bet',
  limp:  'Limp',
}

const FeedbackCard = memo(function FeedbackCard({ lastEntry, currentHand, position, phase, stack, scenario }) {
  if (!lastEntry || !currentHand) return null

  const { played, correct, isCorrect } = lastEntry
  // blindWar: BB usa EV de 3-bet (defesa vs SB); SB usa EV de open
  const isBBvsRaise = scenario === 'blindWar' && position === 'BB'
  const ev = (scenario === 'vsRaise' || isBBvsRaise)
    ? get3BetEVInfo(currentHand.handKey, position, phase, stack, correct)
    : getEVInfo(currentHand.handKey, position, phase, stack, correct)

  return (
    <div className={`${s.card} ${isCorrect ? s.correct : s.wrong}`}>
      <div className={s.header}>
        {isCorrect ? '✓ CORRETO' : '✗ INCORRETO'}
        <span className={s.subheader}>
          Sua ação: <strong>{ACTION_LABELS[played] ?? played}</strong> · Ação correta:{' '}
          <strong>{ACTION_LABELS[correct] ?? correct}</strong>
        </span>
      </div>
      <div className={s.text}>{ev.explanation}</div>
      <div className={s.evBar}>
        📊 {ev.ev} &nbsp;|&nbsp; ICM: {ev.icm} &nbsp;|&nbsp; {ev.rangePos}
      </div>
    </div>
  )
})

export default FeedbackCard
