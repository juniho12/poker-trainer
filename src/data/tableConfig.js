// Posições por tamanho de mesa
export const POSITIONS_BY_SIZE = {
  6: ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  7: ['UTG', 'UTG+1', 'MP', 'CO', 'BTN', 'SB', 'BB'],
  8: ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  9: ['UTG', 'UTG+1', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
}

/**
 * Calcula os ângulos dos assentos dinamicamente, mantendo o hero sempre
 * no centro inferior (270°) — estilo GGPoker/PokerStars.
 * Os demais jogadores se distribuem uniformemente no sentido horário a partir do hero,
 * seguindo a ordem de ação pré-flop.
 *
 * coord: x = cx + rx*cos(θ), y = cy - ry*sin(θ)
 * Horário visualmente = ângulo DECRESCENTE na fórmula acima.
 */
export function computeSeatingAngles(positions, heroPosition) {
  const N       = positions.length
  const heroIdx = positions.indexOf(heroPosition)
  const step    = 360 / N
  const result  = {}
  positions.forEach((pos, i) => {
    const stepsClockwise = (i - heroIdx + N) % N
    result[pos] = ((270 - stepsClockwise * step) + 360) % 360
  })
  return result
}

/**
 * Número de posições que agem DEPOIS deste jogador (BB exclusive).
 * É o principal determinante de quão apertada deve ser a range de abertura.
 *   BTN = 2 (SB, BB)
 *   CO  = 3 (BTN, SB, BB)
 *   UTG 6-max = 5 = UTG+1 7-max = LJ 9-max  →  mesma faixa de abertura
 */
export function getSlotsLeft(tableSize, position) {
  const positions = POSITIONS_BY_SIZE[tableSize] || POSITIONS_BY_SIZE[7]
  const idx = positions.indexOf(position)
  if (idx === -1) return 3
  return positions.length - 1 - idx
}

/**
 * Converte slotsLeft → chave usada nas tabelas de range.
 * Posições com o mesmo número de oponentes após elas usam a mesma chave.
 */
export function getRangeKey(tableSize, position) {
  const slots = getSlotsLeft(tableSize, position)
  const map = {
    0: 'BB',
    1: 'SB',
    2: 'BTN',
    3: 'CO',
    4: 'MP',
    5: 'UTG+1',
    6: 'UTG',
    7: 'UTG_8',  // UTG em 8-max / UTG+1 em 9-max  (~15%)
    8: 'UTG_9',  // UTG em 9-max                   (~13%)
  }
  return map[slots] ?? 'UTG_9'
}

/**
 * Seleciona a posição do raiser para o cenário vsRaise.
 *
 * REGRA FUNDAMENTAL: o raiser DEVE ter agido ANTES do hero na ordem pré-flop.
 * Ordem pré-flop: UTG → UTG+1 → MP → LJ → HJ → CO → BTN → SB → BB
 * Portanto, raisers válidos = posições com índice < heroIdx no array.
 *
 * Se hero=UTG (primeiro a agir), nenhum raiser é válido → retorna null.
 * O chamador deve tratar null desabilitando vsRaise ou exibindo aviso.
 */
export function pickRaiser(tableSize, heroPosition) {
  const positions = POSITIONS_BY_SIZE[tableSize] || POSITIONS_BY_SIZE[7]
  const heroIdx   = positions.indexOf(heroPosition)

  // UTG ou posição inválida: ninguém age antes → sem raiser
  if (heroIdx <= 0) return null

  // Raisers válidos = todos que agem ANTES do hero pré-flop
  const validRaisers = positions.slice(0, heroIdx)

  // Prefere late position (CO, HJ, MP...) dentro dos válidos — mais realista para torneios
  const preferred = ['CO', 'HJ', 'MP', 'LJ', 'UTG+1', 'BTN', 'UTG']
  for (const pref of preferred) {
    if (validRaisers.includes(pref)) return pref
  }

  // Fallback: último da lista de válidos (o mais "late" disponível)
  return validRaisers.at(-1) ?? null
}

/** Tamanho padrão do raise por posição do raiser (em múltiplos de BB) */
export function getRaiseSize(tableSize, raiserPos) {
  const slots = getSlotsLeft(tableSize, raiserPos)
  return slots <= 3 ? 2.5 : 3.0
}
