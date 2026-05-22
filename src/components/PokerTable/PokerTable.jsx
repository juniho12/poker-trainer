import { memo, useMemo } from 'react'
import { RED_SUITS, PHASE_LABELS } from '../../utils/poker'
import { POSITIONS_BY_SIZE, computeSeatingAngles, getRaiseSize } from '../../data/tableConfig'
import s from './PokerTable.module.css'

const HERO_BB = { '5-10': 7, '11-20': 15, '21-40': 30, '40+': 50 }

// Stack médio dos oponentes por fase
const PHASE_OPP_BB = { early: 90, middle: 48, bubble: 28, itm: 42, final: 36, hu: 70 }
const OPP_DELTA    = { UTG: -10, 'UTG+1': 8, MP: -5, HJ: 15, LJ: 5, CO: 12, BTN: 0, SB: -20, BB: 5 }

function toXY(angleDeg, rx = 42, ry = 33, cx = 50, cy = 48) {
  const rad = (angleDeg * Math.PI) / 180
  return { left: `${cx + rx * Math.cos(rad)}%`, top: `${cy - ry * Math.sin(rad)}%` }
}

function CardBack() {
  return <div className={s.cardBack} />
}

function PlayingCard({ rank, suit }) {
  const isRed = RED_SUITS.includes(suit)
  return (
    <div className={`${s.card} ${isRed ? s.red : s.black}`}>
      <span className={s.cardRank}>{rank}</span>
      <span className={s.cardSuit}>{suit}</span>
    </div>
  )
}

