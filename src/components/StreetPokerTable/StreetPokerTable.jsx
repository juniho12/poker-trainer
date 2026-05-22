import { memo } from 'react'
import { RED_SUITS } from '../../utils/poker'
import { evaluateStrength } from '../../utils/boardEval'
import { categorizeStrength } from '../../utils/streetEval'
import { STRENGTH_LABELS, STRENGTH_COLORS } from '../../data/cbetDecisions'
import { PREFLOP_ORDER } from '../../store/streetTrainerStore'
import s from './StreetPokerTable.module.css'

const STREET_ORDER = ['preflop', 'flop', 'turn', 'river']
const STREET_LABELS = { preflop: 'Pré-Flop', flop: 'Flop', turn: 'Turn', river: 'River' }
const PHASE_LABELS  = { early: 'Early', middle: 'Middle', bubble: 'Bubble', itm: 'ITM', final: 'Final' }
const STACK_LABELS  = { '5-10': '~7bb', '11-20': '~15bb', '21-40': '~30bb', '40+': '~50bb' }
const SPR_LABELS    = { low: 'SPR Baixo (<3)', mid: 'SPR Médio (3-6)', high: 'SPR Alto (>6)' }

const CAT_LABELS = {
  strong: 'Mão Forte (dois pares+)',
  tpgk:   'Top Pair / Overpair',
  weak:   'Par Fraco',
  draw:   'Draw (flush/straight)',
  air:    'Nada (air)',
}
const CAT_COLORS = {
  strong: '#22c55e', tpgk: '#84cc16', weak: '#f59e0b', draw: '#06b6d4', air: '#6b7280',
}

const ACTION_LABELS = {
  cbet:  'C-BET', check: 'CHECK', bet: 'APOSTAR', fold: 'FOLD', raise: 'OPEN RAISE',
  push:  'ALL-IN', call: 'LIMP/CALL',
}

// Folded seat slots: 6 positions around the oval (3 right-side, 3 left-side)
// top% is of tableFelt height; left% is of tableFelt width
const FOLDED_SLOTS = [
  { left: '83%', top: '68%' },  // right lower
  { left: '90%', top: '44%' },  // right middle
  { left: '79%', top: '15%' },  // right upper
  { left: '21%', top: '15%' },  // left upper
  { left: '10%', top: '44%' },  // left middle
  { left: '17%', top: '68%' },  // left lower
]

function Card({ card, large }) {
  const isRed = RED_SUITS.includes(card.s)
  return (
    <div className={`${s.card} ${isRed ? s.red : s.black} ${large ? s.cardLg : ''}`}>
      <span className={s.rank}>{card.r}</span>
      <span className={s.suit}>{card.s}</span>
    </div>
  )
}

function CardBack({ small }) {
  return <div className={`${s.cardBack} ${small ? s.cardBackSm : ''}`} />
}

function CardSlot() {
  return <div className={`${s.card} ${s.cardPlaceholder}`}>?</div>
}

