// Board generation, texture classification, and hand strength evaluation
// Card format: { r: 'A', s: '♠' } — same as existing trainer

const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']
const SUITS = ['♠', '♥', '♦', '♣']

const RANK_VAL = {
  A: 14, K: 13, Q: 12, J: 11, T: 10,
  9: 9, 8: 8, 7: 7, 6: 6, 5: 5, 4: 4, 3: 3, 2: 2,
}

function val(card) { return RANK_VAL[card.r] }

function makeDeck() {
  const deck = []
  RANKS.forEach(r => SUITS.forEach(s => deck.push({ r, s })))
  return deck
}

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ─── BOARD TEXTURE CLASSIFIER ────────────────────────────────────────────────

export function classifyTexture(board) {
  const vals = board.map(val).sort((a, b) => b - a)
  const suits = board.map(c => c.s)
  const ranks = board.map(c => c.r)

  // Paired board
  if (ranks[0] === ranks[1] || ranks[1] === ranks[2] || ranks[0] === ranks[2]) return 'paired'

  // Monotone (all same suit)
  if (suits[0] === suits[1] && suits[1] === suits[2]) return 'monotone'

  const suitCount = suits.reduce((acc, s) => { acc[s] = (acc[s] || 0) + 1; return acc }, {})
  const twoTone = Math.max(...Object.values(suitCount)) >= 2
  const span = vals[0] - vals[2]

  // Connected (span <= 3, like 8-7-6)
  if (span <= 3) return 'connected'
  // Wet (connected + 2-tone, or high two-tone connected)
  if (span <= 5 && twoTone && vals[0] >= 8) return 'wet'
  // Low dry
  if (vals[0] <= 9) return 'dry_low'
  return 'dry_high'
}

// ─── BOARD GENERATOR ─────────────────────────────────────────────────────────

function generateBoard(texture, pool) {
  const byRank = {}
  const bySuit = {}
  pool.forEach(c => {
    ;(byRank[c.r] = byRank[c.r] || []).push(c)
    ;(bySuit[c.s] = bySuit[c.s] || []).push(c)
  })
  const sl = shuffle(pool)

  switch (texture) {
    case 'dry_high': {
      // Top card J+, rainbow, spread >= 4
      for (let i = 0; i < sl.length - 2; i++) {
        const c1 = sl[i]
        if (val(c1) < 11) continue
        for (let j = i + 1; j < sl.length - 1; j++) {
          const c2 = sl[j]
          if (c2.s === c1.s || c2.r === c1.r || val(c2) > val(c1) - 3) continue
          for (let k = j + 1; k < sl.length; k++) {
            const c3 = sl[k]
            if (c3.s === c1.s || c3.s === c2.s || c3.r === c1.r || c3.r === c2.r) continue
            if (Math.abs(val(c3) - val(c2)) < 2) continue
            if (val(c1) - val(c3) >= 4) return [c1, c2, c3]
          }
        }
      }
      return null
    }

    case 'dry_low': {
      // All cards <= 9, rainbow, spread >= 4
      for (let i = 0; i < sl.length - 2; i++) {
        const c1 = sl[i]
        if (val(c1) > 9) continue
        for (let j = i + 1; j < sl.length - 1; j++) {
          const c2 = sl[j]
          if (c2.s === c1.s || c2.r === c1.r || val(c2) > 9) continue
          for (let k = j + 1; k < sl.length; k++) {
            const c3 = sl[k]
            if (c3.s === c1.s || c3.s === c2.s || c3.r === c1.r || c3.r === c2.r || val(c3) > 9) continue
            const vs = [val(c1), val(c2), val(c3)].sort((a, b) => a - b)
            if (vs[2] - vs[0] >= 4) return [c1, c2, c3]
          }
        }
      }
      return null
    }

    case 'wet': {
      // Span 4-5, 2 same suit, top card >= 8
      for (let i = 0; i < sl.length - 2; i++) {
        const c1 = sl[i]
        if (val(c1) < 8) continue
        for (let j = i + 1; j < sl.length - 1; j++) {
          const c2 = sl[j]
          if (c2.r === c1.r) continue
          for (let k = j + 1; k < sl.length; k++) {
            const c3 = sl[k]
            if (c3.r === c1.r || c3.r === c2.r) continue
            const vs = [val(c1), val(c2), val(c3)].sort((a, b) => a - b)
            const span = vs[2] - vs[0]
            if (span < 4 || span > 5) continue
            const suits = [c1.s, c2.s, c3.s]
            const sc = suits.reduce((a, s) => { a[s] = (a[s] || 0) + 1; return a }, {})
            if (Math.max(...Object.values(sc)) >= 2 && Math.max(...Object.values(sc)) < 3) return [c1, c2, c3]
          }
        }
      }
      return null
    }

    case 'paired': {
      const ranks = Object.keys(byRank).filter(r => byRank[r].length >= 2)
      if (!ranks.length) return null
      const rank = ranks[Math.floor(Math.random() * ranks.length)]
      const pair = shuffle(byRank[rank]).slice(0, 2)
      const others = pool.filter(c => c.r !== rank)
      if (!others.length) return null
      return [pair[0], pair[1], others[Math.floor(Math.random() * others.length)]]
    }

    case 'monotone': {
      const suits = Object.keys(bySuit).filter(s => bySuit[s].length >= 3)
      if (!suits.length) return null
      const suit = suits[Math.floor(Math.random() * suits.length)]
      return shuffle(bySuit[suit]).slice(0, 3)
    }

    case 'connected': {
      // Span <= 3
      for (let i = 0; i < sl.length - 2; i++) {
        const c1 = sl[i]
        for (let j = i + 1; j < sl.length - 1; j++) {
          const c2 = sl[j]
          if (c2.r === c1.r) continue
          for (let k = j + 1; k < sl.length; k++) {
            const c3 = sl[k]
            if (c3.r === c1.r || c3.r === c2.r) continue
            const vs = [val(c1), val(c2), val(c3)].sort((a, b) => a - b)
            if (vs[2] - vs[0] <= 3) return [c1, c2, c3]
          }
        }
      }
      return null
    }

    default: return null
  }
}