function Seat({ posLabel, angle, isHero, isDealer, isRaiser, isFolded, raiseAmt, bbStack, cards }) {
  const pos = toXY(angle)

  return (
    <div
      className={`${s.seat} ${isHero ? s.seatHero : ''} ${isRaiser ? s.seatRaiser : ''} ${isFolded ? s.seatFolded : ''}`}
      style={{ left: pos.left, top: pos.top }}
    >
      {isDealer && <div className={s.dealerBtn}>D</div>}

      {/* Cartas */}
      <div className={s.seatCards}>
        {isHero ? (
          cards ? (
            <>
              <PlayingCard rank={cards.c1.r} suit={cards.c1.s} />
              <PlayingCard rank={cards.c2.r} suit={cards.c2.s} />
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

      {/* Badge posição + stack */}
      <div className={`${s.seatBadge} ${isHero ? s.seatBadgeHero : ''} ${isRaiser ? s.seatBadgeRaiser : ''}`}>
        <span className={s.badgePos}>{posLabel}</span>
        {!isFolded && <><span className={s.badgeSep}>·</span><span className={s.badgeStack}>{bbStack}bb</span></>}
        {isFolded && <span className={s.badgeFolded}>FOLD</span>}
      </div>

      {/* Badge de raise */}
      {isRaiser && (
        <div className={s.raiseBadge}>↑ {raiseAmt}bb</div>
      )}
    </div>
  )
}

function BlindChip({ type, angle }) {
  const pos = toXY(angle, 30, 22)
  return (
    <div className={`${s.blindChip} ${type === 'SB' ? s.sbChip : s.bbChip}`} style={{ left: pos.left, top: pos.top }}>
      {type}
    </div>
  )
}

const PokerTable = memo(function PokerTable({
  currentHand, position, phase, stack, tableSize = 7, tournamentType, scenario, answered, onAction, onDealNewHand,
}) {
  const showPush    = stack === '5-10' || stack === '11-20'
  const phaseLabel  = PHASE_LABELS[phase] || phase
  const isVsRaise   = scenario === 'vsRaise'
  const isBlindWar  = scenario === 'blindWar'
  const isBBvsRaise = isBlindWar && position === 'BB'
  const isSBopen    = isBlindWar && position === 'SB'
  // BB in blind war uses vsRaise action set; SB uses open action set
  const showVsRaiseActions = isVsRaise || isBBvsRaise
  const heroStack   = HERO_BB[stack] || 15

  const positions  = POSITIONS_BY_SIZE[tableSize] || POSITIONS_BY_SIZE[7]
  const angles     = useMemo(
    () => computeSeatingAngles(positions, position),
    [positions, position]
  )

  const oppBase = PHASE_OPP_BB[phase] || 50
  const oppStacks = useMemo(() => {
    const r = {}
    positions.forEach(p => { r[p] = Math.max(8, oppBase + (OPP_DELTA[p] || 0)) })
    return r
  }, [oppBase, positions])

  const raiserPos  = currentHand?.raiserPos ?? null   // null quando hero=UTG (impossível ter raiser)
  const raiseAmt   = raiserPos ? getRaiseSize(tableSize, raiserPos) : null
  const raiseDesc  = raiserPos ? `${raiserPos} abriu ${raiseAmt}bb` : null

  const heroIdx   = positions.indexOf(position)
  const raiserIdx = raiserPos ? positions.indexOf(raiserPos) : -1

  // Chips de blind na mesa
  const sbAngle = angles.SB
  const bbAngle = angles.BB

  return (
    <div className={s.wrapper}>
      <div className={s.tableOuter}>
        <div className={s.tableFelt}>

          {/* Centro */}
          <div className={s.tableCenter}>
            <div className={s.phaseBadge}>{phaseLabel}</div>
            {isVsRaise && (
              <div className={s.vsRaiseBadge}>
                {raiseDesc ? `▲ RAISE — ${raiseDesc}` : '▲ vs RAISE'}
              </div>
            )}
            {isBlindWar && (
              <div className={s.vsRaiseBadge}>
                {isSBopen
                  ? '⚔ BLIND WAR — SB abre vs BB'
                  : `⚔ BLIND WAR — SB abriu ${getRaiseSize(tableSize, 'SB')}bb`}
              </div>
            )}
            {tournamentType === 'bounty' && <div className={s.bountyBadge}>BOUNTY / PKO</div>}
          </div>

          {/* Blind chips */}
          {sbAngle !== undefined && <BlindChip type="SB" angle={sbAngle} />}
          {bbAngle !== undefined && <BlindChip type="BB" angle={bbAngle} />}

          {/* Assentos */}
          {positions.map((pos) => {
            const posIdx = positions.indexOf(pos)
            const isHero = pos === position
            let isFolded = false
            if (!isHero && currentHand) {
              if (isBlindWar) {
                // Blind war: apenas SB e BB estão na mão
                isFolded = pos !== 'SB' && pos !== 'BB'
              } else if (!isVsRaise) {
                // Open range: everyone before hero has folded
                isFolded = posIdx < heroIdx
              } else {
                // vsRaise: everyone before hero EXCEPT the raiser has folded
                isFolded = posIdx < heroIdx && pos !== raiserPos
              }
            }
            return (
              <Seat
                key={pos}
                posLabel={pos}
                angle={angles[pos] ?? 0}
                isHero={isHero}
                isDealer={pos === 'BTN'}
                isRaiser={pos === raiserPos}
                isFolded={isFolded}
                raiseAmt={raiseAmt}
                bbStack={pos === position ? heroStack : oppStacks[pos]}
                cards={isHero ? currentHand : null}
              />
            )
          })}

        </div>
      </div>

      {/* Área abaixo */}
      <div className={s.belowTable}>
        {currentHand ? (
          <>
            <div className={s.handInfo}>
              <span className={s.handKey}>{currentHand.handKey}</span>
              <span className={s.handCtx}>
                {position} · {phaseLabel} · {heroStack}bb
                {isVsRaise && raiseDesc && <span className={s.handCtxRaise}> · {raiseDesc}</span>}
                {isBBvsRaise && <span className={s.handCtxRaise}> · SB abriu {getRaiseSize(tableSize, 'SB')}bb</span>}
                {isSBopen && <span className={s.handCtxRaise}> · SB vs BB</span>}
              </span>
            </div>

            {showVsRaiseActions ? (
              /* vsRaise ou BB no blind war: Fold / Call / 3-Bet / All-in */
              <div className={s.actionRow}>
                <button className={`${s.actionBtn} ${s.fold}`}  onClick={() => onAction('fold')}  disabled={answered}>FOLD</button>
                {!showPush && <button className={`${s.actionBtn} ${s.call}`}  onClick={() => onAction('call')}  disabled={answered}>CALL</button>}
                {!showPush && <button className={`${s.actionBtn} ${s.raise}`} onClick={() => onAction('3bet')}  disabled={answered}>3-BET</button>}
                <button className={`${s.actionBtn} ${s.push}`}  onClick={() => onAction('push')}  disabled={answered}>ALL-IN</button>
              </div>
            ) : isSBopen ? (
              /* SB no blind war: Fold / Limp / Raise / All-in */
              <div className={s.actionRow}>
                <button className={`${s.actionBtn} ${s.fold}`}  onClick={() => onAction('fold')}  disabled={answered}>FOLD</button>
                {!showPush && <button className={`${s.actionBtn} ${s.call}`}  onClick={() => onAction('call')}  disabled={answered}>LIMP</button>}
                {!showPush && <button className={`${s.actionBtn} ${s.raise}`} onClick={() => onAction('raise')} disabled={answered}>RAISE / STEAL</button>}
                <button className={`${s.actionBtn} ${s.push}`}  onClick={() => onAction('push')}  disabled={answered}>ALL-IN PUSH</button>
              </div>
            ) : (
              /* Open range padrão: Fold / Limp-Call / Open Raise / All-in */
              <div className={s.actionRow}>
                <button className={`${s.actionBtn} ${s.fold}`}  onClick={() => onAction('fold')}  disabled={answered}>FOLD</button>
                <button className={`${s.actionBtn} ${s.call}`}  onClick={() => onAction('call')}  disabled={answered}>LIMP / CALL</button>
                <button className={`${s.actionBtn} ${s.raise}`} onClick={() => onAction('raise')} disabled={answered}>OPEN RAISE</button>
                {showPush && <button className={`${s.actionBtn} ${s.push}`} onClick={() => onAction('push')} disabled={answered}>ALL-IN PUSH</button>}
              </div>
            )}
          </>
        ) : (
          <div className={s.waitingMsg}>Clique em <strong>▶ Nova Mão</strong> para começar</div>
        )}

        <button
          className={`${s.newHandBtn} ${(answered || !currentHand) ? s.newHandBtnActive : ''}`}
          onClick={onDealNewHand}
        >
          {!currentHand || answered ? '▶ Nova Mão' : '↺ Pular'}
        </button>
      </div>
    </div>
  )
})

export default PokerTable
