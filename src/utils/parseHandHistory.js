import { getRangeData } from '../data/ranges'
import { get3BetRangeData } from '../data/threeBetRanges'

const POSITION_FROM_BTN = ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'MP', 'HJ', 'CO']

const ALL_RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']

function stackRange(stackBB) {
  if (stackBB <= 10) return '5-10'
  if (stackBB <= 20) return '11-20'
  if (stackBB <= 40) return '21-40'
  return '40+'
}

// Parse raw cards string (e.g. "Ah 3h") into { handKey, gridKey } or null.
function parseCards(rawCards) {
  const parts = rawCards.trim().split(/\s+/)
  if (parts.length !== 2) return null

  const r1 = parts[0][0].toUpperCase()
  const s1 = parts[0][1]
  const r2 = parts[1][0].toUpperCase()
  const s2 = parts[1][1]
  const i1 = ALL_RANKS.indexOf(r1)
  const i2 = ALL_RANKS.indexOf(r2)
  if (i1 === -1 || i2 === -1) return null

  const suited = s1 === s2
  const minI   = Math.min(i1, i2)
  const maxI   = Math.max(i1, i2)
  const highR  = ALL_RANKS[minI]
  const lowR   = ALL_RANKS[maxI]

  let handKey, gridKey
  if (i1 === i2) {
    handKey = `${r1}${r1}`;        gridKey = `${minI},${minI}`
  } else if (suited) {
    handKey = `${highR}${lowR}s`;  gridKey = `${minI},${maxI}`
  } else {
    handKey = `${highR}${lowR}o`;  gridKey = `${maxI},${minI}`
  }
  return { handKey, gridKey }
}

// Open-range spot (no prior raise, not BB).
function computeGTO(rawCards, position, stackBB, tableSize) {
  if (position === 'BB' || position === '?') return null
  const parsed = parseCards(rawCards)
  if (!parsed) return null
  const grid      = getRangeData('early', position, stackRange(stackBB), tableSize)
  const gtoAction = grid[parsed.gridKey]?.action || 'fold'
  return { handKey: parsed.handKey, gtoAction, scenario: 'open' }
}

// Vs-raise spot (someone raised before hero, any position including BB).
function computeGTO3Bet(rawCards, position, stackBB, tableSize) {
  if (position === '?') return null
  const parsed = parseCards(rawCards)
  if (!parsed) return null
  const grid      = get3BetRangeData('early', position, stackRange(stackBB), tableSize)
  const gtoAction = grid[parsed.gridKey]?.action || 'fold'
  return { handKey: parsed.handKey, gtoAction, scenario: 'vsRaise' }
}

function calcPosition(heroSeat, btnSeat, seatNums) {
  const n = seatNums.length
  const btnIdx = seatNums.indexOf(btnSeat)
  const heroIdx = seatNums.indexOf(heroSeat)
  if (heroIdx === -1 || btnIdx === -1) return '?'
  const steps = ((heroIdx - btnIdx) + n) % n
  return POSITION_FROM_BTN[steps] ?? `EP${steps - 3}`
}

const SUIT_SYM = { s: '♠', h: '♥', d: '♦', c: '♣' }
function fmtCard(c) {
  // "Ah" → "A♥"
  const rank = c[0].toUpperCase()
  const suit = SUIT_SYM[c[1]] || c[1]
  return `${rank}${suit}`
}

function fmtCards(str) {
  return str.trim().split(/\s+/).map(fmtCard).join('')
}