// ─── HAND STRENGTH EVALUATOR ─────────────────────────────────────────────────

export function evaluateStrength(h1, h2, board) {
  const bv = board.map(val).sort((a, b) => b - a)
  const h1v = val(h1), h2v = val(h2)
  const isPocketPair = h1v === h2v

  // ── MADE HANDS ──────────────────────────────────────────────────────────────
  // Set
  if (isPocketPair && bv.includes(h1v)) return 'top_pair_plus'
  // Overpair
  if (isPocketPair && h1v > bv[0]) return 'top_pair_plus'
  // Underpair (pocket pair below top card, misses board)
  if (isPocketPair) return 'bottom_pair'

  const h1Hits = bv.filter(v => v === h1v)
  const h2Hits = bv.filter(v => v === h2v)

  // Two pair
  if (h1Hits.length && h2Hits.length) return 'top_pair_plus'
  // Top pair
  if (h1Hits.length && h1v === bv[0]) return 'top_pair_plus'
  if (h2Hits.length && h2v === bv[0]) return 'top_pair_plus'
  // Middle pair
  if (h1Hits.length && bv.length > 1 && h1v === bv[1]) return 'middle_pair'
  if (h2Hits.length && bv.length > 1 && h2v === bv[1]) return 'middle_pair'
  // Bottom pair
  if (h1Hits.length || h2Hits.length) return 'bottom_pair'

  // ── FLUSH (COMPLETO) ────────────────────────────────────────────────────────
  // 2 hole + 3 board = 5 cards: se todos do mesmo naipe → flush feito
  const allSuits = [h1.s, h2.s, ...board.map(c => c.s)]
  const sc = allSuits.reduce((a, s) => { a[s] = (a[s] || 0) + 1; return a }, {})
  const maxSuitCount = Math.max(...Object.values(sc))
  if (maxSuitCount >= 5) return 'flush_made'

  // ── FLUSH DRAW ──────────────────────────────────────────────────────────────
  if (maxSuitCount >= 4) return 'flush_draw'

  // ── STRAIGHT DRAW ───────────────────────────────────────────────────────────
  const allVals = [...new Set([h1v, h2v, ...bv])].sort((a, b) => a - b)

  // Wheel: treat A as 1 as well
  const withWheel = allVals.includes(14)
    ? [...new Set([...allVals, 1])].sort((a, b) => a - b)
    : allVals

  let oesd = false
  let gutshot = false

  for (let i = 0; i <= withWheel.length - 4; i++) {
    const w = withWheel.slice(i, i + 4)
    const span = w[3] - w[0]
    // Check that these 4 cards are unique (no gaps beyond 1)
    const gaps = w.slice(1).map((v, idx) => v - w[idx])
    const maxGap = Math.max(...gaps)
    if (span === 3 && maxGap === 1) { oesd = true; break }
    if (span === 4 && maxGap <= 2) gutshot = true
  }

  if (oesd) return 'oesd'
  if (gutshot) return 'gutshot'

  // ── OVERCARDS ───────────────────────────────────────────────────────────────
  const overcards = [h1v, h2v].filter(v => v > bv[0]).length
  if (overcards >= 2) return 'two_overcards'
  if (overcards === 1) return 'one_overcard'

  return 'nothing'
}

