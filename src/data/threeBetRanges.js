import { RANKS, normalizeStack } from './ranges'
import { getRangeKey } from './tableConfig'
import { getCallingRange } from './callingRanges'

// ── Raiser tier classification ────────────────────────────────────────────────
// Maps specific raiser position to a tier used in THREE_BET_DATA lookup.
// 'ep' = early position (tight opener, ~13-17%)
// 'mp' = middle position (medium opener, ~20-27%)
// 'lp' = late position (loose opener, ~30-55%)
const RAISER_TIER = {
  UTG: 'ep', 'UTG+1': 'ep',
  MP: 'mp', LJ: 'mp', HJ: 'mp',
  CO: 'lp', BTN: 'lp', SB: 'lp',
}

// ── Hero position normalization for 3-bet lookup ─────────────────────────────
const RANGE_KEY_TO_3BET_POS = {
  UTG_9: 'UTG', UTG_8: 'UTG', UTG: 'UTG', 'UTG+1': 'UTG+1',
  MP: 'MP', HJ: 'HJ', CO: 'CO', BTN: 'BTN', SB: 'SB', BB: 'BB',
}

// ── THREE_BET_DATA ────────────────────────────────────────────────────────────
// Structure: [heroPos][raiserTier][stack] = { push?, threeBet? }
// Call ranges are NOT stored here — they come from getCallingRange(heroPos, raiserPos).
// push  = all-in (too short to 3-bet normal sizing)
// threeBet = standard 3-bet sizing (~2.5-3x)
//
// Core principle:
//  vs EP (tight range ~13%): value-heavy 3-bet, fewer bluffs. A5s/A4s only bluffs.
//  vs MP (medium ~22%):      add JJ, more A-suited bluffs, some broadways.
//  vs LP (loose ~35-50%):    polarized: wide value + A5s-A2s, suited connectors.

