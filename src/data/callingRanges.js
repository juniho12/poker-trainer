// GTO calling ranges per defender position vs different openers
// Based on MTT GTO Wizard data (ICM-neutral, standard tournament play)
// MDF (Minimum Defense Frequency) vs 2.5bb raise:
//   BB vs LP  → ~76% total defense (call ~62% + push ~14%)
//   BB vs MP  → ~68% total defense (call ~57% + push ~11%)
//   BB vs EP  → ~61% total defense (call ~50% + push ~11%)
// These call arrays are then overridden by push/3bet from threeBetRanges.js

// ── BB (widest defender, always gets the best pot odds) ─────────────────────

const BB_VS_EP = [ // vs UTG / UTG+1  (~61% total defense)
  // Pairs
  '22','33','44','55','66','77','88','99','TT',
  // All suited aces
  'A2s','A3s','A4s','A5s','A6s','A7s','A8s','A9s','ATs','AJs','AQs',
  // Suited kings K4s+
  'K4s','K5s','K6s','K7s','K8s','K9s','KTs','KJs','KQs',
  // Suited queens Q6s+
  'Q6s','Q7s','Q8s','Q9s','QTs','QJs',
  // Suited jacks J6s+
  'J6s','J7s','J8s','J9s','JTs',
  // Suited tens T6s+
  'T6s','T7s','T8s','T9s',
  // Suited 9s 93s+
  '93s','94s','95s','96s','97s','98s',
  // Suited 8s 83s+
  '83s','84s','85s','86s','87s',
  // Suited 7s 73s+
  '73s','74s','75s','76s',
  // Suited 6s 63s+
  '63s','64s','65s',
  // Suited 5s 53s+
  '53s','54s',
  // Suited 4s
  '43s',
  // Offsuit aces A2o+
  'A2o','A3o','A4o','A5o','A6o','A7o','A8o','A9o','ATo','AJo',
  // Offsuit kings K5o+
  'K5o','K6o','K7o','K8o','K9o','KTo','KJo','KQo',
  // Offsuit queens Q7o+
  'Q7o','Q8o','Q9o','QTo','QJo',
  // Offsuit jacks J7o+
  'J7o','J8o','J9o','JTo',
  // Offsuit tens T7o+
  'T7o','T8o','T9o',
  // Offsuit 9s 96o+
  '96o','97o','98o',
  // Offsuit 8s 85o+
  '85o','86o','87o',
  // Offsuit 7s 75o+
  '75o','76o',
  // Offsuit 6s
  '65o',
  // Offsuit 5s
  '54o',
]

const BB_VS_MP = [ // vs MP / HJ  (~68% total defense)
  // Pairs
  '22','33','44','55','66','77','88','99','TT',
  // All suited aces
  'A2s','A3s','A4s','A5s','A6s','A7s','A8s','A9s','ATs','AJs','AQs',
  // Suited kings K3s+
  'K3s','K4s','K5s','K6s','K7s','K8s','K9s','KTs','KJs','KQs',
  // Suited queens Q4s+
  'Q4s','Q5s','Q6s','Q7s','Q8s','Q9s','QTs','QJs',
  // Suited jacks J5s+
  'J5s','J6s','J7s','J8s','J9s','JTs',
  // Suited tens T5s+
  'T5s','T6s','T7s','T8s','T9s',
  // Suited 9s 92s+
  '92s','93s','94s','95s','96s','97s','98s',
  // Suited 8s 82s+
  '82s','83s','84s','85s','86s','87s',
  // Suited 7s 72s+
  '72s','73s','74s','75s','76s',
  // Suited 6s 62s+
  '62s','63s','64s','65s',
  // Suited 5s 52s+
  '52s','53s','54s',
  // Suited 4s
  '42s','43s',
  // Suited 3s
  '32s',
  // Offsuit aces A2o+
  'A2o','A3o','A4o','A5o','A6o','A7o','A8o','A9o','ATo','AJo',
  // Offsuit kings K4o+
  'K4o','K5o','K6o','K7o','K8o','K9o','KTo','KJo','KQo',
  // Offsuit queens Q6o+
  'Q6o','Q7o','Q8o','Q9o','QTo','QJo',
  // Offsuit jacks J7o+
  'J7o','J8o','J9o','JTo',
  // Offsuit tens T7o+
  'T7o','T8o','T9o',
  // Offsuit 9s 96o+
  '96o','97o','98o',
  // Offsuit 8s 85o+
  '85o','86o','87o',
  // Offsuit 7s 74o+
  '74o','75o','76o',
  // Offsuit 6s 64o+
  '64o','65o',
  // Offsuit 5s 53o+
  '53o','54o',
  // Offsuit 4s
  '43o',
]

