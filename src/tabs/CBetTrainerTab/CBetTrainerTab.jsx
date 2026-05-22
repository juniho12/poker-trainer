import { memo, useEffect } from 'react'
import useCbetTrainerStore from '../../store/cbetTrainerStore'
import CbetPokerTable from '../../components/CbetPokerTable/CbetPokerTable'
import s from './CBetTrainerTab.module.css'

const CBetTrainerTab = memo(function CBetTrainerTab() {
  const {
    currentScenario, answered, history,
    dealNewScenario, playerAction,
  } = useCbetTrainerStore()

  const lastEntry = history[history.length - 1]
  const isCorrect = lastEntry?.isCorrect

  // Auto-advance on correct answer
  useEffect(() => {
    if (!answered || !isCorrect) return
    const t = setTimeout(dealNewScenario, 700)
    return () => clearTimeout(t)
  }, [answered, isCorrect, dealNewScenario])

  return (
    <div className={s.root}>
      <CbetPokerTable
        scenario={currentScenario}
        answered={answered}
        history={history}
        onAction={playerAction}
        onDealNewScenario={dealNewScenario}
      />
    </div>
  )
})

export default CBetTrainerTab
