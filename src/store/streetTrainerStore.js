import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { dealCards } from '../utils/poker'
import { getRangeData } from '../data/ranges'
import { dealBoardForCards, evaluateStrength } from '../utils/boardEval'
import { handKeyToCards } from '../utils/boardEval'
import { dealRunOutCard, categorizeStrength } from '../utils/streetEval'
import { getCbetDecision } from '../data/cbetDecisions'
import { getTurnDecision } from '../data/turnDecisions'
import { getRiverDecision } from '../data/riverDecisions'
import { getCallingRange } from '../data/callingRanges'

// ── Position definitions ─────────────────────────────────────────────────────

export const PREFLOP_ORDER = ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB']
export const STREET_POSITIONS = ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB']

export const STREET_VALID_CALLERS = {
  UTG:     ['UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  'UTG+1': ['MP', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  MP:      ['HJ', 'CO', 'BTN', 'SB', 'BB'],
  HJ:      ['CO', 'BTN', 'SB', 'BB'],
  CO:      ['BTN', 'SB', 'BB'],
  BTN:     ['SB', 'BB'],
  SB:      ['BB'],
}

const DEFAULT_DEFENDER = {
  UTG: 'BB', 'UTG+1': 'BB', MP: 'BB',
  HJ: 'BTN', CO: 'BTN', BTN: 'BB', SB: 'BB',
}

const POSTFLOP_ORDER = {
  SB: 1, BB: 2, UTG: 3, 'UTG+1': 4, MP: 5, LJ: 6, HJ: 7, CO: 8, BTN: 9,
}

function deriveIpOop(heroPos, callerPos) {
  const hO = POSTFLOP_ORDER[heroPos] ?? 5
  const cO = POSTFLOP_ORDER[callerPos] ?? 2
  return hO > cO ? 'ip' : 'oop'
}

function getSprLabel(stack) {
  if (stack === '5-10' || stack === '11-20') return 'low'
  if (stack === '21-40') return 'mid'
  return 'high'
}

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const ALL_RANKS = ['A','K','Q','J','T','9','8','7','6','5','4','3','2']
const ALL_SUITS = ['♠','♥','♦','♣']
function makeDeck() {
  return ALL_RANKS.flatMap(r => ALL_SUITS.map(s => ({ r, s })))
}

function dealDefenderCards(callingRange, heroCards) {
  const heroUsed = new Set(heroCards.map(c => `${c.r}${c.s}`))

  for (let attempt = 0; attempt < 30; attempt++) {
    const handKey = callingRange[Math.floor(Math.random() * callingRange.length)]
    const cards = handKeyToCards(handKey)
    if (!cards) continue
    if (!cards.some(c => heroUsed.has(`${c.r}${c.s}`))) return cards
  }

  const deck = shuffle(makeDeck()).filter(c => !heroUsed.has(`${c.r}${c.s}`))
  return [deck[0], deck[1]]
}

const initSession = () => ({
  hands: 0,
  flop:  { correct: 0, wrong: 0 },
  turn:  { correct: 0, wrong: 0 },
  river: { correct: 0, wrong: 0 },
})

const useStreetTrainerStore = create(
  persist(
    (set, get) => ({
      // ── Config ──────────────────────────────────────────────────────
      heroPos: 'BTN',
      heroPosRandom: false,
      defenderPos: 'BB',
      defenderPosRandom: false,
      phase: 'middle',
      stack: '21-40',
      tableSize: 7,

      // ── Current hand ────────────────────────────────────────────────
      street: 'idle',
      holeCards: null,
      defenderHoleCards: null,
      board: [],
      handKey: null,
      callerPos: 'BB',
      ipOop: 'ip',
      sprLabel: 'mid',
      foldedPositions: [],

      // ── Pre-computed decision for current street ─────────────────────
      streetDecision: null,

      // ── Actions played on each street (for next-street lookup) ──────
      flopActionPlayed: null,
      turnActionPlayed: null,

      // ── Feedback state ──────────────────────────────────────────────
      answered: false,
      feedback: null,

      // ── Session ─────────────────────────────────────────────────────
      session: initSession(),

      // ── Setters ─────────────────────────────────────────────────────
      setHeroPos: (heroPos) => {
        const validCallers = STREET_VALID_CALLERS[heroPos] || ['BB']
        const { defenderPos } = get()
        const validDef = validCallers.includes(defenderPos)
          ? defenderPos
          : DEFAULT_DEFENDER[heroPos] || validCallers[0]
        set({ heroPos, heroPosRandom: false, defenderPos: validDef })
      },
      setHeroPosRandom: (v) => set({ heroPosRandom: v }),

      setDefenderPos: (defenderPos) => set({ defenderPos, defenderPosRandom: false }),
      setDefenderPosRandom: (v) => set({ defenderPosRandom: v }),

      setPhase: (phase) => set({ phase }),
      setStack: (stack) => set({ stack }),

      // ── Deal New Hand ────────────────────────────────────────────────
      // Deals a hand already in the opening range and goes straight to flop.
      dealNewHand: () => {
        const { phase, stack, tableSize, heroPosRandom, defenderPosRandom, session } = get()
        let { heroPos, defenderPos } = get()

        if (heroPosRandom) {
          heroPos = STREET_POSITIONS[Math.floor(Math.random() * STREET_POSITIONS.length)]
        }

        const validCallers = STREET_VALID_CALLERS[heroPos] || ['BB']
        if (defenderPosRandom) {
          defenderPos = validCallers[Math.floor(Math.random() * validCallers.length)]
        } else if (!validCallers.includes(defenderPos)) {
          defenderPos = DEFAULT_DEFENDER[heroPos] || validCallers[validCallers.length - 1]
        }

        const grid = getRangeData(phase, heroPos, stack, tableSize)

        // Find a hand in the opening range (raise or push)
        let c1 = null, c2 = null, handKey = null
        for (let attempt = 0; attempt < 80; attempt++) {
          const dealt = dealCards()
          const action = grid[dealt.gridKey]?.action || 'fold'
          if (action === 'raise' || action === 'push') {
            c1 = dealt.c1; c2 = dealt.c2; handKey = dealt.handKey
            break
          }
        }
        if (!c1) {
          // Fallback: any hand (extremely rare)
          const dealt = dealCards()
          c1 = dealt.c1; c2 = dealt.c2; handKey = dealt.handKey
        }

        // Deal defender from GTO calling range
        const callingRange = getCallingRange(defenderPos, heroPos)
        const defCards = dealDefenderCards(callingRange, [c1, c2])

        const folded = PREFLOP_ORDER.filter(p => p !== heroPos && p !== defenderPos)
        const ipOop = deriveIpOop(heroPos, defenderPos)
        const sprLabel = getSprLabel(stack)

        // Deal flop immediately (start training at flop)
        const result = dealBoardForCards(c1, c2, 'any', defCards)
        const dec = getCbetDecision(ipOop, result.boardTexture, result.handStrength)

        set({
          heroPos,
          defenderPos,
          holeCards: [c1, c2],
          defenderHoleCards: defCards,
          board: result.boardCards,
          street: 'flop',
          handKey,
          callerPos: defenderPos,
          ipOop,
          sprLabel,
          foldedPositions: folded,
          streetDecision: {
            correctAction: dec.action,
            correctSizing: dec.sizing,
            explanation: dec.why,
          },
          flopActionPlayed: null,
          turnActionPlayed: null,
          answered: false,
          feedback: null,
          session: { ...session, hands: session.hands + 1 },
        })
      },

      // ── Submit Action for Current Street ────────────────────────────
      submitAction: (action) => {
        const { street, streetDecision, session, answered } = get()
        if (!streetDecision || answered) return

        const { correctAction, correctSizing, explanation } = streetDecision
        const isCorrect = action === correctAction

        const newSession = {
          ...session,
          [street]: {
            correct: session[street].correct + (isCorrect ? 1 : 0),
            wrong:   session[street].wrong   + (isCorrect ? 0 : 1),
          },
        }

        const updates = {
          answered: true,
          feedback: { isCorrect, correctAction, correctSizing, explanation },
          session: newSession,
        }
        if (street === 'flop') updates.flopActionPlayed = action
        if (street === 'turn') updates.turnActionPlayed = action

        set(updates)
      },

      // ── Advance to Next Street ───────────────────────────────────────
      advanceStreet: () => {
        const { street, holeCards, defenderHoleCards, board, ipOop, flopActionPlayed, turnActionPlayed } = get()
        if (!holeCards) return
        const [h1, h2] = holeCards
        const defBlocked = defenderHoleCards || []

        if (street === 'flop') {
          const allUsed = [h1, h2, ...defBlocked, ...board]
          const turnCard = dealRunOutCard(allUsed)
          const newBoard = [...board, turnCard]
          const strength = evaluateStrength(h1, h2, newBoard)
          const cat = categorizeStrength(strength, h1, h2, newBoard)
          const dec = getTurnDecision(ipOop, cat, flopActionPlayed || 'check')
          set({
            street: 'turn',
            board: newBoard,
            streetDecision: {
              correctAction: dec.action,
              correctSizing: dec.sizing || null,
              explanation: dec.why,
            },
            answered: false,
            feedback: null,
          })

        } else if (street === 'turn') {
          const allUsed = [h1, h2, ...defBlocked, ...board]
          const riverCard = dealRunOutCard(allUsed)
          const newBoard = [...board, riverCard]
          const strength = evaluateStrength(h1, h2, newBoard)
          const cat = categorizeStrength(strength, h1, h2, newBoard, true)
          const dec = getRiverDecision(ipOop, cat, turnActionPlayed || 'check')
          set({
            street: 'river',
            board: newBoard,
            streetDecision: {
              correctAction: dec.action,
              correctSizing: dec.sizing || null,
              explanation: dec.why,
            },
            answered: false,
            feedback: null,
          })

        } else if (street === 'river') {
          set({ street: 'complete', answered: true, feedback: null })
        }
      },

      resetSession: () => set({
        street: 'idle',
        holeCards: null,
        defenderHoleCards: null,
        board: [],
        streetDecision: null,
        flopActionPlayed: null,
        turnActionPlayed: null,
        answered: false,
        feedback: null,
        session: initSession(),
      }),
    }),
    {
      name: 'street-trainer-v3',
      partialize: (s) => ({
        heroPos: s.heroPos,
        heroPosRandom: s.heroPosRandom,
        defenderPos: s.defenderPos,
        defenderPosRandom: s.defenderPosRandom,
        phase: s.phase,
        stack: s.stack,
        tableSize: s.tableSize,
        session: s.session,
      }),
    }
  )
)

export default useStreetTrainerStore
