const ALL_RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']
const SUITS = ['♠', '♥', '♦', '♣']
export const RED_SUITS = ['♥', '♦']

export const PHASE_LABELS = {
  early: 'Early',
  middle: 'Middle',
  bubble: 'Bubble',
  itm: 'ITM',
  final: 'Final',
  hu: 'HU',
}

export const STACK_LABELS = {
  '5-10': '7bb avg',
  '11-20': '15bb avg',
  '21-40': '30bb avg',
  '40+': '50bb avg',
}

export const ICM_LEVELS = {
  early:  { pct: 15, color: '#22c55e', label: 'Baixa' },
  middle: { pct: 35, color: '#84cc16', label: 'Moderada' },
  bubble: { pct: 85, color: '#ef4444', label: 'CRÍTICA' },
  itm:    { pct: 60, color: '#f59e0b', label: 'Alta' },
  final:  { pct: 70, color: '#f97316', label: 'Muito alta' },
  hu:     { pct: 20, color: '#06b6d4', label: 'Mínima' },
}

export const ICM_NOTES = {
  early:  'Início: maximize ganho de fichas. Chip EV domina.',
  middle: 'Médio: equilíbrio entre Chip EV e ICM. Comece a observar stacks.',
  bubble: '⚠️ BOLHA: ICM no máximo! Cada decisão afeta o prêmio. Seja seletivo.',
  itm:    'No dinheiro: ICM ainda importa. Empinar curtos vale mais que fichas.',
  final:  'Mesa final: ICM e diferença de prêmios guiam tudo.',
  hu:     'Heads-up: volte ao Chip EV. Jogue mais mãos e seja agressivo.',
}

export function dealCards() {
  const deck = []
  ALL_RANKS.forEach((r) => SUITS.forEach((s) => deck.push({ r, s })))
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]]
  }

  const c1 = deck[0]
  const c2 = deck[1]
  const i1 = ALL_RANKS.indexOf(c1.r)
  const i2 = ALL_RANKS.indexOf(c2.r)
  const suited = c1.s === c2.s

  let handKey
  if (c1.r === c2.r) handKey = `${c1.r}${c1.r}`
  else if (i1 < i2) handKey = suited ? `${c1.r}${c2.r}s` : `${c1.r}${c2.r}o`
  else handKey = suited ? `${c2.r}${c1.r}s` : `${c2.r}${c1.r}o`

  const minI = Math.min(i1, i2)
  const maxI = Math.max(i1, i2)
  let gridKey
  if (c1.r === c2.r) gridKey = `${minI},${minI}`
  else if (suited) gridKey = `${minI},${maxI}`
  else gridKey = `${maxI},${minI}`

  return { c1, c2, handKey, gridKey }
}

// Gera cartas reais para um handKey específico (ex: "ATo", "KJs", "AA")
export function dealCardsFromHand(handKey) {
  const deck = []
  ALL_RANKS.forEach((r) => SUITS.forEach((s) => deck.push({ r, s })))

  if (handKey.length === 2) {
    const r = handKey[0]
    const idx = ALL_RANKS.indexOf(r)
    const suitPairs = []
    for (let i = 0; i < SUITS.length; i++)
      for (let j = i + 1; j < SUITS.length; j++)
        suitPairs.push([SUITS[i], SUITS[j]])
    const [s1, s2] = suitPairs[Math.floor(Math.random() * suitPairs.length)]
    return { c1: { r, s: s1 }, c2: { r, s: s2 }, handKey, gridKey: `${idx},${idx}` }
  }

  const r1 = handKey[0]
  const r2 = handKey[1]
  const suited = handKey[2] === 's'
  const i1 = ALL_RANKS.indexOf(r1)
  const i2 = ALL_RANKS.indexOf(r2)
  const minI = Math.min(i1, i2)
  const maxI = Math.max(i1, i2)

  if (suited) {
    const suit = SUITS[Math.floor(Math.random() * SUITS.length)]
    return { c1: { r: r1, s: suit }, c2: { r: r2, s: suit }, handKey, gridKey: `${minI},${maxI}` }
  }

  const s1 = SUITS[Math.floor(Math.random() * SUITS.length)]
  const others = SUITS.filter((s) => s !== s1)
  const s2 = others[Math.floor(Math.random() * others.length)]
  return { c1: { r: r1, s: s1 }, c2: { r: r2, s: s2 }, handKey, gridKey: `${maxI},${minI}` }
}

export function getEVInfo(hand, position, phase, stack, action) {
  const isBubble = phase === 'bubble'
  const phaseLabel = PHASE_LABELS[phase] || phase

  const explanations = {
    push: `${hand} é uma mão de all-in obrigatório com ${stack}bb em ${position}. Com stack curto, o fold equity + equity da mão justificam o push. Espere fold da maioria dos oponentes.`,
    raise: `${hand} está no range de abertura de ${position} na fase ${phaseLabel}. Abra para 2-2.5x os blinds. ${isBubble ? '⚠️ Na bolha, considere o ICM antes de abusar da agressão.' : ''}`,
    call: `${hand} é marginal para abertura mas tem equity suficiente para call/limp dependendo do contexto. Use com cautela em posição.`,
    fold: `${hand} está fora do range de ${position} nessa fase. A mão não tem equity suficiente frente ao range de call dos oponentes.`,
  }

  const icmLevels = {
    early: 'Baixo — Chip EV domina',
    middle: 'Moderado',
    bubble: 'ALTO — Preserve stack!',
    itm: 'Médio-alto',
    final: 'Alto',
    hu: 'Minimal (HU)',
  }

  return {
    explanation: explanations[action] || 'Consulte o range completo no grid acima.',
    ev: `EV estimado: ${action === 'fold' ? '0' : action === 'push' ? '+1.2 a +3.5bb' : '+0.8 a +2.2bb'}`,
    icm: icmLevels[phase] || '—',
    rangePos: `Top ${action === 'push' ? '30' : '40'}% de mãos em ${position}`,
  }
}
