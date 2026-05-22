import { memo, useMemo } from 'react'
import { computeSeatingAngles } from '../../data/tableConfig'
import HandGrid from '../HandGrid/HandGrid'
import s from './ThreeBetPokerTable.module.css'

const POSITIONS = ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB']
const RED_SUITS = new Set(['♥', '♦'])

const HERO_BB_MAP  = { '5-10': 7, '11-20': 15, '21-40': 30, '40+': 50, '100+': 110 }
const PHASE_OPP_BB = { early: 90, middle: 48, bubble: 28, itm: 42, final: 36 }
const OPP_DELTA    = { UTG: -10, 'UTG+1': 8, MP: -5, HJ: 6, CO: 12, BTN: 0, SB: -20, BB: 5 }

const ACTION_LABEL_PT = {
  fold:   'FOLD',
  call:   'CALL',
  '3bet': '3-BET',
  push:   'PUSH (ALL-IN)',
}

function toXY(angleDeg, rx = 42, ry = 33, cx = 50, cy = 48) {
  const rad = (angleDeg * Math.PI) / 180
  return { left: `${cx + rx * Math.cos(rad)}%`, top: `${cy - ry * Math.sin(rad)}%` }
}

function HeroCard({ card }) {
  return (
    <div className={`${s.card} ${RED_SUITS.has(card.s) ? s.red : s.black}`}>
      <span className={s.cardRank}>{card.r}</span>
      <span className={s.cardSuit}>{card.s}</span>
    </div>
  )
}

function CardBack() {
  return <div className={s.cardBack} />
}

function BlindChip({ type, angle }) {
  const pos = toXY(angle, 30, 22)
  return (
    <div
      className={`${s.blindChip} ${type === 'SB' ? s.sbChip : s.bbChip}`}
      style={{ left: pos.left, top: pos.top }}
    >
      {type}
    </div>
  )
}

function Seat({ pos, angle, isHero, isRaiser, isFolded, bbStack, holeCards }) {
  const xy = toXY(angle)
  const badgeClass = isHero ? s.seatBadgeHero : isRaiser ? s.seatBadgeRaiser : ''

  return (
    <div
      className={`${s.seat} ${isHero ? s.seatHero : ''} ${isFolded ? s.seatFolded : ''}`}
      style={{ left: xy.left, top: xy.top }}
    >
      {pos === 'BTN' && <div className={s.dealerBtn}>D</div>}

      <div className={s.seatCards}>
        {isHero ? (
          holeCards ? (
            <>
              <HeroCard card={holeCards[0]} />
              <HeroCard card={holeCards[1]} />
            </>
          ) : (
            <>
              <div className={`${s.card} ${s.cardPlaceholder}`}>?</div>
              <div className={`${s.card} ${s.cardPlaceholder}`}>?</div>
            </>
          )
        ) : isFolded ? (
          <div className={s.foldedCards}>✕</div>
        ) : (
          <>
            <CardBack />
            <CardBack />
          </>
        )}
      </div>

      <div className={`${s.seatBadge} ${badgeClass}`}>
        <span className={s.badgePos}>{pos}</span>
        {!isFolded && (
          <>
            <span className={s.badgeSep}>·</span>
            <span className={s.badgeStack}>{bbStack}bb</span>
          </>
        )}
        {isFolded && <span className={s.badgeFolded}>FOLD</span>}
      </div>

      {isRaiser && <div className={s.raiseBadge}>↑ RAISE</div>}
    </div>
  )
}