// ─── MAIN ENTRY POINT ────────────────────────────────────────────────────────

const TEXTURES = ['dry_high', 'dry_low', 'wet', 'paired', 'monotone', 'connected']

export function dealCbetScenario() {
  const texture = TEXTURES[Math.floor(Math.random() * TEXTURES.length)]
  return dealWithTexture(texture)
}

export function dealWithTexture(targetTexture) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const deck = shuffle(makeDeck())
    const h1 = deck[0]
    const h2 = deck[1]
    const pool = deck.slice(2)

    const board = generateBoard(targetTexture, pool)
    if (!board) continue

    // Verify no overlap between hole cards and board
    const used = new Set(board.map(c => `${c.r}${c.s}`))
    if (used.has(`${h1.r}${h1.s}`) || used.has(`${h2.r}${h2.s}`)) continue

    const actualTexture = classifyTexture(board)
    const strength = evaluateStrength(h1, h2, board)

    return { holeCards: [h1, h2], boardCards: board, boardTexture: actualTexture, handStrength: strength }
  }

  // Fallback: pure random
  const deck = shuffle(makeDeck())
  const board = [deck[2], deck[3], deck[4]]
  return {
    holeCards: [deck[0], deck[1]],
    boardCards: board,
    boardTexture: classifyTexture(board),
    handStrength: evaluateStrength(deck[0], deck[1], board),
  }
}

// ─── RANGE-AWARE DEALING ─────────────────────────────────────────────────────

// Convert a hand key string ('AKs', 'AKo', 'AA') to two card objects with random suits.
export function handKeyToCards(key) {
  if (!key) return null

  // Pocket pair: 'AA', 'KK', etc. (length 2, same char repeated)
  if (key.length === 2 && key[0] === key[1]) {
    const r = key[0]
    const suits = shuffle([...SUITS])
    return [{ r, s: suits[0] }, { r, s: suits[1] }]
  }

  // Suited: 'AKs', 'T9s', etc.
  if (key.endsWith('s') && key.length === 3) {
    const r1 = key[0], r2 = key[1]
    const s = SUITS[Math.floor(Math.random() * SUITS.length)]
    return [{ r: r1, s }, { r: r2, s }]
  }

  // Offsuit: 'AKo', 'T9o', etc.
  if (key.endsWith('o') && key.length === 3) {
    const r1 = key[0], r2 = key[1]
    const suits = shuffle([...SUITS])
    return [{ r: r1, s: suits[0] }, { r: r2, s: suits[1] }]
  }

  return null
}

// Pick a random hand key from a list and materialise it to card objects.
export function dealHandFromRange(handKeys) {
  if (!handKeys || !handKeys.length) return null
  const key = handKeys[Math.floor(Math.random() * handKeys.length)]
  return handKeyToCards(key)
}

// Generate a board for pre-selected hole cards, avoiding those specific cards.
// targetTexture: one of TEXTURES values, or 'any' for random.
export function dealBoardForCards(h1, h2, targetTexture, extraBlocked = []) {
  const blocked = new Set([`${h1.r}${h1.s}`, `${h2.r}${h2.s}`])
  extraBlocked.forEach(c => blocked.add(`${c.r}${c.s}`))

  for (let attempt = 0; attempt < 50; attempt++) {
    const pool = shuffle(makeDeck()).filter(c => !blocked.has(`${c.r}${c.s}`))

    const texture = (!targetTexture || targetTexture === 'any')
      ? TEXTURES[Math.floor(Math.random() * TEXTURES.length)]
      : targetTexture

    const board = generateBoard(texture, pool)
    if (!board) continue

    const boardBlocked = board.some(c => blocked.has(`${c.r}${c.s}`))
    if (boardBlocked) continue

    return {
      holeCards: [h1, h2],
      boardCards: board,
      boardTexture: classifyTexture(board),
      handStrength: evaluateStrength(h1, h2, board),
    }
  }

  // Fallback: take first 3 available cards
  const pool = shuffle(makeDeck()).filter(c => !blocked.has(`${c.r}${c.s}`))
  const board = pool.slice(0, 3)
  return {
    holeCards: [h1, h2],
    boardCards: board,
    boardTexture: classifyTexture(board),
    handStrength: evaluateStrength(h1, h2, board),
  }
}