function parseHand(handText, heroName) {
  // Blinds — aceita formato com ou sem ante: (100/200) ou (100/200/25)
  const blindM = handText.match(/Level (\w+) \((\d+)\/(\d+)(?:\/\d+)?\)/)
  if (!blindM) return { _skip: 'sem_level' }
  const bb = parseInt(blindM[3])
  const level = blindM[1]

  // Table size
  const tableM = handText.match(/(\d+)-max/)
  const tableSize = tableM ? parseInt(tableM[1]) : 9

  // Button
  const btnM = handText.match(/Seat #(\d+) is the button/)
  const btnSeat = btnM ? parseInt(btnM[1]) : null

  // Seats
  const seats = new Map()
  for (const m of handText.matchAll(/Seat (\d+): (\S+) \((\d+) in chips\)/g)) {
    seats.set(parseInt(m[1]), { name: m[2], chips: parseInt(m[3]) })
  }
  const seatNums = [...seats.keys()].sort((a, b) => a - b)

  // Hero
  let heroSeat = null
  for (const [num, data] of seats) {
    if (data.name === heroName) { heroSeat = num; break }
  }
  if (!heroSeat) return { _skip: 'heroi_ausente' }

  // Hero cards
  const cardsM = handText.match(new RegExp(`Dealt to ${heroName} \\[([^\\]]+)\\]`))
  if (!cardsM) return { _skip: 'sit_out' }
  const rawCardsStr = cardsM[1]
  const heroCards   = fmtCards(rawCardsStr)

  // Position
  const position = calcPosition(heroSeat, btnSeat, seatNums)
  const stackBB = Math.round(seats.get(heroSeat).chips / bb)
  const numPlayers = seats.size

  // Board
  const flopM  = handText.match(/\*\*\* FLOP \*\*\* \[([^\]]+)\]/)
  const turnM  = handText.match(/\*\*\* TURN \*\*\* \[[^\]]+\] \[([^\]]+)\]/)
  const riverM = handText.match(/\*\*\* RIVER \*\*\* \[[^\]]+\] \[([^\]]+)\]/)
  const flop  = flopM  ? fmtCards(flopM[1])  : null
  const turn  = turnM  ? fmtCard(turnM[1])   : null
  const river = riverM ? fmtCard(riverM[1])  : null

  // Detect if someone raised/bet BEFORE hero's first preflop action
  // (distinguishes "missed open" from "folded to a raise")
  let raisedBeforeHero = false
  {
    let inPre = false
    for (const line of handText.split('\n')) {
      if (line.includes('*** HOLE CARDS'))    { inPre = true; continue }
      if (line.startsWith('*** FLOP') || line.startsWith('*** SUMMARY')) break
      if (!inPre) continue
      if (line.startsWith(`${heroName}: `)) break  // hero acted — stop scanning
      if (line.includes(' raises ') || line.includes(' bets ')) raisedBeforeHero = true
    }
  }

  // Hero actions per street
  const actions = []
  let street = 'PRÉ'
  for (const line of handText.split('\n')) {
    if (line.startsWith('*** FLOP'))      { street = 'FLOP'; continue }
    if (line.startsWith('*** TURN'))      { street = 'TURN'; continue }
    if (line.startsWith('*** RIVER'))     { street = 'RIVER'; continue }
    if (line.startsWith('*** SHOW DOWN') || line.startsWith('*** SUMMARY')) break

    if (!line.startsWith(`${heroName}: `)) continue
    const act = line.slice(heroName.length + 2)

    if (act.startsWith('folds')) {
      actions.push(`${street}:FOLD`)
    } else if (act.startsWith('checks')) {
      actions.push(`${street}:CHECK`)
    } else if (act.startsWith('calls')) {
      const v = act.match(/calls (\d+)/)?.[1]
      actions.push(`${street}:CALL ${v ? +(parseInt(v) / bb).toFixed(1) : '?'}BB`)
    } else if (act.startsWith('bets')) {
      const v = act.match(/bets (\d+)/)?.[1]
      actions.push(`${street}:BET ${v ? +(parseInt(v) / bb).toFixed(1) : '?'}BB`)
    } else if (act.startsWith('raises')) {
      const v = act.match(/to (\d+)/)?.[1]
      actions.push(`${street}:RAISE→${v ? +(parseInt(v) / bb).toFixed(1) : '?'}BB`)
    } else if (act.includes('all-in')) {
      actions.push(`${street}:ALL-IN`)
    }
  }

  // Result
  const wonM = handText.match(new RegExp(`${heroName} collected (\\d+)`))
  const won = wonM ? +(parseInt(wonM[1]) / bb).toFixed(1) : null

  // Board string
  const board = [flop, turn, river].filter(Boolean).join(' ')

  // GTO analysis: open range if no prior raise, vs-raise range otherwise
  const gtoOpen = raisedBeforeHero
    ? computeGTO3Bet(rawCardsStr, position, stackBB, tableSize)
    : computeGTO(rawCardsStr, position, stackBB, tableSize)

  return { level, bb, stackBB, numPlayers, position, heroCards, board, actions, won, gtoOpen, raisedBeforeHero }
}

/**
 * Parses a PokerStars multi-hand history and returns a compact text
 * summary of only the hero's decisions.
 */
