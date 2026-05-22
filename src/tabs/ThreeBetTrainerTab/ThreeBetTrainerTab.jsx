import { memo, useEffect } from 'react'
import useThreeBetTrainerStore from '../../store/threeBetTrainerStore'
import ThreeBetPokerTable from '../../components/ThreeBetPokerTable/ThreeBetPokerTable'
import s from './ThreeBetTrainerTab.module.css'

const ThreeBetTrainerTab = memo(function ThreeBetTrainerTab() {
  const {
    currentScenario, answered, history,
    dealNewScenario, playerAction,
  } = useThreeBetTrainerStore()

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
      <ThreeBetPokerTable
        scenario={currentScenario}
        answered={answered}
        history={history}
        onAction={playerAction}
        onDealNewScenario={dealNewScenario}
      />
    </div>
  )
})

export default ThreeBetTrainerTab