const BB_VS_LP = [ // vs CO / BTN / SB  (~76% total defense — GTO MDF)
  // Pairs
  '22','33','44','55','66','77','88','99','TT',
  // All suited aces
  'A2s','A3s','A4s','A5s','A6s','A7s','A8s','A9s','ATs','AJs','AQs',
  // All suited kings K2s+
  'K2s','K3s','K4s','K5s','K6s','K7s','K8s','K9s','KTs','KJs','KQs',
  // Suited queens Q2s+
  'Q2s','Q3s','Q4s','Q5s','Q6s','Q7s','Q8s','Q9s','QTs','QJs',
  // Suited jacks J4s+
  'J4s','J5s','J6s','J7s','J8s','J9s','JTs',
  // Suited tens T4s+
  'T4s','T5s','T6s','T7s','T8s','T9s',
  // Suited 9s 93s+
  '93s','94s','95s','96s','97s','98s',
  // Suited 8s 83s+
  '83s','84s','85s','86s','87s',
  // Suited 7s 73s+
  '73s','74s','75s','76s',
  // Suited 6s 63s+
  '63s','64s','65s',
  // Suited 5s 52s+
  '52s','53s','54s',
  // Suited 4s
  '42s','43s',
  // Suited 3s
  '32s',
  // Offsuit aces A2o+
  'A2o','A3o','A4o','A5o','A6o','A7o','A8o','A9o','ATo','AJo',
  // Offsuit kings K2o+
  'K2o','K3o','K4o','K5o','K6o','K7o','K8o','K9o','KTo','KJo','KQo',
  // Offsuit queens Q4o+
  'Q4o','Q5o','Q6o','Q7o','Q8o','Q9o','QTo','QJo',
  // Offsuit jacks J6o+
  'J6o','J7o','J8o','J9o','JTo',
  // Offsuit tens T6o+
  'T6o','T7o','T8o','T9o',
  // Offsuit 9s 95o+
  '95o','96o','97o','98o',
  // Offsuit 8s 84o+
  '84o','85o','86o','87o',
  // Offsuit 7s 74o+
  '74o','75o','76o',
  // Offsuit 6s 64o+
  '64o','65o',
  // Offsuit 5s 53o+
  '53o','54o',
  // Offsuit 4s
  '43o',
]

// ── SB (plays OOP vs BB in blind war — 3bet-or-fold vs BTN/CO opens) ────────

// SB vs BTN/CO steal: pure 3bet/fold strategy (calling IP sacrificed)
// Only hands that can call with equity + implied odds vs wide steal range
const SB_VS_LP = [ // vs BTN / CO steal
  '44','55','66','77','88','99','TT',
  'A4s','A5s','A6s','A7s','A8s','A9s','ATs','AJs','AQs','AKs',
  'K8s','K9s','KTs','KJs','KQs',
  'Q8s','Q9s','QTs','QJs',
  'J8s','J9s','JTs',
  'T8s','T9s',
  '97s','98s',
  '87s',
  'ATo','AJo','AQo','AKo',
  'KJo','KQo',
  'QJo',
]

// SB vs EP/MP: very tight — OOP against strong range
const SB_VS_EP = [
  '77','88','99','TT',
  'AJs','AQs','AKs',
  'KQs',
  'AQo','AKo',
  'KQo',
]