export function compactHandHistory(rawText, heroName) {
  const handBlocks = rawText
    .split(/(?=PokerStars Hand #)/)
    .filter(b => b.includes('PokerStars Hand #'))

  const lines = []
  let handsFound = 0
  let handsWithCards = 0
  const skipReasons = {}

  for (const block of handBlocks) {
    handsFound++
    const h = parseHand(block, heroName)
    if (!h || h._skip) {
      const reason = h?._skip || 'desconhecido'
      skipReasons[reason] = (skipReasons[reason] || 0) + 1
      continue
    }
    handsWithCards++

    const actStr    = h.actions.join(' | ')
    const boardStr  = h.board ? ` Board:${h.board}` : ''
    const resultStr = h.won !== null ? ` → +${h.won}BB` : ''

    // Emit tag ONLY when hero folded but GTO says NOT to fold (errors only).
    // Correct folds get no tag — avoids false positives in AI leak analysis.
    const ACTION_LABEL = { raise: 'ABRIR', push: 'PUSH', '3bet': '3BET', call: 'CALL', limp: 'LIMPAR' }
    const isPreFoldError = h.actions[0] === 'PRÉ:FOLD' && h.gtoOpen && h.gtoOpen.gtoAction !== 'fold'
    const gtoTag = isPreFoldError
      ? ` [${ACTION_LABEL[h.gtoOpen.gtoAction] || 'ABRIR'}(${h.gtoOpen.scenario === 'vsRaise' ? 'vsRaise' : 'open'}):${h.gtoOpen.handKey}]`
      : ''

    lines.push(
      `[${handsWithCards}] Lv${h.level}(${h.bb}BB) ${h.numPlayers}max | ` +
      `${h.position} ${h.stackBB}BB | ` +
      `${h.heroCards}${boardStr} | ` +
      `${actStr || 'sem ação'}${gtoTag}${resultStr}`
    )
  }

  const skipSummary = Object.entries(skipReasons)
    .map(([k, v]) => {
      if (k === 'sit_out') return `${v} sit-out (sem cartas)`
      if (k === 'heroi_ausente') return `${v} sem herói na mesa`
      if (k === 'sem_level') return `${v} formato de nível desconhecido`
      return `${v} ${k}`
    })
    .join(', ')

  const handsSkipped = handsFound - handsWithCards
  const skipInfo = handsSkipped > 0 ? ` | Ignoradas: ${handsSkipped} (${skipSummary})` : ''

  const header =
    `Herói: ${heroName} | ${handsWithCards} mãos jogadas de ${handsFound} no histórico${skipInfo}\n` +
    `Formato: [#] Nível(BB) jogadores | Posição Stack | Cartas Board | Ações → Resultado\n\n`

  return header + lines.join('\n')
}

/**
 * Extracts all PokerStars Hand IDs from a raw history.
 * Returns a Set of string IDs.
 */
export function extractHandIds(rawText) {
  const ids = new Set()
  if (!rawText) return ids
  const re = /PokerStars Hand #(\d+)/g
  let m
  while ((m = re.exec(rawText)) !== null) ids.add(m[1])
  return ids
}

/**
 * Splits raw text into hand blocks, drops blocks whose ID is in `excludeIds`,
 * and returns the deduplicated text plus counts.
 * Internal duplicates (same ID appearing twice in `rawText`) are also collapsed.
 */
export function dedupeHands(rawText, excludeIds = new Set()) {
  if (!rawText || !rawText.trim()) {
    return { text: '', addedCount: 0, duplicateCount: 0, addedIds: [] }
  }
  const blocks = rawText.split(/(?=PokerStars Hand #)/)
  const seen = new Set(excludeIds)
  const kept = []
  const addedIds = []
  let duplicateCount = 0
  let preamble = ''

  for (const block of blocks) {
    const m = block.match(/PokerStars Hand #(\d+)/)
    if (!m) {
      preamble += block
      continue
    }
    const id = m[1]
    if (seen.has(id)) {
      duplicateCount++
      continue
    }
    seen.add(id)
    addedIds.push(id)
    kept.push(block)
  }

  const text = (preamble + kept.join('')).replace(/^\s+|\s+$/g, '')
  return { text, addedCount: kept.length, duplicateCount, addedIds }
}

/**
 * Tries to detect the hero name from the hand history.
 * Returns the most frequent "Dealt to" name.
 */
export function detectHeroName(rawText) {
  const matches = [...rawText.matchAll(/Dealt to (\S+) \[/g)]
  if (!matches.length) return null
  const counts = {}
  for (const m of matches) {
    counts[m[1]] = (counts[m[1]] || 0) + 1
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]
}
