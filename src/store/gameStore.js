import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { getRangeData, normalizeStack } from '../data/ranges'
import { get3BetRangeData } from '../data/threeBetRanges'
import { dealCards, dealCardsFromHand } from '../utils/poker'
import { POSITIONS_BY_SIZE, pickRaiser } from '../data/tableConfig'

// focusHands: array de handKeys como ["ATo","KJo","Q9s"]. Se fornecido,
// 70% das vezes sorteia uma dessas mãos (forçando o treino no exato erro do jogador).
function pickHand(phase, position, stack, scenario, tableSize, focusHands) {
  const useFocus = focusHands?.length > 0 && Math.random() < 0.7
  const { c1, c2, handKey, gridKey } = useFocus
    ? dealCardsFromHand(focusHands[Math.floor(Math.random() * focusHands.length)])
    : dealCards()

  // blindWar: SB usa range de open (como 'open'), BB usa range vsRaise com raiser = SB
  const isBlindWar = scenario === 'blindWar'
  const isBBvsRaise = isBlindWar && position === 'BB'

  const raiserPos = scenario === 'vsRaise'
    ? pickRaiser(tableSize, position)
    : isBBvsRaise ? 'SB' : null

  const useVsRaiseGrid = scenario === 'vsRaise' || isBBvsRaise
  const grid = useVsRaiseGrid
    ? get3BetRangeData(phase, position, stack, tableSize, raiserPos)
    : getRangeData(phase, position, stack, tableSize)

  const correctAction = grid[gridKey]?.action || 'fold'
  return { c1, c2, handKey, gridKey, correctAction, raiserPos }
}

const useGameStore = create(
  persist(
    (set, get) => ({
      tableSize: 7,
      tournamentType: 'regular',
      phase: 'early',
      position: 'UTG',
      stack: '11-20',
      scenario: 'open',
      positionRandom: false,
      stackRandom: false,
      focusHands: [],

      drillMode: null, // { active, sessionId, drillId, title, handsLeft, correct, wrong, completed }

      currentHand: null,
      answered: false,

      history: [],
      session: { hands: 0, correct: 0, wrong: 0 },

      activeTab: 'trainer',
      activeInnerTab: 'history',

      cbetPos: 'IP',
      cbetBoard: 'dry',
      cbetSPR: 'mid',

      setTableSize: (tableSize) => {
        const positions = POSITIONS_BY_SIZE[tableSize] || POSITIONS_BY_SIZE[7]
        const { position } = get()
        const validPosition = positions.includes(position) ? position : positions[0]
        set({ tableSize, position: validPosition, currentHand: null, answered: false })
      },
      setTournamentType: (tournamentType) => set({ tournamentType }),
      setPhase: (phase) => set({ phase }),
      setPosition: (position) => set({ position, positionRandom: false }),
      setStack: (stack) => set({ stack, stackRandom: false }),
      setScenario: (scenario) => {
        const { position } = get()
        let fixedPosition = position
        // BB não tem open range — mover para BTN no cenário open
        if (scenario === 'open' && position === 'BB') fixedPosition = 'BTN'
        // blindWar: apenas SB e BB são válidos — default para SB se posição inválida
        if (scenario === 'blindWar' && position !== 'SB' && position !== 'BB') fixedPosition = 'SB'
        set({ scenario, position: fixedPosition, currentHand: null, answered: false })
      },
      setPositionRandom: (positionRandom) => set({ positionRandom }),
      setStackRandom: (stackRandom) => set({ stackRandom }),
      setFocusHands: (focusHands) => set({ focusHands }),

      startDrill: (sessionId, drillId, title) => set({
        drillMode: { active: true, sessionId, drillId, title: title || '', handsLeft: 10, correct: 0, wrong: 0, completed: false },
      }),

      endDrill: () => set({ drillMode: null, focusHands: [] }),
      setActiveTab: (activeTab) => set({ activeTab }),
      setActiveInnerTab: (activeInnerTab) => set({ activeInnerTab }),
      setCbetPos: (cbetPos) => set({ cbetPos }),
      setCbetBoard: (cbetBoard) => set({ cbetBoard }),
      setCbetSPR: (cbetSPR) => set({ cbetSPR }),

      dealNewHand: () => {
        const { phase, scenario, positionRandom, stackRandom, tableSize, focusHands } = get()
        const allPositions = POSITIONS_BY_SIZE[tableSize] || POSITIONS_BY_SIZE[7]
        // Filtrar posições válidas por cenário
        const validPositions = scenario === 'open'
          ? allPositions.filter(p => p !== 'BB')
          : scenario === 'blindWar'
            ? ['SB', 'BB']
            : allPositions
        const allStacks = ['5-10', '11-20', '21-40', '40+']
        let { position, stack } = get()
        if (positionRandom) position = validPositions[Math.floor(Math.random() * validPositions.length)]
        if (stackRandom)    stack    = allStacks[Math.floor(Math.random() * allStacks.length)]
        set({
          position, stack,
          currentHand: pickHand(phase, position, stack, scenario, tableSize, focusHands),
          answered: false,
        })
      },

      playerAction: (action) => {
        const { currentHand, answered, session, history, phase, position, stack, tournamentType, scenario, drillMode } = get()
        if (!currentHand || answered) return

        const { handKey, correctAction } = currentHand
        // A 5-10bb e 11-20bb vsRaise/blindWar o UI só mostra FOLD e ALL-IN.
        // Mãos marcadas como 'call' no grid devem aceitar 'push' como correto
        // (call-all-in é equivalente a call quando não há tamanho menor disponível).
        const isShortStackVsRaise = (stack === '5-10' || stack === '11-20') &&
          (scenario === 'vsRaise' || scenario === 'blindWar')
        const isCorrect =
          action === correctAction ||
          (action === 'push' && correctAction === '3bet') ||
          (action === '3bet' && correctAction === 'push') ||
          (action === 'push' && correctAction === 'raise') ||
          (action === 'raise' && correctAction === 'push') ||
          (isShortStackVsRaise && action === 'push' && correctAction === 'call')

        let newDrillMode = drillMode
        if (drillMode?.active) {
          const handsLeft = drillMode.handsLeft - 1
          newDrillMode = {
            ...drillMode,
            handsLeft,
            correct: drillMode.correct + (isCorrect ? 1 : 0),
            wrong: drillMode.wrong + (isCorrect ? 0 : 1),
            completed: handsLeft <= 0,
          }
        }

        set({
          answered: true,
          drillMode: newDrillMode,
          history: [
            ...history,
            { hand: handKey, position, phase, stack, played: action, correct: correctAction, isCorrect, tournament: tournamentType, scenario },
          ],
          session: {
            hands: session.hands + 1,
            correct: session.correct + (isCorrect ? 1 : 0),
            wrong: session.wrong + (isCorrect ? 0 : 1),
          },
        })
      },

      resetSession: () =>
        set({ session: { hands: 0, correct: 0, wrong: 0 }, history: [], currentHand: null, answered: false }),
    }),
    {
      name: 'poker-trainer-v2',
      partialize: (state) => ({
        history: state.history,
        session: state.session,
        tableSize: state.tableSize,
        tournamentType: state.tournamentType,
        phase: state.phase,
        position: state.position,
        stack: state.stack,
        scenario: state.scenario,
        positionRandom: state.positionRandom,
        stackRandom: state.stackRandom,
      }),
      // Sanitize stack value when rehydrating from localStorage
      onRehydrateStorage: () => (state) => {
        if (state && state.stack) {
          state.stack = normalizeStack(state.stack)
        }
      },
    }
  )
)

export default useGameStore
