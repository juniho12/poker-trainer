// Extended board evaluation for turn and river streets
import { evaluateStrength } from './boardEval'

const RANKS = ['A','K','Q','J','T','9','8','7','6','5','4','3','2']
const SUITS = ['♠','♥','♦','♣']
const RANK_VAL = { A:14,K:13,Q:12,J:11,T:10,9:9,8:8,7:7,6:6,5:5,4:4,3:3,2:2 }

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Deal one extra card (turn or river), avoiding already used cards
export function dealRunOutCard(usedCards) {
  const used = new Set(usedCards.map(c => `${c.r}${c.s}`))
  const deck = shuffle(RANKS.flatMap(r => SUITS.map(s => ({ r, s }))))
  return deck.find(c => !used.has(`${c.r}${c.s}`)) || null
}

function isVeryStrong(h1, h2, board) {
  const bv = board.map(c => RANK_VAL[c.r])
  const h1v = RANK_VAL[h1.r], h2v = RANK_VAL[h2.r]

  // Set or quads
  if (h1v === h2v && bv.includes(h1v)) return true
  // Overpair
  if (h1v === h2v && bv.length > 0 && h1v > Math.max(...bv)) return true
  // Two pair (both hole cards pair different board cards)
  if (bv.some(v => v === h1v) && bv.some(v => v === h2v) && h1v !== h2v) return true

  // Flush (5+ cards same suit across all 7)
  const allSuits = [h1.s, h2.s, ...board.map(c => c.s)]
  const sc = allSuits.reduce((a, s) => { a[s] = (a[s] || 0) + 1; return a }, {})
  if (Math.max(...Object.values(sc)) >= 5) return true

  // Straight (5 consecutive values)
  const allVals = [...new Set([h1v, h2v, ...bv])].sort((a, b) => a - b)
  const withAceLow = allVals.includes(14)
    ? [...new Set([...allVals, 1])].sort((a, b) => a - b)
    : allVals
  for (let i = 0; i <= withAceLow.length - 5; i++) {
    const seg = withAceLow.slice(i, i + 5)
    if (seg[4] - seg[0] === 4 && new Set(seg).size === 5) return true
  }

  return false
}

/**
 * Categorize hand strength into 5 simplified buckets for turn/river decisions:
 * 'strong' | 'tpgk' | 'weak' | 'draw' | 'air'
 *
 * isRiver: when true, draws (missed) are treated as 'air'
 */
export function categorizeStrength(strength, h1, h2, board, isRiver = false) {
  if (['flush_draw', 'oesd', 'gutshot'].includes(strength)) {
    return isRiver ? 'air' : 'draw'
  }
  if (strength === 'flush_made') return 'strong'
  if (strength === 'top_pair_plus') {
    return isVeryStrong(h1, h2, board) ? 'strong' : 'tpgk'
  }
  if (['middle_pair', 'bottom_pair'].includes(strength)) return 'weak'
  return 'air'
}

export { evaluateStrength }
