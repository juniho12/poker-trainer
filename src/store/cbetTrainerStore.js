import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { dealHandFromRange, dealBoardForCards, dealCbetScenario } from '../utils/boardEval'
import { getCbetDecision } from '../data/cbetDecisions'
import { buildRanges } from '../data/ranges'

// Post-flop order: lower number = acts first (OOP)
const POSTFLOP_ORDER = {
  SB: 1, BB: 2, UTG: 3, 'UTG+1': 4, MP: 5, LJ: 6, HJ: 7, CO: 8, BTN: 9,
}

export const HERO_POSITIONS = ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB']

export const VALID_CALLERS = {
  UTG:     ['UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  'UTG+1': ['MP', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  MP:      ['HJ', 'CO', 'BTN', 'SB', 'BB'],
  HJ:      ['CO', 'BTN', 'SB', 'BB'],
  CO:      ['BTN', 'SB', 'BB'],
  BTN:     ['SB', 'BB'],
  SB:      ['BB'],
}

// Map hero position to the range key used in ranges.js
// HJ is not a standalone key — it uses 'MP' range (same # of slots left in 8-max)
const RANGE_KEY_MAP = {
  UTG:     'UTG',
  'UTG+1': 'UTG+1',
  MP:      'MP',
  HJ:      'MP',
  CO:      'CO',
  BTN:     'BTN',
  SB:      'SB',
}

// Returns list of hand key strings that are in hero's opening range (raise/push, not fold/call)
function getHeroRange(heroPos, phase, stack) {
  const rangeKey = RANGE_KEY_MAP[heroPos] || 'CO'
  const ranges = buildRanges(rangeKey, phase, stack)
  const all = []
  const seen = new Set()
  ranges.forEach(({ hands, action }) => {
    if (action === 'fold') return
    hands.forEach(h => {
      if (!seen.has(h)) { seen.add(h); all.push(h) }
    })
  })
  return all
}

function deriveIpOop(heroPos, callerPos) {
  const hOrder = POSTFLOP_ORDER[heroPos] ?? 5
  const cOrder = POSTFLOP_ORDER[callerPos] ?? 2
  return hOrder > cOrder ? 'IP' : 'OOP'
}

function randomSprLabel() {
  const r = Math.random()
  if (r < 0.33) return 'low'
  if (r < 0.66) return 'mid'
  return 'high'
}

const useCbetTrainerStore = create(
  persist(
    (set, get) => ({
      heroPos: 'CO',
      callerPos: 'BB',
      heroPosRandom: false,
      callerPosRandom: false,
      phase: 'early',
      stack: '21-40',
      tournamentType: 'regular',
      textureFilter: 'any',

      currentScenario: null,
      answered: false,

      session: { hands: 0, correct: 0, wrong: 0 },
      history: [],

      setHeroPos: (heroPos) => {
        const callers = VALID_CALLERS[heroPos] || ['BB']
        const { callerPos } = get()
        const validCaller = callers.includes(callerPos) ? callerPos : callers[0]
        set({ heroPos, callerPos: validCaller, heroPosRandom: false, currentScenario: null, answered: false })
      },

      setCallerPos: (callerPos) => set({ callerPos, callerPosRandom: false, currentScenario: null, answered: false }),

      setHeroPosRandom: (heroPosRandom) => set({ heroPosRandom }),
      setCallerPosRandom: (callerPosRandom) => set({ callerPosRandom }),

      setPhase: (phase) => set({ phase }),
      setStack: (stack) => set({ stack }),
      setTournamentType: (tournamentType) => set({ tournamentType }),
      setTextureFilter: (textureFilter) => set({ textureFilter }),

      dealNewScenario: () => {
        const { phase, stack, textureFilter, heroPosRandom, callerPosRandom } = get()
        let { heroPos, callerPos } = get()

        // Random hero position
        if (heroPosRandom) {
          heroPos = HERO_POSITIONS[Math.floor(Math.random() * HERO_POSITIONS.length)]
        }

        // Random caller (from valid callers for this heroPos)
        const callers = VALID_CALLERS[heroPos] || ['BB']
        if (callerPosRandom) {
          callerPos = callers[Math.floor(Math.random() * callers.length)]
        } else if (!callers.includes(callerPos)) {
          callerPos = callers[0]
        }

        // Get hero's opening range and deal hole cards from it
        const rangeHands = getHeroRange(heroPos, phase, stack)
        let cards = rangeHands.length ? dealHandFromRange(rangeHands) : null

        // Fallback if range is empty (shouldn't happen) — deal any two cards
        if (!cards) {
          cards = dealCbetScenario().holeCards
        }

        const [h1, h2] = cards

        // Generate board avoiding hole cards, respecting texture filter
        const result = dealBoardForCards(h1, h2, textureFilter)

        const ipOop = deriveIpOop(heroPos, callerPos)
        const spr = randomSprLabel()
        const decision = getCbetDecision(ipOop.toLowerCase(), result.boardTexture, result.handStrength)

        set({
          heroPos,
          callerPos,
          currentScenario: {
            heroPos,
            callerPos,
            ipOop,
            spr,
            holeCards: result.holeCards,
            boardCards: result.boardCards,
            boardTexture: result.boardTexture,
            handStrength: result.handStrength,
            correctAction: decision.action,
            correctSizing: decision.sizing,
            explanation: decision.why,
            phase,
            stack,
          },
          answered: false,
        })
      },

      playerAction: (action) => {
        const { currentScenario, answered, session, history } = get()
        if (!currentScenario || answered) return

        const { heroPos, callerPos, ipOop, boardTexture, handStrength, correctAction, phase, stack } = currentScenario
        const isCorrect = action === correctAction

        set({
          answered: true,
          history: [
            ...history,
            {
              heroPos, callerPos, ipOop, boardTexture, handStrength,
              played: action, correct: correctAction, isCorrect, phase, stack,
            },
          ],
          session: {
            hands: session.hands + 1,
            correct: session.correct + (isCorrect ? 1 : 0),
            wrong: session.wrong + (isCorrect ? 0 : 1),
          },
        })
      },

      resetSession: () => set({
        session: { hands: 0, correct: 0, wrong: 0 },
        history: [],
        currentScenario: null,
        answered: false,
      }),
    }),
    {
      name: 'cbet-trainer-v1',
      partialize: (s) => ({
        heroPos: s.heroPos,
        callerPos: s.callerPos,
        heroPosRandom: s.heroPosRandom,
        callerPosRandom: s.callerPosRandom,
        phase: s.phase,
        stack: s.stack,
        tournamentType: s.tournamentType,
        textureFilter: s.textureFilter,
        history: s.history,
        session: s.session,
      }),
    }
  )
)

export default useCbetTrainerStore