const THREE_BET_DATA = {

  // ── BB ─────────────────────────────────────────────────────────────────────
  // Best 3-bet spot: last to act pre-flop, gets best odds, but plays OOP post-flop.
  BB: {
    ep: { // vs UTG / UTG+1 — tight range, 3-bets must be strong
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','99','AKs','AQs','AKo','AQo'] },
      '11-20': { push: ['AA','KK','QQ','JJ','AKs','AKo'], threeBet: ['AQs','A5s','A4s'] },
      '21-40': { threeBet: ['AA','KK','QQ','AKs','A5s','A4s','AKo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','AKo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','A3s','AKo','AQo'] },
    },
    mp: { // vs MP / HJ — slightly looser, justify adding TT, more bluffs
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','99','88','AKs','AQs','AKo','AQo'] },
      '11-20': { push: ['AA','KK','QQ','JJ','TT','AKs','AKo'], threeBet: ['99','AQs','AJs','A5s','A4s','KQs'] },
      '21-40': { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','KQs','AKo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','A5s','A4s','A3s','KQs','AKo','AQo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','A5s','A4s','A3s','A2s','KQs','QJs','AKo','AQo'] },
    },
    lp: { // vs CO / BTN / SB — wide opener, justify a polarized wide 3-bet
      // 5-10bb: push = call-all-in vs SB/BTN shove OR squeeze-push vs raise
      // Calibrado no Nash equilibrium (gamblingcalc): BB calls ~24.5% vs SB push @10bb
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','A2s','A3s','A4s','A5s','A6s','A7s','A8s','A9s','ATs','AJs','AQs','K9s','KTs','KJs','KQs','Q9s','QTs','QJs','J9s','JTs','T9s','A7o','A8o','A9o','ATo','AJo','KTo','KJo','KQo','QTo','QJo','JTo'] },
      '11-20': { push: ['AA','KK','QQ','JJ','TT','99','88','AKs','AQs','AKo','AQo'], threeBet: ['AJs','ATs','A5s','A4s','A3s','KQs'] },
      '21-40': { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','A5s','A4s','A3s','KQs','QJs','AKo','AQo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','TT','99','AKs','AQs','AJs','ATs','A5s','A4s','A3s','A2s','KQs','QJs','JTs','T9s','AKo','AQo','AJo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','TT','99','88','AKs','AQs','AJs','ATs','A9s','A5s','A4s','A3s','A2s','KQs','QJs','JTs','T9s','98s','AKo','AQo','AJo','ATo'] },
    },
  },

  // ── SB ─────────────────────────────────────────────────────────────────────
  // Always plays OOP post-flop — 3-bet or fold is preferred over calling.
  // Calling SB invites squeeze from BB and plays in worst post-flop position.
  SB: {
    ep: {
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','99','AKs','AQs','AKo'] },
      '11-20': { push: ['AA','KK','QQ','AKs','AKo'] },
      '21-40': { threeBet: ['AA','KK','QQ','AKs','AQs','A5s','AKo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','AKo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','A3s','AKo','AQo'] },
    },
    mp: {
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','99','AKs','AQs','AKo'] },
      '11-20': { push: ['AA','KK','QQ','AKs','AKo'] },
      '21-40': { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','KQs','AKo','AQo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','A5s','A4s','A3s','KQs','AKo','AQo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','A5s','A4s','A3s','A2s','KQs','AKo','AQo','AJo'] },
    },
    lp: { // vs CO / BTN — SB must 3-bet or fold, calling leaves money on table
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','99','88','AKs','AQs','AJs','AKo','AQo'] },
      '11-20': { push: ['AA','KK','QQ','JJ','TT','AKs','AKo'], threeBet: ['AQs','AJs','A5s'] },
      '21-40': { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','AJs','A5s','A4s','KQs','AKo','AQo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','A5s','A4s','A3s','KQs','QJs','AKo','AQo','AJo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','TT','99','AKs','AQs','AJs','ATs','A5s','A4s','A3s','A2s','KQs','QJs','JTs','AKo','AQo','AJo'] },
    },
  },

  // ── BTN ────────────────────────────────────────────────────────────────────
  // Best post-flop position. Can call IP or 3-bet as preferred.
  // Calling range is wide in position.
  BTN: {
    ep: {
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','AKs','AKo'] },
      '11-20': { push: ['AA','KK','QQ','AKs','AKo'] },
      '21-40': { threeBet: ['AA','KK','QQ','AKs','AQs','A5s','A4s','AKo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','AKo','AQo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','AJs','A5s','A4s','A3s','KQs','AKo','AQo'] },
    },
    mp: {
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','AKs','AQs','AKo'] },
      '11-20': { push: ['AA','KK','QQ','AKs','AKo'], threeBet: ['AQs','AJs'] },
      '21-40': { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','AJs','A5s','A4s','A3s','KQs','AKo','AQo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','A5s','A4s','A3s','A2s','KQs','QJs','AKo','AQo','AJo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','ATs','A5s','A4s','A3s','A2s','KQs','QJs','JTs','AKo','AQo','AJo'] },
    },
    lp: { // vs CO (BTN is after CO, so CO is LP relative to BTN… wait, no. CO acts BEFORE BTN. So BTN faces CO raise.)
      // CO has a ~33% range → BTN can 3-bet wide
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','99','88','AKs','AQs','AJs','AKo','AQo'] },
      '11-20': { push: ['AA','KK','QQ','JJ','TT','AKs','AKo'], threeBet: ['99','88','AQs','AJs','A5s','A4s','KQs'] },
      '21-40': { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','A5s','A4s','A3s','KQs','QJs','AKo','AQo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','ATs','A5s','A4s','A3s','A2s','KQs','QJs','JTs','AKo','AQo','AJo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','TT','99','AKs','AQs','AJs','ATs','A9s','A5s','A4s','A3s','A2s','KQs','QJs','JTs','T9s','AKo','AQo','AJo','ATo'] },
    },
  },

  // ── CO ─────────────────────────────────────────────────────────────────────
  // Good position IP. Can call in position vs most raises.
  CO: {
    ep: {
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','AKs','AKo'] },
      '11-20': { push: ['AA','KK','QQ','AKs','AKo'], threeBet: ['AQs','AJs'] },
      '21-40': { threeBet: ['AA','KK','QQ','AKs','AQs','A5s','A4s','AKo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','AKo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','AJs','A5s','A4s','A3s','KQs','AKo','AQo'] },
    },
    mp: {
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','99','AKs','AQs','AKo'] },
      '11-20': { push: ['AA','KK','QQ','JJ','AKs','AKo'], threeBet: ['AQs','AJs'] },
      '21-40': { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','AJs','A5s','A4s','KQs','AKo','AQo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','A5s','A4s','A3s','KQs','QJs','AKo','AQo','AJo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','ATs','A5s','A4s','A3s','A2s','KQs','QJs','AKo','AQo','AJo'] },
    },
  },

  // ── HJ ─────────────────────────────────────────────────────────────────────
  HJ: {
    ep: {
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','AKs','AKo'] },
      '11-20': { push: ['AA','KK','QQ','AKs','AKo'] },
      '21-40': { threeBet: ['AA','KK','QQ','AKs','AQs','A5s','AKo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','AKo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','A3s','KQs','AKo'] },
    },
    mp: { // HJ vs earlier MP (LJ in 9-max, etc.)
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','AKs','AKo'] },
      '11-20': { push: ['AA','KK','QQ','AKs','AKo'] },
      '21-40': { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','AKo'] },
      '40+':   { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','AJs','A5s','A4s','A3s','KQs','AKo','AQo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','A5s','A4s','A3s','KQs','AKo','AQo'] },
    },
  },

  // ── MP ─────────────────────────────────────────────────────────────────────
  // MP only faces EP raises. Conservative 3-bet.
  MP: {
    ep: {
      '5-10':  { push: ['AA','KK','QQ','JJ','TT','AKs','AKo'] },
      '11-20': { push: ['AA','KK','QQ','AKs','AKo'] },
      '21-40': { threeBet: ['AA','KK','QQ','AKs','A5s','AKo'] },
      '40+':   { threeBet: ['AA','KK','QQ','AKs','AQs','A5s','A4s','AKo'] },
      '100+':  { threeBet: ['AA','KK','QQ','JJ','AKs','AQs','A5s','A4s','A3s','AKo'] },
    },
  },

  // ── UTG+1 ──────────────────────────────────────────────────────────────────
  // Only faces UTG. Very tight 3-bet — UTG range is strong, bad position if called.
  'UTG+1': {
    ep: {
      '5-10':  { push: ['AA','KK','QQ','JJ','AKs','AKo'] },
      '11-20': { push: ['AA','KK','QQ','AKs','AKo'] },
      '21-40': { threeBet: ['AA','KK','QQ','AKs','AKo'] },
      '40+':   { threeBet: ['AA','KK','AKs','AKo'] },
      '100+':  { threeBet: ['AA','KK','QQ','AKs','AKo'] },
    },
  },

  // UTG: cannot 3-bet anyone (acts first preflop)
  UTG: {},
}

// ── Grid builder helper ──────────────────────────────────────────────────────
function applyHands(grid, hands = [], action) {
  hands.forEach((key) => {
    let cell
    if (key.length === 2) {
      const i = RANKS.indexOf(key[0])
      cell = grid[`${i},${i}`]
    } else if (key.endsWith('s')) {
      const r1 = RANKS.indexOf(key[0]), r2 = RANKS.indexOf(key[1])
      cell = grid[`${Math.min(r1,r2)},${Math.max(r1,r2)}`]
    } else if (key.endsWith('o')) {
      const r1 = RANKS.indexOf(key[0]), r2 = RANKS.indexOf(key[1])
      cell = grid[`${Math.max(r1,r2)},${Math.min(r1,r2)}`]
    }
    if (cell) cell.action = action
  })
}

/**
 * Build the 13×13 grid for a vsRaise scenario.
 *
 * raiserPos: when provided, the 3-bet data is selected for that specific
 * raiser position tier (ep/mp/lp), making the training more accurate.
 * Without raiserPos, falls back to the 'mp' tier (conservative default).
 */
export function get3BetRangeData(phase, position, stack, tableSize = 7, raiserPos = null) {
  const grid = {}
  RANKS.forEach((r1, i) =>
    RANKS.forEach((r2, j) => {
      grid[`${i},${j}`] = {
        label: i === j ? `${r1}${r1}` : i < j ? `${r1}${r2}s` : `${r1}${r2}o`,
        action: 'fold',
      }
    })
  )

  const rk = getRangeKey(tableSize, position)
  const heroPos = RANGE_KEY_TO_3BET_POS[rk] || position
  const normStack = normalizeStack(stack)

  // Resolve raiser tier: specific if raiserPos given, otherwise default to 'mp'
  const raiserTier = raiserPos ? (RAISER_TIER[raiserPos] || 'mp') : 'mp'

  // Look up 3-bet/push data: prefer raiserTier, fall back to 'ep' tier, then empty
  const heroData = THREE_BET_DATA[heroPos] || {}
  const posData =
    heroData[raiserTier]?.[normStack] ??
    heroData['ep']?.[normStack] ??
    {}

  // Call range: use position-aware getCallingRange when raiserPos is known.
  // For BB (always OOP): always use calling range based on raiser position.
  // For others IP: also use it, it accounts for position advantage.
  const callRange = raiserPos
    ? getCallingRange(heroPos, raiserPos)
    : []

  const isBubble = phase === 'bubble'
  const premiumOnly = ['AA','KK','QQ','JJ','AKs','AKo']

  if (isBubble) {
    applyHands(grid, callRange.filter(h => premiumOnly.includes(h)), 'call')
    applyHands(grid, (posData.threeBet || []).filter(h => premiumOnly.includes(h)), '3bet')
    applyHands(grid, (posData.push || []).filter(h => premiumOnly.includes(h)), 'push')
  } else {
    applyHands(grid, callRange, 'call')
    applyHands(grid, posData.threeBet || [], '3bet')
    // push overwrites call/3bet — all-in is mandatory action
    applyHands(grid, posData.push || [], 'push')
  }

  return grid
}

export function get3BetEVInfo(hand, position, phase, stack, action) {
  const phaseLabels = { early:'Early', middle:'Middle', bubble:'Bubble', itm:'ITM', final:'Final', hu:'HU' }
  const phaseLabel = phaseLabels[phase] || phase

  const explanations = {
    push: `${hand} em ${position} com ${stack}bb é mão de all-in vs raise. Fold equity + equity da mão justificam o shove. Não há espaço para 3-bet tradicional.`,
    '3bet': `${hand} está no range de 3-bet de ${position} vs raise. 3-bete para ~2.5-3x o raise. Misture valor (AA/KK) com bluffs (A5s/A4s) para ser imprevisível.`,
    call: `${hand} é mão de call/flat em ${position}. Tem equity mas não é forte o suficiente para 3-bet com este stack e posição. Jogue pós-flop com cautela.`,
    fold: `${hand} está fora do range de defesa de ${position} vs raise. A mão perde muito equity contra o range de continuação do raiser.`,
  }

  const icmLevels = {
    early:'Baixo — Chip EV domina', middle:'Moderado', bubble:'ALTO — Preserve stack!', itm:'Médio-alto', final:'Alto', hu:'Mínimo (HU)',
  }

  return {
    explanation: explanations[action] || 'Consulte o range 3-bet no grid acima.',
    ev: `EV estimado: ${action==='fold'?'0':action==='push'?'+1.5 a +4bb':action==='3bet'?'+1.0 a +2.5bb':'+0.3 a +1.2bb'}`,
    icm: icmLevels[phase] || '—',
    rangePos: `${action==='fold'?'Abaixo':'Dentro'} do range de ${position} vs raise`,
  }
}