const ThreeBetPokerTable = memo(function ThreeBetPokerTable({
  scenario, answered, history, onAction, onDealNewScenario,
}) {
  const angles = useMemo(
    () => computeSeatingAngles(POSITIONS, scenario?.heroPos || 'BB'),
    [scenario?.heroPos]
  )

  const lastEntry = history?.[history.length - 1]
  const isCorrect = lastEntry?.isCorrect

  const heroStack = HERO_BB_MAP[scenario?.stack] || 30
  const oppBase   = PHASE_OPP_BB[scenario?.phase] || 50

  const oppStacks = useMemo(() => {
    const r = {}
    POSITIONS.forEach((p) => { r[p] = Math.max(8, oppBase + (OPP_DELTA[p] || 0)) })
    return r
  }, [oppBase])

  return (
    <div className={s.wrapper}>

      <div className={s.tableOuter}>
        <div className={s.tableFelt}>

          <div className={s.tableCenter}>
            <div className={s.phaseBadge}>{scenario?.phase?.toUpperCase() || 'EARLY'}</div>
            {scenario ? (
              <>
                <div className={s.spotBadge}>
                  {scenario.raiserPos} abriu · você está em {scenario.heroPos}
                </div>
                <div className={s.handBadge}>{scenario.handKey}</div>
              </>
            ) : (
              <div className={s.spotBadge}>aguardando mão...</div>
            )}
          </div>

          {angles.SB !== undefined && <BlindChip type="SB" angle={angles.SB} />}
          {angles.BB !== undefined && <BlindChip type="BB" angle={angles.BB} />}

          {POSITIONS.map((pos) => {
            const isHero   = pos === scenario?.heroPos
            const isRaiser = pos === scenario?.raiserPos
            const isFolded = !isHero && !isRaiser
            return (
              <Seat
                key={pos}
                pos={pos}
                angle={angles[pos] ?? 0}
                isHero={isHero}
                isRaiser={isRaiser}
                isFolded={isFolded}
                bbStack={isHero ? heroStack : oppStacks[pos]}
                holeCards={isHero ? scenario?.holeCards : null}
              />
            )
          })}

        </div>
      </div>

      <div className={s.belowTable}>

        {!scenario ? (
          <div className={s.waitingMsg}>
            Clique em <strong>▶ Nova mão</strong> no painel lateral para começar
          </div>
        ) : (
          <>
            <div className={s.infoRow}>
              <div className={`${s.ipBadge} ${scenario.ipOop === 'IP' ? s.ip : s.oop}`}>
                {scenario.ipOop} pós-flop
              </div>
              <span className={s.sprBadge}>Stack: {scenario.stack}bb</span>
              <span className={s.sprBadge}>{scenario.icm}</span>
            </div>

            {!answered && (
              <div className={s.actionRow}>
                <button className={`${s.actionBtn} ${s.foldBtn}`}  onClick={() => onAction('fold')}>FOLD</button>
                <button className={`${s.actionBtn} ${s.callBtn}`}  onClick={() => onAction('call')}>CALL</button>
                <button className={`${s.actionBtn} ${s.threeBtn}`} onClick={() => onAction('3bet')}>3-BET</button>
                <button className={`${s.actionBtn} ${s.pushBtn}`}  onClick={() => onAction('push')}>PUSH</button>
              </div>
            )}

            {answered && lastEntry && (
              <div className={`${s.feedbackRow} ${isCorrect ? s.correct : s.wrong}`}>
                <div className={s.feedbackTitle}>
                  {isCorrect ? '✓ Correto!' : '✗ Errado!'}
                </div>
                {!isCorrect && (
                  <div className={s.feedbackCorrect}>
                    Ação correta: <strong>{ACTION_LABEL_PT[scenario.correctAction] || scenario.correctAction}</strong>
                  </div>
                )}
                <div className={s.feedbackWhy}>{scenario.explanation}</div>
                <div className={s.feedbackEv}>{scenario.ev}</div>
              </div>
            )}

            {answered && lastEntry && !isCorrect && (
              <button className={s.nextBtn} onClick={onDealNewScenario}>
                ▶ Próxima mão
              </button>
            )}

            <div className={s.rangeWrap}>
              <HandGrid
                phase={scenario.phase}
                position={scenario.heroPos}
                stack={scenario.stack}
                scenario="vsRaise"
                raiserPos={scenario.raiserPos}
                selectedHand={scenario.handKey}
              />
            </div>
          </>
        )}
      </div>

    </div>
  )
})

export default ThreeBetPokerTable
