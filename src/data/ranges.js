import { getRangeKey } from './tableConfig'

export const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']

/**
 * buildRanges(rangeKey, phase, stack)
 * rangeKey: 'UTG' | 'UTG+1' | 'MP' | 'CO' | 'BTN' | 'SB' | 'BB' | 'UTG_8' | 'UTG_9'
 * O rangeKey é derivado de getSlotsLeft → permite reutilizar a mesma range para
 * posições equivalentes em mesas de diferentes tamanhos (6-max, 7-max, 9-max etc.)
 */
// Normalizes any stack value to a valid range key.
// Guards against stale localStorage values or numeric stacks.
export function normalizeStack(stack) {
  if (['5-10','11-20','21-40','40+','100+'].includes(stack)) return stack
  const n = Number(stack)
  if (!isNaN(n) && n > 0) {
    if (n <= 10) return '5-10'
    if (n <= 20) return '11-20'
    if (n <= 40) return '21-40'
    if (n <= 100) return '40+'
    return '100+'
  }
  return '21-40' // safe fallback
}

export function buildRanges(rangeKey, phase, stack) {
  const s      = normalizeStack(stack)
  const isBubble = phase === 'bubble'
  const isITM    = phase === 'itm' || phase === 'final'
  const isPushFold = s === '5-10'
  const isShort    = s === '11-20'
  const isMid      = s === '21-40'
  const isDeep     = s === '40+'

  const result = []

  // ── PUSH-FOLD (5-10bb ≈ 7bb) ─────────────────────────────────────────────
  if (isPushFold) {
    // Ranges calibrados para MTT com ICM moderado (~7bb)
    // Referência: Nash equilibrium ajustado por ICM de torneio
    const pushRanges = {
      UTG_9: ['AA','KK','QQ','JJ','TT','99','88','77','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','AKo','AQo','AJo'],
      UTG_8: ['AA','KK','QQ','JJ','TT','99','88','77','66','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','AKo','AQo','AJo','ATo'],
      UTG:   ['AA','KK','QQ','JJ','TT','99','88','77','66','55','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','AKo','AQo','AJo','ATo','KQo'],
      'UTG+1':['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','QJs','AKo','AQo','AJo','ATo','A9o','KQo','KJo'],
      MP:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','QJs','QTs','JTs','AKo','AQo','AJo','ATo','A9o','A8o','KQo','KJo','KTo'],
      CO:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','K7s','QJs','QTs','Q9s','JTs','J9s','T9s','98s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','KQo','KJo','KTo','QJo','QTo','JTo'],
      BTN:   ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','K7s','K6s','K5s','K4s','QJs','QTs','Q9s','Q8s','JTs','J9s','J8s','T9s','T8s','98s','97s','87s','76s','65s','54s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','A6o','A5o','KQo','KJo','KTo','K9o','K8o','QJo','QTo','JTo','T9o'],
      SB:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','K7s','K6s','QJs','QTs','Q9s','JTs','J9s','T9s','T8s','98s','97s','87s','76s','65s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','KQo','KJo','KTo','K9o','QJo','QTo','JTo'],
      BB:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','K7s','QJs','QTs','Q9s','Q8s','JTs','J9s','T9s','98s','87s','76s','65s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','KQo','KJo','KTo','K9o','QJo','QTo','JTo'],
    }
    const pRange = pushRanges[rangeKey] || pushRanges.CO
    result.push({ hands: pRange, action: 'push', freq: 1.0 })
    return result
  }

  // ── SHORT STACK (11-20bb ≈ 15bb) ─────────────────────────────────────────
  if (isShort) {
    const raiseRanges = {
      UTG_9: ['AA','KK','QQ','JJ','TT','AKs','AQs','AKo'],
      UTG_8: ['AA','KK','QQ','JJ','TT','99','AKs','AQs','AJs','AKo','AQo'],
      UTG:   ['AA','KK','QQ','JJ','TT','99','AKs','AQs','AJs','ATs','KQs','AKo','AQo'],
      'UTG+1':['AA','KK','QQ','JJ','TT','99','88','AKs','AQs','AJs','ATs','A9s','KQs','KJs','AKo','AQo','AJo'],
      MP:    ['AA','KK','QQ','JJ','TT','99','88','77','AKs','AQs','AJs','ATs','A9s','KQs','KJs','QJs','AKo','AQo','AJo','ATo','KQo'],
      CO:    ['AA','KK','QQ','JJ','TT','99','88','77','66','AKs','AQs','AJs','ATs','A9s','A8s','A5s','KQs','KJs','KTs','QJs','JTs','AKo','AQo','AJo','ATo','A9o','KQo','KJo','QJo'],
      BTN:   ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','QJs','QTs','JTs','T9s','98s','AKo','AQo','AJo','ATo','A9o','A8o','KQo','KJo','KTo','QJo','QTo','JTo'],
      // Nash equilibrium @15bb SB push: 22+, Axs, A2o+, Kxs, K7o+, Q8s+, Q9o+, J8s+, JTo, T8s+
      SB:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','K7s','QJs','QTs','Q9s','Q8s','JTs','J9s','J8s','T9s','T8s','98s','87s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','A6o','A5o','A4o','A3o','A2o','KQo','KJo','KTo','K9o','K8o','K7o','QJo','QTo','Q9o','JTo'],
      BB:    [],
    }
    const callRanges = {
      BB: ['AA','KK','QQ','JJ','TT','99','88','77','66','55','AKs','AQs','AJs','ATs','A9s','A8s','KQs','KJs','QJs','AKo','AQo','AJo','ATo','KQo'],
    }

    let rRange = raiseRanges[rangeKey] || []
    const cRange = callRanges[rangeKey] || []

    if (isBubble) {
      const ok = ['AA','KK','QQ','JJ','TT','AKs','AQs','AJs','AKo','AQo']
      const lateOk = ['99','88','77','ATs','A9s','KQs','KJs','AJo','ATo','KQo']
      rRange = rRange.filter(h =>
        ok.includes(h) ||
        (['BTN','SB'].includes(rangeKey) && lateOk.includes(h))
      )
    }

    // At ~15bb, premiums have mixed push/raise strategy (push fold equity + raise for value)
    const PUSH_FREQS_15BB = { 'AA': 0.85, 'KK': 0.85, 'QQ': 0.80, 'JJ': 0.70, 'TT': 0.60, 'AKs': 0.75, 'AQs': 0.55, 'AKo': 0.70 }
    const premiumPush = Object.keys(PUSH_FREQS_15BB)
    premiumPush.forEach(h => {
      if (!rRange.includes(h)) return
      const f = PUSH_FREQS_15BB[h]
      result.push({ hands: [h], action: 'push', freq: f })
      result.push({ hands: [h], action: 'raise', freq: 1 - f })
    })
    result.push({ hands: rRange.filter(h => !premiumPush.includes(h)), action: 'raise', freq: 1.0 })
    result.push({ hands: cRange, action: 'call', freq: 1.0 })
    return result
  }

  // ── MID STACK (21-40bb ≈ 30bb) ───────────────────────────────────────────
  if (isMid) {
    const raiseRanges = {
      UTG_9: ['AA','KK','QQ','JJ','TT','99','88','AKs','AQs','AJs','ATs','KQs','AKo','AQo','AJo'],
      UTG_8: ['AA','KK','QQ','JJ','TT','99','88','77','AKs','AQs','AJs','ATs','A9s','KQs','KJs','AKo','AQo','AJo','ATo'],
      UTG:   ['AA','KK','QQ','JJ','TT','99','88','77','66','AKs','AQs','AJs','ATs','A9s','A8s','KQs','KJs','KTs','QJs','JTs','AKo','AQo','AJo','ATo','KQo'],
      'UTG+1':['AA','KK','QQ','JJ','TT','99','88','77','66','55','AKs','AQs','AJs','ATs','A9s','A8s','A7s','KQs','KJs','KTs','K9s','QJs','QTs','JTs','T9s','AKo','AQo','AJo','ATo','A9o','KQo','KJo'],
      MP:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','KQs','KJs','KTs','K9s','QJs','QTs','JTs','T9s','98s','AKo','AQo','AJo','ATo','A9o','A8o','KQo','KJo','KTo','QJo'],
      CO:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','KQs','KJs','KTs','K9s','K8s','QJs','QTs','Q9s','JTs','J9s','T9s','T8s','98s','97s','87s','76s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','KQo','KJo','KTo','K9o','QJo','QTo','JTo'],
      BTN:   ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','K7s','QJs','QTs','Q9s','Q8s','JTs','J9s','T9s','T8s','98s','97s','87s','86s','76s','75s','65s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','A6o','KQo','KJo','KTo','K9o','QJo','QTo','JTo','J9o','T9o'],
      SB:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','K7s','QJs','QTs','Q9s','J9s','JTs','T9s','T8s','98s','97s','87s','86s','76s','65s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','A6o','KQo','KJo','KTo','K9o','QJo','QTo','JTo','T9o'],
      BB:    [], // BB não tem open range — usar cenário vsRaise para treinar defesa do BB
    }

    if (isBubble) {
      const keep = ['AA','KK','QQ','JJ','TT','99','88','AKs','AQs','AJs','ATs','KQs','AKo','AQo','AJo','ATo','KQo']
      const lateExtras = ['77','66','55','A9s','A8s','A7s','A6s','A5s','KJs','KTs','QJs','JTs','T9s','KJo','QJo']
      const lateKeys = ['BTN','CO','SB']
      Object.keys(raiseRanges).forEach((k) => {
        raiseRanges[k] = raiseRanges[k].filter(
          h => keep.includes(h) || (lateKeys.includes(k) && lateExtras.includes(h))
        )
      })
    }

    result.push({ hands: raiseRanges[rangeKey] || [], action: 'raise' })
    return result
  }

  // ── DEEP STACK (40+bb ≈ 50bb) ────────────────────────────────────────────
  if (isDeep) {
    const raiseRanges = {
      // UTG em 9-max ~13%
      UTG_9: ['AA','KK','QQ','JJ','TT','99','88','AKs','AQs','AJs','ATs','A9s','KQs','KJs','KTs','QJs','AKo','AQo','AJo','ATo','KQo'],
      // UTG em 8-max / UTG+1 em 9-max ~15%
      UTG_8: ['AA','KK','QQ','JJ','TT','99','88','77','AKs','AQs','AJs','ATs','A9s','A8s','KQs','KJs','KTs','QJs','JTs','AKo','AQo','AJo','ATo','KQo','KJo'],
      // UTG 7-max ~16%
      UTG:   ['AA','KK','QQ','JJ','TT','99','88','77','66','AKs','AQs','AJs','ATs','A9s','A8s','KQs','KJs','KTs','K9s','QJs','QTs','JTs','T9s','AKo','AQo','AJo','ATo','KQo','KJo'],
      // UTG+1 7-max ~19%
      'UTG+1':['AA','KK','QQ','JJ','TT','99','88','77','66','55','AKs','AQs','AJs','ATs','A9s','A8s','KQs','KJs','KTs','K9s','QJs','QTs','JTs','T9s','98s','AKo','AQo','AJo','ATo','A9o','KQo','KJo'],
      // MP/HJ 7-max ~23%
      MP:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','KQs','KJs','KTs','K9s','K8s','QJs','QTs','JTs','T9s','98s','87s','AKo','AQo','AJo','ATo','A9o','A8o','KQo','KJo','KTo','QJo','QTo'],
      // CO ~33%
      CO:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','QJs','QTs','Q9s','JTs','J9s','T9s','T8s','98s','97s','87s','76s','65s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','KQo','KJo','KTo','K9o','QJo','QTo','JTo','T9o'],
      // BTN ~51%
      BTN:   ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','K7s','K6s','K5s','K4s','K3s','K2s','QJs','QTs','Q9s','Q8s','Q7s','JTs','J9s','J8s','J7s','T9s','T8s','T7s','98s','97s','96s','87s','86s','85s','76s','75s','74s','65s','64s','54s','53s','43s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','A6o','A5o','A4o','A3o','KQo','KJo','KTo','K9o','K8o','K7o','QJo','QTo','Q9o','JTo','J9o','T9o','98o','87o','76o'],
      // SB ~47%
      SB:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','K7s','K6s','K5s','QJs','QTs','Q9s','Q8s','JTs','J9s','J8s','J7s','T9s','T8s','T7s','98s','97s','96s','87s','86s','85s','76s','75s','65s','54s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','A6o','A5o','A4o','A3o','KQo','KJo','KTo','K9o','K8o','K7o','QJo','QTo','Q9o','Q8o','JTo','J9o','J8o','T9o','T8o','98o','87o'],
      BB:    [], // BB não tem open range — usar cenário vsRaise para treinar defesa do BB
    }

    if (isBubble || isITM) {
      const remove = ['33','22','K4s','K5s','K6s','Q7s','Q8s','J7s','J8s','T7s','T8s','85s','86s','74s','75s','64s','53s','43s','K7o','K8o','Q8o','J8o','T8o','87o','76o']
      Object.keys(raiseRanges).forEach((k) => {
        raiseRanges[k] = raiseRanges[k].filter(h => !remove.includes(h))
      })
    }

    result.push({ hands: raiseRanges[rangeKey] || [], action: 'raise' })

    // SB limp range (40-100bb): suited connectors abaixo do limiar de abertura.
    // GTO: mãos fracas demais para raise/fold mas com valor de flop para completar vs BB.
    // Referência: PIO Solver / GTO Wizard — SB vs BB IP completion range.
    if (rangeKey === 'SB' && !isBubble && !isITM) {
      result.push({
        hands: ['32s','42s','43s','52s','53s'],
        action: 'limp', freq: 1.0,
      })
    }

    return result
  }

  // ── VERY DEEP STACK (100+bb) ──────────────────────────────────────────────
  // Ranges expand vs 40-100bb: more steals, more suited connectors, BTN/SB very wide.
  if (s === '100+') {
    const raiseRanges = {
      UTG_9: ['AA','KK','QQ','JJ','TT','99','88','AKs','AQs','AJs','ATs','A9s','KQs','KJs','KTs','QJs','AKo','AQo','AJo','ATo','KQo'],
      UTG_8: ['AA','KK','QQ','JJ','TT','99','88','77','AKs','AQs','AJs','ATs','A9s','A8s','KQs','KJs','KTs','QJs','JTs','AKo','AQo','AJo','ATo','KQo','KJo'],
      UTG:   ['AA','KK','QQ','JJ','TT','99','88','77','66','AKs','AQs','AJs','ATs','A9s','A8s','KQs','KJs','KTs','K9s','QJs','QTs','JTs','T9s','AKo','AQo','AJo','ATo','KQo','KJo'],
      'UTG+1':['AA','KK','QQ','JJ','TT','99','88','77','66','55','AKs','AQs','AJs','ATs','A9s','A8s','A7s','KQs','KJs','KTs','K9s','QJs','QTs','JTs','T9s','98s','AKo','AQo','AJo','ATo','A9o','KQo','KJo'],
      MP:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','KQs','KJs','KTs','K9s','K8s','QJs','QTs','JTs','T9s','98s','87s','AKo','AQo','AJo','ATo','A9o','A8o','KQo','KJo','KTo','QJo','QTo'],
      CO:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','QJs','QTs','Q9s','JTs','J9s','T9s','T8s','98s','97s','87s','86s','76s','75s','65s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','KQo','KJo','KTo','K9o','QJo','QTo','JTo','T9o'],
      BTN:   ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','K7s','K6s','K5s','K4s','K3s','QJs','QTs','Q9s','Q8s','Q7s','JTs','J9s','J8s','T9s','T8s','T7s','98s','97s','96s','87s','86s','85s','76s','75s','65s','64s','54s','53s','43s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','A6o','A5o','A4o','A3o','KQo','KJo','KTo','K9o','K8o','K7o','QJo','QTo','Q9o','JTo','J9o','T9o','98o','87o','76o','65o'],
      // SB 100bb+: 22-44 saem do raise range puro — tratados como mistos abaixo
      SB:    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s','KQs','KJs','KTs','K9s','K8s','K7s','K6s','QJs','QTs','Q9s','Q8s','JTs','J9s','J8s','T9s','T8s','T7s','98s','97s','96s','87s','86s','76s','75s','65s','54s','AKo','AQo','AJo','ATo','A9o','A8o','A7o','A6o','A5o','A4o','A3o','KQo','KJo','KTo','K9o','K8o','QJo','QTo','Q9o','JTo','J9o','J8o','T9o','T8o','98o','87o','76o'],
      BB:    [],
    }

    if (isBubble || isITM) {
      const remove = ['K4s','K5s','K6s','K7s','Q7s','Q8s','J8s','T7s','T8s','85s','86s','75s','64s','K7o','K8o','Q9o','J8o','J9o','T8o','98o','87o','76o']
      Object.keys(raiseRanges).forEach((k) => {
        raiseRanges[k] = raiseRanges[k].filter(h => !remove.includes(h))
      })
    }

    result.push({ hands: raiseRanges[rangeKey] || [], action: 'raise', freq: 1.0 })

    // SB limp / mixed ranges para 100bb+ (deep stack, set mining e playability aumentam)
    if (rangeKey === 'SB' && !isBubble && !isITM) {
      // 22-44: mixed raise 45% / limp 55% — deep stack set mining + trapping value
      result.push({ hands: ['22','33','44'], action: 'raise', freq: 0.45 })
      result.push({ hands: ['22','33','44'], action: 'limp',  freq: 0.55 })

      // Suited connectors e gappers fracos: limp puro
      // GTO: mãos especulativas abaixo do limiar de abertura, apenas value de flop
      result.push({
        hands: ['32s','42s','43s','52s','53s','62s','63s','72s'],
        action: 'limp', freq: 1.0,
      })
    }

    return result
  }

  return result
}

// ── Monta o grid 13×13 de mãos ───────────────────────────────────────────────
export function getRangeData(phase, position, stack, tableSize = 7) {
  const grid = {}
  RANKS.forEach((r1, i) =>
    RANKS.forEach((r2, j) => {
      const isPair = r1 === r2
      grid[`${i},${j}`] = {
        label: isPair ? `${r1}${r1}` : i < j ? `${r1}${r2}s` : `${r1}${r2}o`,
        action: 'fold',
      }
    })
  )

  const rangeKey = getRangeKey(tableSize, position)
  const ranges   = buildRanges(rangeKey, phase, stack)

  ranges.forEach(({ hands, action, freq = 1.0 }) => {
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
      if (cell) {
        if (!cell.freqs) cell.freqs = {}
        cell.freqs[action] = (cell.freqs[action] || 0) + freq
      }
    })
  })

  RANKS.forEach((_, i) =>
    RANKS.forEach((_, j) => {
      const cell = grid[`${i},${j}`]
      if (cell.freqs) {
        cell.action = Object.entries(cell.freqs).sort(([, a], [, b]) => b - a)[0][0]
      }
    })
  )

  return grid
}
