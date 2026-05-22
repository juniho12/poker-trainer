import { memo } from 'react'
import { RED_SUITS, PHASE_LABELS, STACK_LABELS } from '../../utils/poker'
import s from './CurrentHandCard.module.css'

const CurrentHandCard = memo(function CurrentHandCard({
  currentHand, position, phase, stack, tournamentType, answered, onAction,
}) {
  if (!currentHand) {
    return (
      <div className={s.card}>
        <div className={s.empty}>
          Clique em <strong>Nova Mão</strong> para iniciar o treino
        </div>
      </div>
    )
  }

  const { c1, c2, handKey } = currentHand
  const showPush = stack === '5-10' || stack === '11-20'
  const stackLabel = STACK_LABELS[stack] || stack
  const phaseLabel = PHASE_LABELS[phase] || phase

  return (
    <div className={s.card}>
      <div className={s.display}>
        <div className={s.cards}>
          <div className={`${s.playingCard} ${RED_SUITS.includes(c1.s) ? s.red : s.black}`}>
            <div className={s.rank}>{c1.r}</div>
            <div className={s.suit}>{c1.s}</div>
          </div>
          <div className={`${s.playingCard} ${s.offset} ${RED_SUITS.includes(c2.s) ? s.red : s.black}`}>
            <div className={s.rank}>{c2.r}</div>
            <div className={s.suit}>{c2.s}</div>
          </div>
        </div>
        <div className={s.info}>
          <div className={s.handName}>{handKey}</div>
          <div className={s.context}>
            {position} · {phaseLabel} · Stack ~{stackLabel}
            {tournamentType === 'bounty' && (
              <><br /><span className={s.bounty}>🎯 Torneio Bounty ativo</span></>
            )}
          </div>
        </div>
      </div>

      <div className={s.actions}>
        <button
          className={`${s.actionBtn} ${s.fold}`}
          onClick={() => onAction('fold')}
          disabled={answered}
        >
          FOLD
        </button>
        <button
          className={`${s.actionBtn} ${s.call}`}
          onClick={() => onAction('call')}
          disabled={answered}
        >
          LIMP/CALL
        </button>
        <button
          className={`${s.actionBtn} ${s.raise}`}
          onClick={() => onAction('raise')}
          disabled={answered}
        >
          OPEN RAISE
        </button>
        {showPush && (
          <button
            className={`${s.actionBtn} ${s.push}`}
            onClick={() => onAction('push')}
            disabled={answered}
          >
            ALL-IN PUSH
          </button>
        )}
      </div>
    </div>
  )
})

export default CurrentHandCard
