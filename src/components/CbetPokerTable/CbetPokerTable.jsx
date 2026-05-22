import { memo, useMemo } from 'react'
import { computeSeatingAngles } from '../../data/tableConfig'
import { STRENGTH_LABELS, STRENGTH_COLORS, TEXTURE_LABELS } from '../../data/cbetDecisions'
import s from './CbetPokerTable.module.css'

// 8-max covers all hero positions including HJ
const POSITIONS = ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB']
const RED_SUITS = new Set(['♥', '♦'])

const HERO_BB_MAP  = { '5-10': 7, '11-20': 15, '21-40': 30, '40+': 50 }
const PHASE_OPP_BB = { early: 90, middle: 48, bubble: 28, itm: 42, final: 36 }
const OPP_DELTA    = { UTG: -10, 'UTG+1': 8, MP: -5, HJ: 6, CO: 12, BTN: 0, SB: -20, BB: 5 }

const SPR_LABELS_PT = { low: 'SPR baixo (1-3)', mid: 'SPR médio (4-7)', high: 'SPR alto (8+)' }

function toXY(angleDeg, rx = 42, ry = 33, cx = 50, cy = 48) {
  const rad = (angleDeg * Math.PI) / 180
  return { left: `${cx + rx * Math.cos(rad)}%`, top: `${cy - ry * Math.sin(rad)}%` }
}

function FlopCard({ card }) {
  return (
    <div className={`${s.flopCard} ${RED_SUITS.has(card.s) ? s.red : s.black}`}>
      <span className={s.flopCardRank}>{card.r}</span>
      <span className={s.flopCardSuit}>{card.s}</span>
    </div>
  )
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
    <div className={`${s.blindChip} ${type === 'SB' ? s.sbChip : s.bbChip}`} style={{ left: pos.left, top: pos.top }}>
      {type}
    </div>
  )
}

function Seat({ pos, angle, isHero, isCaller, isFolded, bbStack, holeCards }) {
  const xy = toXY(angle)
  const badgeClass = isHero ? s.seatBadgeHero : isCaller ? s.seatBadgeCaller : ''

  return (
    <div
      className={`${s.seat} ${isHero ? s.seatHero : ''} ${isFolded ? s.seatFolded : ''}`}
      style={{ left: xy.left, top: xy.top }}
    >
      {pos === 'BTN' && <div className={s.dealerBtn}>D</div>}

      {/* Cards */}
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

      {/* Position + stack badge */}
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

      {/* CALL badge on caller */}
      {isCaller && <div className={s.callBadge}>✓ CALL</div>}
    </div>
  )
}

const CbetPokerTable = memo(function CbetPokerTable({
  scenario, answered, history, onAction, onDealNewScenario,
}) {
  const angles = useMemo(() => computeSeatingAngles(POSITIONS, scenario?.heroPos || 'CO'), [scenario?.heroPos])

  const lastEntry = history?.[history.length - 1]
  const isCorrect = lastEntry?.isCorrect

  const heroStack  = HERO_BB_MAP[scenario?.stack] || 30
  const oppBase    = PHASE_OPP_BB[scenario?.phase] || 50

  const oppStacks = useMemo(() => {
    const r = {}
    POSITIONS.forEach((p) => { r[p] = Math.max(8, oppBase + (OPP_DELTA[p] || 0)) })
    return r
  }, [oppBase])

  const textureLabel = scenario ? (TEXTURE_LABELS[scenario.boardTexture] || scenario.boardTexture) : ''

  return (
    <div className={s.wrapper}>

      {/* ── MESA ── */}
      <div className={s.tableOuter}>
        <div className={s.tableFelt}>

          {/* Centro: fase + flop cards */}
          <div className={s.tableCenter}>
            <div className={s.phaseBadge}>{scenario?.phase?.toUpperCase() || 'EARLY'}</div>

            {scenario?.boardCards ? (
              <>
                <div className={s.flopRow}>
                  {scenario.boardCards.map((c, i) => <FlopCard key={i} card={c} />)}
                </div>
                <div className={s.textureBadge}>{textureLabel}</div>
              </>
            ) : (
              <div className={s.textureBadge}>aguardando mão...</div>
            )}
          </div>

          {/* Blind chips */}
          {angles.SB !== undefined && <BlindChip type="SB" angle={angles.SB} />}
          {angles.BB !== undefined && <BlindChip type="BB" angle={angles.BB} />}

          {/* Assentos */}
          {POSITIONS.map((pos) => {
            const isHero   = pos === scenario?.heroPos
            const isCaller = pos === scenario?.callerPos
            // Everyone except hero and caller is folded
            const isFolded = !isHero && !isCaller

            return (
              <Seat
                key={pos}
                pos={pos}
                angle={angles[pos] ?? 0}
                isHero={isHero}
                isCaller={isCaller}
                isFolded={isFolded}
                bbStack={isHero ? heroStack : oppStacks[pos]}
                holeCards={isHero ? scenario?.holeCards : null}
              />
            )
          })}

        </div>
      </div>

      {/* ── ABAIXO DA MESA ── */}
      <div className={s.belowTable}>

        {!scenario ? (
          <div className={s.waitingMsg}>
            Clique em <strong>▶ Nova mão</strong> no painel lateral para começar
          </div>
        ) : (
          <>
            {/* IP/OOP + força da mão + SPR */}
            <div className={s.infoRow}>
              <div className={`${s.ipBadge} ${scenario.ipOop === 'IP' ? s.ip : s.oop}`}>
                {scenario.ipOop}
              </div>
              <span
                className={s.strengthBadge}
                style={{
                  color: STRENGTH_COLORS[scenario.handStrength],
                  borderColor: STRENGTH_COLORS[scenario.handStrength],
                  background: `${STRENGTH_COLORS[scenario.handStrength]}18`,
                }}
              >
                {STRENGTH_LABELS[scenario.handStrength] || scenario.handStrength}
              </span>
              <span className={s.sprBadge}>
                {SPR_LABELS_PT[scenario.spr] || scenario.spr}
              </span>
            </div>

            {/* Botões de ação */}
            {!answered && (
              <div className={s.actionRow}>
                <button
                  className={`${s.actionBtn} ${s.checkBtn}`}
                  onClick={() => onAction('check')}
                >
                  CHECK
                </button>
                <button
                  className={`${s.actionBtn} ${s.cbetBtn}`}
                  onClick={() => onAction('cbet')}
                >
                  C-BET
                </button>
              </div>
            )}

            {/* Feedback */}
            {answered && lastEntry && (
              <div className={`${s.feedbackRow} ${isCorrect ? s.correct : s.wrong}`}>
                <div className={s.feedbackTitle}>
                  {isCorrect ? '✓ Correto!' : '✗ Errado!'}
                </div>
                {!isCorrect && (
                  <div className={s.feedbackCorrect}>
                    Ação correta: <strong>{scenario.correctAction === 'cbet' ? 'C-BET' : 'CHECK'}</strong>
                    {scenario.correctSizing && (
                      <span className={s.sizingHint}> · sizing: {scenario.correctSizing}% do pot</span>
                    )}
                  </div>
                )}
                <div className={s.feedbackWhy}>{scenario.explanation}</div>
              </div>
            )}

            {/* Próxima mão — só em erro */}
            {answered && lastEntry && !isCorrect && (
              <button className={s.nextBtn} onClick={onDealNewScenario}>
                ▶ Próxima mão
              </button>
            )}
          </>
        )}
      </div>

    </div>
  )
})

export default CbetPokerTable
