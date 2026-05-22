import { memo, useEffect } from 'react'
import PokerTable from '../../components/PokerTable/PokerTable'
import FeedbackCard from '../../components/FeedbackCard/FeedbackCard'
import AIPanel from '../../components/AIPanel/AIPanel'
import HandGrid from '../../components/HandGrid/HandGrid'
import s from './TrainerTab.module.css'

const DRILL_TOTAL = 10

const TrainerTab = memo(function TrainerTab({
  currentHand, position, phase, stack, tableSize = 7, tournamentType, scenario, answered, history,
  onAction, onDealNewHand,
  drillMode, onDrillEnd,
  aiLoading, aiResult, aiError,
}) {
  const lastEntry = history[history.length - 1]
  const isCorrect = lastEntry?.isCorrect
  const drillCompleted = drillMode?.completed === true

  // Acerto → avança automaticamente, a não ser que o drill acabou
  useEffect(() => {
    if (!answered || !isCorrect) return
    if (drillCompleted) return
    const timer = setTimeout(onDealNewHand, 600)
    return () => clearTimeout(timer)
  }, [answered, isCorrect, onDealNewHand, drillCompleted])

  const handsPlayed = drillMode?.active
    ? DRILL_TOTAL - (drillMode.handsLeft ?? DRILL_TOTAL)
    : null

  return (
    <div className={s.root}>

      {/* Banner de progresso do drill */}
      {drillMode?.active && !drillCompleted && (
        <div className={s.drillBanner}>
          <div className={s.drillBannerLeft}>
            <span className={s.drillBannerTitle}>{drillMode.title || 'Drill'}</span>
            <span className={s.drillBannerSub}>Mão {Math.min(handsPlayed + 1, DRILL_TOTAL)} de {DRILL_TOTAL}</span>
          </div>
          <div className={s.drillProgressTrack}>
            {Array.from({ length: DRILL_TOTAL }).map((_, i) => {
              const entry = history[history.length - handsPlayed + i - (DRILL_TOTAL - handsPlayed)]
              const done = i < handsPlayed
              const correct = done && history.slice(-(handsPlayed))[i]?.isCorrect
              return (
                <div
                  key={i}
                  className={`${s.drillDot} ${done ? (correct ? s.dotCorrect : s.dotWrong) : s.dotPending}`}
                />
              )
            })}
          </div>
        </div>
      )}

      {/* Mesa visual — oculta quando drill conclui */}
      {!drillCompleted && (
        <PokerTable
          currentHand={currentHand}
          position={position}
          phase={phase}
          stack={stack}
          tableSize={tableSize}
          tournamentType={tournamentType}
          scenario={scenario}
          answered={answered}
          onAction={onAction}
          onDealNewHand={onDealNewHand}
        />
      )}

      {/* Feedback quando errar */}
      {answered && lastEntry && !isCorrect && !drillCompleted && (
        <div className={s.feedbackWrapper}>
          <FeedbackCard
            lastEntry={lastEntry}
            currentHand={currentHand}
            position={position}
            phase={phase}
            stack={stack}
            scenario={scenario}
          />
          <button className={s.nextHandBtn} onClick={onDealNewHand}>
            ▶ Nova Mão
          </button>
        </div>
      )}

      {/* Overlay de conclusão do drill */}
      {drillCompleted && (
        <div className={s.drillComplete}>
          <div className={s.drillCompleteIcon}>
            {drillMode.correct >= 7 ? '✓' : drillMode.correct >= 5 ? '~' : '✗'}
          </div>
          <div className={s.drillCompleteTitle}>Drill concluído!</div>
          <div className={s.drillCompleteLabel}>{drillMode.title}</div>
          <div className={s.drillScore}>
            <span className={drillMode.correct >= 7 ? s.scoreGreen : drillMode.correct >= 5 ? s.scoreYellow : s.scoreRed}>
              {drillMode.correct}
            </span>
            <span className={s.scoreSlash}>/</span>
            <span>{DRILL_TOTAL}</span>
            <span className={s.scoreLabel}> corretas</span>
          </div>
          <div className={s.drillScoreBar}>
            <div
              className={s.drillScoreBarFill}
              style={{
                width: `${(drillMode.correct / DRILL_TOTAL) * 100}%`,
                background: drillMode.correct >= 7 ? 'var(--green)' : drillMode.correct >= 5 ? 'var(--yellow)' : 'var(--red)',
              }}
            />
          </div>
          <button className={s.drillBackBtn} onClick={onDrillEnd}>
            ← Ver Leaks
          </button>
        </div>
      )}

      {/* Análise da IA (só exibe fora do drill) */}
      {!drillMode?.active && (
        <AIPanel
          title="✦ IA Coach — Análise em tempo real"
          loading={aiLoading}
          result={aiResult}
          error={aiError}
        />
      )}

      {/* Grid de range */}
      <HandGrid
        phase={phase}
        position={position}
        stack={stack}
        tableSize={tableSize}
        selectedHand={currentHand?.handKey}
        scenario={scenario}
        raiserPos={currentHand?.raiserPos ?? null}
      />
    </div>
  )
})

export default TrainerTab