const StreetPokerTable = memo(function StreetPokerTable({
  street, holeCards, board, handKey, heroPos, callerPos,
  ipOop, sprLabel, phase, stack, answered, feedback,
  foldedPositions, onAction, onNewHand,
}) {
  const isIdle    = street === 'idle'
  const isFlop    = street === 'flop'
  const isComplete= street === 'complete'

  // Compute hand strength for display (after flop)
  let rawStrength = null
  let strengthCat = null
  if (holeCards && board.length >= 3) {
    rawStrength = evaluateStrength(holeCards[0], holeCards[1], board)
    strengthCat = categorizeStrength(rawStrength, holeCards[0], holeCards[1], board, board.length >= 5)
  }

  const flopCards = board.slice(0, 3)
  const turnCard  = board[3] || null
  const riverCard = board[4] || null
  const streetIdx = STREET_ORDER.indexOf(street)

  // Compute 6 folded seat positions (clockwise from hero, excluding defender)
  const heroIdx = PREFLOP_ORDER.indexOf(heroPos)
  const foldedOrdered = Array.from({ length: 7 }, (_, k) =>
    PREFLOP_ORDER[(heroIdx + 1 + k) % 8]
  ).filter(p => p !== callerPos)  // 6 folded positions in clockwise order

  return (
    <div className={s.wrapper}>

      {/* ── Street Progress Bar ── */}
      <div className={s.streetBar}>
        {STREET_ORDER.map((str, i) => {
          const isDone   = streetIdx > i || isComplete
          const isActive = street === str
          return (
            <div
              key={str}
              className={`${s.streetStep} ${isActive ? s.stepActive : ''} ${isDone ? s.stepDone : ''}`}
            >
              <div className={s.stepDot} />
              <span>{STREET_LABELS[str]}</span>
              {i < 3 && <div className={`${s.stepLine} ${isDone ? s.lineDone : ''}`} />}
            </div>
          )
        })}
      </div>

      {/* ── Poker Table ── */}
      <div className={s.tableOuter}>
        <div className={s.tableFelt}>

          {/* Defender seat (top center) */}
          <div className={s.opponentSeat}>
            <div className={s.opponentCards}>
              <CardBack small /><CardBack small />
            </div>
            <div className={s.opponentBadge}>
              <span className={s.badgePos}>{callerPos || '—'}</span>
              <span className={s.badgeSep}>·</span>
              <span className={s.badgeLabel}>{ipOop === 'ip' ? 'OOP' : 'IP'}</span>
            </div>
          </div>

          {/* Folded seat chips (6 positions around the oval) */}
          {foldedPositions && foldedPositions.length > 0 && foldedOrdered.map((pos, i) => {
            const slot = FOLDED_SLOTS[i]
            if (!slot) return null
            return (
              <div key={pos} className={s.foldedSeat} style={{ left: slot.left, top: slot.top }}>
                <span className={s.foldedPos}>{pos}</span>
                <span className={s.foldedLabel}>F</span>
              </div>
            )
          })}

          {/* Community cards (center) */}
          <div className={s.boardArea}>
            <div className={s.boardLabel}>
              {board.length === 0 ? 'AGUARDANDO FLOP'
               : board.length === 3 ? 'FLOP'
               : board.length === 4 ? 'TURN'
               : 'RIVER'}
            </div>
            <div className={s.boardCards}>
              {flopCards.map((c, i) => <Card key={i} card={c} />)}
              {flopCards.length < 3 && Array.from({ length: 3 - flopCards.length }).map((_, i) => (
                <CardSlot key={`fp${i}`} />
              ))}
              <div className={s.boardSep} />
              {turnCard ? <Card card={turnCard} /> : <CardSlot />}
              <div className={s.boardSep} />
              {riverCard ? <Card card={riverCard} /> : <CardSlot />}
            </div>
            {rawStrength && (
              <div className={s.strengthBadge} style={{ color: STRENGTH_COLORS[rawStrength] }}>
                {STRENGTH_LABELS[rawStrength] || rawStrength}
              </div>
            )}
            {strengthCat && (
              <div className={s.catBadge} style={{ borderColor: CAT_COLORS[strengthCat], color: CAT_COLORS[strengthCat] }}>
                {CAT_LABELS[strengthCat]}
              </div>
            )}
          </div>

          {/* Hero seat (bottom) */}
          <div className={s.heroSeat}>
            <div className={s.heroBadge}>
              <span className={s.badgeHeroPos}>{heroPos}</span>
              <span className={s.badgeSep}>·</span>
              <span className={s.badgeHeroLabel}>Você · {ipOop?.toUpperCase()}</span>
            </div>
            <div className={s.heroCards}>
              {holeCards ? (
                <>
                  <Card card={holeCards[0]} large />
                  <Card card={holeCards[1]} large />
                </>
              ) : (
                <><CardSlot /><CardSlot /></>
              )}
            </div>
            {handKey && (
              <div className={s.handKey}>{handKey}</div>
            )}
          </div>

          {/* Table center info */}
          <div className={s.tableInfo}>
            <div className={s.phaseBadge}>{PHASE_LABELS[phase]} · {STACK_LABELS[stack]}</div>
            <div className={s.sprBadge}>{SPR_LABELS[sprLabel]}</div>
          </div>

        </div>
      </div>

      {/* ── Below Table: Actions + Feedback ── */}
      <div className={s.belowTable}>

        {/* Context row */}
        {!isIdle && handKey && (
          <div className={s.contextRow}>
            <span className={s.ctxHand}>{handKey}</span>
            <span className={s.ctxSep}>vs</span>
            <span className={s.ctxCaller}>{callerPos}</span>
            <span className={s.ctxStreet}>{STREET_LABELS[street] || ''}</span>
          </div>
        )}

        {/* Action Buttons */}
        {!isIdle && !isComplete && !answered && (
          <div className={s.actionRow}>
            <button className={`${s.btn} ${s.check}`} onClick={() => onAction('check')}>CHECK</button>
            <button className={`${s.btn} ${s.bet}`}   onClick={() => onAction(isFlop ? 'cbet' : 'bet')}>
              {isFlop ? 'C-BET' : 'APOSTAR'}
            </button>
          </div>
        )}

        {/* Feedback card */}
        {answered && feedback && (
          <div className={`${s.feedbackCard} ${feedback.isCorrect ? s.correct : s.wrong}`}>
            <div className={s.feedbackHeader}>
              {feedback.isCorrect ? '✓ Correto!' : '✗ Errado!'}
              {feedback.isCorrect && !isComplete && (
                <span className={s.advancing}> — avançando...</span>
              )}
            </div>
            {!feedback.isCorrect && (
              <div className={s.correctAction}>
                Decisão correta:{' '}
                <strong>{ACTION_LABELS[feedback.correctAction] || feedback.correctAction}</strong>
                {feedback.correctSizing && (
                  <span className={s.sizing}> · {feedback.correctSizing}% pot</span>
                )}
              </div>
            )}
            <div className={s.explanation}>{feedback.explanation}</div>
            {!feedback.isCorrect && (
              <button className={s.newHandBtn} onClick={onNewHand}>Nova Mão →</button>
            )}
          </div>
        )}

        {/* Complete state */}
        {isComplete && (
          <div className={s.completeCard}>
            <div className={s.completeTitle}>Mão concluída!</div>
            <div className={s.completeText}>Você navegou todas as ruas corretamente.</div>
            <button className={s.newHandBtn} onClick={onNewHand}>Nova Mão →</button>
          </div>
        )}

        {/* Idle state */}
        {isIdle && (
          <div className={s.idleMsg}>
            Clique em <strong>Nova Mão</strong> na sidebar para iniciar o treino completo de streets
          </div>
        )}

      </div>
    </div>
  )
})

export default StreetPokerTable
