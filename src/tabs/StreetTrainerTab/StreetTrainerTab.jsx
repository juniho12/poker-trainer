import { useEffect } from 'react'
import useStreetTrainerStore from '../../store/streetTrainerStore'
import StreetPokerTable from '../../components/StreetPokerTable/StreetPokerTable'
import s from './StreetTrainerTab.module.css'

export default function StreetTrainerTab() {
  const {
    street, holeCards, board, handKey,
    heroPos, callerPos, ipOop, sprLabel,
    phase, stack, answered, feedback,
    foldedPositions,
    dealNewHand, submitAction, advanceStreet,
  } = useStreetTrainerStore()

  useEffect(() => {
    if (!answered || !feedback) return

    if (feedback.isCorrect) {
      const handsComplete = street === 'river' || street === 'complete'
      const fn = handsComplete ? dealNewHand : advanceStreet
      const t = setTimeout(fn, 900)
      return () => clearTimeout(t)
    } else {
      const t = setTimeout(dealNewHand, 4000)
      return () => clearTimeout(t)
    }
  }, [answered]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={s.tab}>
      <StreetPokerTable
        street={street}
        holeCards={holeCards}
        board={board}
        handKey={handKey}
        heroPos={heroPos}
        callerPos={callerPos}
        ipOop={ipOop}
        sprLabel={sprLabel}
        phase={phase}
        stack={stack}
        answered={answered}
        feedback={feedback}
        foldedPositions={foldedPositions}
        onAction={submitAction}
        onNewHand={dealNewHand}
      />
    </div>
  )
}