// SB vs BB blind war (BB has 3-bet or fold vs SB open) — SB opens wide
// These are the hands SB can CALL when BB 3-bets
const SB_VS_BB = [ // SB calling BB 3-bet after SB steal attempt
  '77','88','99','TT',
  'A8s','A9s','ATs','AJs','AQs','AKs',
  'K9s','KTs','KJs','KQs',
  'Q9s','QTs','QJs',
  'J9s','JTs',
  'T9s',
  'AJo','AQo','AKo',
  'KQo',
]

// ── BTN (in position, good post-flop advantages) ──────────────────────────

const BTN_VS_EP = [ // vs UTG / UTG+1
  '66','77','88','99','TT',
  'ATs','AJs','AQs','AKs',
  'KQs',
  'AJo','AQo','AKo',
  'KQo',
]

const BTN_VS_MP = [ // vs MP / HJ
  '55','66','77','88','99','TT',
  'A8s','A9s','ATs','AJs','AQs','AKs',
  'KTs','KJs','KQs',
  'QJs','JTs','T9s',
  'ATo','AJo','AQo','AKo',
  'KJo','KQo',
]

const BTN_VS_LP = [ // vs CO (BTN is after CO, so can flat wide in position)
  '22','33','44','55','66','77','88','99','TT',
  'A2s','A3s','A4s','A5s','A6s','A7s','A8s','A9s','ATs','AJs','AQs','AKs',
  'K9s','KTs','KJs','KQs',
  'Q9s','QTs','QJs',
  'J9s','JTs',
  'T8s','T9s',
  '97s','98s',
  '86s','87s',
  '76s',
  'AJo','AQo','AKo',
  'KJo','KQo',
  'QJo',
]

// ── CO (in position, solid calling range) ─────────────────────────────────

const CO_VS_EP = [ // vs UTG / UTG+1
  '77','88','99','TT',
  'ATs','AJs','AQs','AKs',
  'KJs','KQs',
  'AJo','AQo','AKo',
  'KQo',
]

const CO_VS_MP = [ // vs MP / HJ
  '66','77','88','99','TT',
  'A9s','ATs','AJs','AQs','AKs',
  'KTs','KJs','KQs',
  'QJs','JTs',
  'ATo','AJo','AQo','AKo',
  'KJo','KQo',
]

// ── HJ (calling vs EP only, very tight) ──────────────────────────────────

const HJ_VS_EP = [
  '88','99','TT',
  'AJs','AQs','AKs',
  'KQs',
  'AQo','AKo',
]

// ── UTG+1 calling UTG (extremely rare/tight cold-call) ────────────────────

const UTG1_VS_UTG = [
  '99','TT',
  'AQs','AKs',
  'KQs',
  'AKo',
]

// ── Lookup table ──────────────────────────────────────────────────────────

const RANGES = {
  BB: { ep: BB_VS_EP, mp: BB_VS_MP, lp: BB_VS_LP },
  SB: { ep: SB_VS_EP, mp: SB_VS_EP, lp: SB_VS_LP, bb: SB_VS_BB },
  BTN: { ep: BTN_VS_EP, mp: BTN_VS_MP, lp: BTN_VS_LP },
  CO:  { ep: CO_VS_EP, mp: CO_VS_MP,  lp: CO_VS_EP },
  HJ:  { ep: HJ_VS_EP, mp: HJ_VS_EP, lp: HJ_VS_EP },
  MP:  { ep: UTG1_VS_UTG, mp: UTG1_VS_UTG, lp: UTG1_VS_UTG },
  'UTG+1': { ep: UTG1_VS_UTG, mp: UTG1_VS_UTG, lp: UTG1_VS_UTG },
}

const OPENER_TIER = {
  UTG: 'ep', 'UTG+1': 'ep',
  MP: 'mp', LJ: 'mp', HJ: 'mp',
  CO: 'lp', BTN: 'lp', SB: 'lp',
  BB: 'bb',
}

/**
 * Get the calling range for a defender position vs a given opener position.
 * Returns an array of hand key strings.
 */
export function getCallingRange(defenderPos, openerPos) {
  const tier = OPENER_TIER[openerPos] || 'mp'
  const defRanges = RANGES[defenderPos]
  if (!defRanges) return BB_VS_MP // fallback
  return defRanges[tier] || defRanges.mp || defRanges.ep || BB_VS_MP
}
