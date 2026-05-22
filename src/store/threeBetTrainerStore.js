import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { handKeyToCards } from '../utils/boardEval'
import { get3BetRangeData, get3BetEVInfo } from '../data/threeBetRanges'

// Preflop action order — earlier index = acts first
const PREFLOP_ORDER = {
  UTG: 1, 'UTG+1': 2, MP: 3, HJ: 4, CO: 5, BTN: 6, SB: 7, BB: 8,
}

// Hero only makes sense in positions that can face a raise (not UTG)
export const HERO_POSITIONS = ['UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB']

// Valid raisers = every position that acts strictly before the hero
export const VALID_RAISERS = {
  'UTG+1': ['UTG'],
  MP:      ['UTG', 'UTG+1'],
  HJ:      ['UTG', 'UTG+1', 'MP'],
  CO:      ['UTG', 'UTG+1', 'MP', 'HJ'],
  BTN:     ['UTG', 'UTG+1', 'MP', 'HJ', 'CO'],
  SB:      ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN'],
  BB:      ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB'],
}

// Pick a cell from the 13×13 grid, biased toward non-fold for training value
function pickRandomGridKey(grid) {
  const keys = Object.keys(grid)
  const playable = keys.filter((k) => grid[k].action !== 'fold')
  const folds    = keys.filter((k) => grid[k].action === 'fold')
  if (!playable.length) return keys[Math.floor(Math.random() * keys.length)]
  const pool = Math.random() < 0.6 ? playable : (folds.length ? folds : playable)
  return pool[Math.floor(Math.random() * pool.length)]
}

function deriveIpOop(heroPos, raiserPos) {
  // Postflop order (after preflop) — BB acts last preflop but FIRST postflop
  const POSTFLOP_ORDER = {
    SB: 1, BB: 2, UTG: 3, 'UTG+1': 4, MP: 5, HJ: 6, CO: 7, BTN: 8,
  }
  const h = POSTFLOP_ORDER[heroPos] ?? 5
  const r = POSTFLOP_ORDER[raiserPos] ?? 5
  return h > r ? 'IP' : 'OOP'
}

const useThreeBetTrainerStore = create(
  persist(
    (set, get) => ({
      heroPos: 'BB',
      raiserPos: 'BTN',
      heroPosRandom: false,
      raiserPosRandom: false,
      phase: 'early',
      stack: '21-40',

      currentScenario: null,
      answered: false,

      session: { hands: 0, correct: 0, wrong: 0 },
      history: [],

      setHeroPos: (heroPos) => {
        const raisers = VALID_RAISERS[heroPos] || ['UTG']
        const { raiserPos } = get()
        const validRaiser = raisers.includes(raiserPos) ? raiserPos : raisers[raisers.length - 1]
        set({ heroPos, raiserPos: validRaiser, heroPosRandom: false, currentScenario: null, answered: false })
      },

      setRaiserPos: (raiserPos) =>
        set({ raiserPos, raiserPosRandom: false, currentScenario: null, answered: false }),

      setHeroPosRandom: (heroPosRandom) => set({ heroPosRandom }),
      setRaiserPosRandom: (raiserPosRandom) => set({ raiserPosRandom }),

      setPhase: (phase) => set({ phase }),
      setStack: (stack) => set({ stack }),

      dealNewScenario: () => {
        const { phase, stack, heroPosRandom, raiserPosRandom } = get()
        let { heroPos, raiserPos } = get()

        if (heroPosRandom) {
          heroPos = HERO_POSITIONS[Math.floor(Math.random() * HERO_POSITIONS.length)]
        }

        const raisers = VALID_RAISERS[heroPos] || ['UTG']
        if (raiserPosRandom) {
          raiserPos = raisers[Math.floor(Math.random() * raisers.length)]
        } else if (!raisers.includes(raiserPos)) {
          raiserPos = raisers[raisers.length - 1]
        }

        const grid = get3BetRangeData(phase, heroPos, stack, 7, raiserPos)
        const gridKey = pickRandomGridKey(grid)
        const cell = grid[gridKey]
        const handKey = cell.label
        const correctAction = cell.action // 'fold' | 'call' | '3bet' | 'push'
        const holeCards = handKeyToCards(handKey)

        const evInfo = get3BetEVInfo(handKey, heroPos, phase, stack, correctAction)
        const ipOop = deriveIpOop(heroPos, raiserPos)

        set({
          heroPos,
          raiserPos,
          currentScenario: {
            heroPos,
            raiserPos,
            handKey,
            holeCards,
            correctAction,
            explanation: evInfo.explanation,
            ev: evInfo.ev,
            icm: evInfo.icm,
            ipOop,
            phase,
            stack,
          },
          answered: false,
        })
      },

      playerAction: (action) => {
        const { currentScenario, answered, session, history } = get()
        if (!currentScenario || answered) return

        const { heroPos, raiserPos, handKey, correctAction, phase, stack } = currentScenario
        const isCorrect = action === correctAction

        set({
          answered: true,
          history: [
            ...history,
            {
              heroPos, raiserPos, handKey,
              played: action, correct: correctAction, isCorrect,
              phase, stack,
            },
          ],
          session: {
            hands:   session.hands + 1,
            correct: session.correct + (isCorrect ? 1 : 0),
            wrong:   session.wrong   + (isCorrect ? 0 : 1),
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
      name: 'threebet-trainer-v1',
      partialize: (s) => ({
        heroPos: s.heroPos,
        raiserPos: s.raiserPos,
        heroPosRandom: s.heroPosRandom,
        raiserPosRandom: s.raiserPosRandom,
        phase: s.phase,
        stack: s.stack,
        history: s.history,
        session: s.session,
      }),
    }
  )
)

export default useThreeBetTrainerStore
