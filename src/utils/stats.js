const POSITIONS = ['UTG', 'UTG+1', 'MP', 'CO', 'BTN', 'SB', 'BB']
const PHASES = ['early', 'middle', 'bubble', 'itm', 'final']

export function computeMDAStats(history) {
  const posStats = {}
  const phaseStats = {}
  const errorTypes = {}

  POSITIONS.forEach((p) => (posStats[p] = { total: 0, correct: 0 }))
  PHASES.forEach((p) => (phaseStats[p] = { total: 0, correct: 0 }))

  history.forEach((h) => {
    if (posStats[h.position]) {
      posStats[h.position].total++
      if (h.isCorrect) posStats[h.position].correct++
    }
    if (phaseStats[h.phase]) {
      phaseStats[h.phase].total++
      if (h.isCorrect) phaseStats[h.phase].correct++
    }
    if (!h.isCorrect) {
      const key = `${h.played}_vs_${h.correct}`
      errorTypes[key] = (errorTypes[key] || 0) + 1
    }
  })

  const totalHands = history.length
  const foldRate = totalHands
    ? Math.round((history.filter((h) => h.played === 'fold').length / totalHands) * 100)
    : 0
  const pushRate = totalHands
    ? Math.round((history.filter((h) => h.played === 'push').length / totalHands) * 100)
    : 0
  const correctCount = history.filter((h) => h.isCorrect).length
  const accuracy = totalHands ? Math.round((correctCount / totalHands) * 100) : 0

  const topErrors = Object.entries(errorTypes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k, v]) => {
      const parts = k.split('_vs_')
      return { played: parts[0], correct: parts[1], count: v }
    })

  return {
    posStats: POSITIONS.filter((p) => posStats[p].total > 0).map((p) => ({
      position: p,
      total: posStats[p].total,
      correct: posStats[p].correct,
      pct: Math.round((posStats[p].correct / posStats[p].total) * 100),
    })),
    phaseStats: PHASES.filter((p) => phaseStats[p].total > 0).map((p) => ({
      phase: p,
      total: phaseStats[p].total,
      correct: phaseStats[p].correct,
      pct: Math.round((phaseStats[p].correct / phaseStats[p].total) * 100),
    })),
    topErrors,
    trends: { foldRate, pushRate, accuracy, totalHands },
  }
}
