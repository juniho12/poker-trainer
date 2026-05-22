// C-bet decision matrix: position × board texture × hand strength → action + explanation
// action: 'cbet' | 'check'
// sizing: '33' | '50' | '67' (% of pot) — null if check

const D = {
  // ═══════════════════════════════════════════════════════════════════════════
  // IP — IN POSITION (hero acts last post-flop)
  // ═══════════════════════════════════════════════════════════════════════════

  // ── IP · FLUSH COMPLETO ──────────────────────────────────────────────────────
  ip_dry_high_flush_made:     { action: 'cbet', sizing: '33', why: 'IP + flush feito em board seco: slowplay ou bet pequeno para construir pot. Você tem a mão mais forte possível — não precisa apostar grande. 33% pot convida calls e builds the pot sem assustar.' },
  ip_dry_low_flush_made:      { action: 'cbet', sizing: '33', why: 'IP + flush feito em board baixo: bet pequeno para extrair valor. Flush é mão nutted — use sizing pequeno para manter oponente no pot.' },
  ip_wet_flush_made:          { action: 'cbet', sizing: '50', why: 'IP + flush feito em board molhado: aposte para valor e proteção. Board molhado dá ao oponente draws e pairs que pagarão.' },
  ip_paired_flush_made:       { action: 'cbet', sizing: '33', why: 'IP + flush feito em board pareado: bet pequeno. Flush domina — construa pot gradualmente.' },
  ip_monotone_flush_made:     { action: 'cbet', sizing: '33', why: 'IP + flush feito em board monotone: bet pequeno para inducing. Oponente suspeita de flush — bet pequeno parece mais como value e extrai mais.' },
  ip_connected_flush_made:    { action: 'cbet', sizing: '50', why: 'IP + flush feito em board conectado: aposte. Muitos outs e mãos que pagarão neste board.' },

  // ── OOP · FLUSH COMPLETO ─────────────────────────────────────────────────────
  oop_dry_high_flush_made:    { action: 'cbet', sizing: '50', why: 'OOP + flush feito: aposte para valor. Flush é mão nutted — extraia valor antes de ir OOP em ruas futuras.' },
  oop_dry_low_flush_made:     { action: 'cbet', sizing: '33', why: 'OOP + flush feito em board baixo: bet para construir pot com mão muito forte.' },
  oop_wet_flush_made:         { action: 'cbet', sizing: '67', why: 'OOP + flush feito em board molhado: aposte grande. Board dá ao oponente razões para pagar — extraia máximo com flush.' },
  oop_paired_flush_made:      { action: 'check', sizing: null, why: 'OOP + flush feito em board pareado: check-raise! Induz bluffs do oponente IP. Seu flush domina — extraia mais via check-raise do que bet-fold.' },
  oop_monotone_flush_made:    { action: 'cbet', sizing: '50', why: 'OOP + flush feito em board monotone: aposte para valor. Você tem o flush — extraia valor de pares e draws.' },
  oop_connected_flush_made:   { action: 'cbet', sizing: '67', why: 'OOP + flush feito em board conectado: aposte grande. Board ativo = muitas mãos que pagarão.' },

  // ── IP · TOP PAIR PLUS (set, overpair, dois pares, top pair) ───────────────
  ip_dry_high_top_pair_plus:  { action: 'cbet', sizing: '33', why: 'IP + board seco alto com top pair+: bet pequeno com range ampla. Sua range (como opener) tem enorme vantagem de Ax/Kx — oponente raramente conectou. 33% pot é eficiente e extrai valor de hands médias.' },
  ip_dry_low_top_pair_plus:   { action: 'cbet', sizing: '33', why: 'IP + board baixo seco com top pair+: bet pequeno. Você tem vantagem de overpairs — oponente (BB/SB) tem muitas mãos que não conectaram. Bet de range com 33% pot.' },
  ip_wet_top_pair_plus:       { action: 'cbet', sizing: '67', why: 'IP + board molhado com top pair+: aposte grande (67% pot). Board favorece draws — oponente tem muitos draws que vão pagar. Negue equity e construa pot com valor.' },
  ip_paired_top_pair_plus:    { action: 'cbet', sizing: '33', why: 'IP + board pareado com top pair+: bet pequeno com range ampla. Ninguém conectou forte — trips são raros para ambos. Bet 33% extrai valor sem exagerar.' },
  ip_monotone_top_pair_plus:  { action: 'cbet', sizing: '33', why: 'IP + board monotone com top pair+: bet pequeno. Sem o flush, oponente dificilmente tem mão forte o suficiente para raise. Extraia valor com sizing conservador.' },
  ip_connected_top_pair_plus: { action: 'cbet', sizing: '50', why: 'IP + board conectado com top pair+: bet médio (50% pot). Board favorece range defensora — construa pot com valor mas não exagere. Oponente pode ter draws que precisam pagar.' },

  // ── IP · MIDDLE PAIR ────────────────────────────────────────────────────────
  ip_dry_high_middle_pair:    { action: 'check', sizing: null, why: 'IP + middle pair em board seco: check para pot control. Mão tem showdown value mas é vulnerável. Check e realize equity de graça — não construa pot com mão marginal.' },
  ip_dry_low_middle_pair:     { action: 'check', sizing: null, why: 'IP + middle pair em board baixo: check. Preserve o pot com mão de médio valor. Turn dará mais informação.' },
  ip_wet_middle_pair:         { action: 'check', sizing: null, why: 'IP + middle pair em board molhado: check. Você tem showdown value mas não quer construir pot sem draws ou valor forte. Muitas mãos no turn podem te superar.' },
  ip_paired_middle_pair:      { action: 'check', sizing: null, why: 'IP + middle pair em board pareado: check. Difícil extrair valor — oponente com trip te domina, e sem equity extra não há motivo para apostar.' },
  ip_monotone_middle_pair:    { action: 'check', sizing: null, why: 'IP + middle pair em board monotone: check. Se oponente tem o flush, você perde. Sem o flush, preserve o pot.' },
  ip_connected_middle_pair:   { action: 'check', sizing: null, why: 'IP + middle pair em board conectado: check. Muitas cards no turn podem te superar (straight completes, flush draws, etc.).' },

  // ── IP · BOTTOM PAIR / UNDERPAIR ────────────────────────────────────────────
  ip_dry_high_bottom_pair:    { action: 'check', sizing: null, why: 'IP + bottom pair em board seco: check. Mão fraca com showdown value mínimo. Realize equity no turn sem construir pot.' },
  ip_dry_low_bottom_pair:     { action: 'check', sizing: null, why: 'IP + bottom pair/underpair em board baixo: check. Mão vulnerável — muitas overcards do oponente te superam.' },
  ip_wet_bottom_pair:         { action: 'check', sizing: null, why: 'IP + bottom pair em board molhado: check. Altamente vulnerável. Check e avalie o turn.' },
  ip_paired_bottom_pair:      { action: 'check', sizing: null, why: 'IP + bottom pair em board pareado: check.' },
  ip_monotone_bottom_pair:    { action: 'check', sizing: null, why: 'IP + bottom pair em board monotone: check. Alta vulnerabilidade ao flush.' },
  ip_connected_bottom_pair:   { action: 'check', sizing: null, why: 'IP + bottom pair em board conectado: check. Muitas mãos do oponente te superam neste board.' },

  // ── IP · FLUSH DRAW (semi-bluff) ────────────────────────────────────────────
  ip_dry_high_flush_draw:     { action: 'cbet', sizing: '50', why: 'IP + flush draw em board seco: semi-bluff! Você tem ~9 outs (~36% de equity). Bet 50% pot combina fold equity + equity real. Excelente spot.' },
  ip_dry_low_flush_draw:      { action: 'cbet', sizing: '50', why: 'IP + flush draw em board baixo seco: aposte. Alta equity de draw + fold equity em board onde oponente raramente conectou forte.' },
  ip_wet_flush_draw:          { action: 'cbet', sizing: '67', why: 'IP + flush draw em board molhado: aposte grande. Você tem equity forte (~36%) e o board favorece bets grandes para negar odds de outras draws.' },
  ip_paired_flush_draw:       { action: 'cbet', sizing: '50', why: 'IP + flush draw em board pareado: semi-bluff é rentável. Trips são raros — sua draw tem equity real com pouca resistência.' },
  ip_monotone_flush_draw:     { action: 'cbet', sizing: '33', why: 'IP + flush draw em board monotone: você tem 4 cartas para o flush! Bet pequeno para construir pot. Se oponente tem o flush já feito, ele call. Se não, fold.' },
  ip_connected_flush_draw:    { action: 'cbet', sizing: '67', why: 'IP + flush draw em board conectado: aposte grande. Equity combinada (flush draw + possível straight draw) é muito forte.' },

  // ── IP · OESD (open-ended straight draw, 8 outs) ────────────────────────────
  ip_dry_high_oesd:           { action: 'cbet', sizing: '50', why: 'IP + OESD em board seco: semi-bluff forte com 8 outs (~32% equity). Fold equity + equity real = spot rentável para apostar.' },
  ip_dry_low_oesd:            { action: 'cbet', sizing: '50', why: 'IP + OESD em board baixo: aposte. Draw forte + oponente dificilmente conectou forte em board baixo.' },
  ip_wet_oesd:                { action: 'cbet', sizing: '67', why: 'IP + OESD em board molhado: aposte grande! Board molhado + OESD = equity máxima. Nega odds do oponente e cria fold equity.' },
  ip_paired_oesd:             { action: 'check', sizing: null, why: 'IP + OESD em board pareado: check. Board pareado desfavorece bluffs — oponente tem trips e sua draw fica menos valiosa.' },
  ip_monotone_oesd:           { action: 'cbet', sizing: '33', why: 'IP + OESD em board monotone: bet pequeno. Você tem equity de straight mas cuidado — oponente com flush te domina se completar.' },
  ip_connected_oesd:          { action: 'cbet', sizing: '67', why: 'IP + OESD em board conectado: aposte grande! Máxima equity combinada. Você tem outs fortes e posição.' },

  // ── IP · GUTSHOT (4 outs) ────────────────────────────────────────────────────
  ip_dry_high_gutshot:        { action: 'check', sizing: null, why: 'IP + gutshot em board seco: check. Apenas 4 outs (~17%) — equity insuficiente para semi-bluff rentável. Realize equity de graça no turn.' },
  ip_dry_low_gutshot:         { action: 'check', sizing: null, why: 'IP + gutshot: check. 4 outs não justifica construir pot.' },
  ip_wet_gutshot:             { action: 'check', sizing: null, why: 'IP + gutshot em board molhado: check. Sem equity suficiente — muitas mãos do oponente são fortes aqui.' },
  ip_paired_gutshot:          { action: 'check', sizing: null, why: 'IP + gutshot em board pareado: check.' },
  ip_monotone_gutshot:        { action: 'check', sizing: null, why: 'IP + gutshot em board monotone: check.' },
  ip_connected_gutshot:       { action: 'check', sizing: null, why: 'IP + gutshot: check. Equity insuficiente.' },

  // ── IP · DUAS OVERCARDS ─────────────────────────────────────────────────────
  ip_dry_high_two_overcards:  { action: 'cbet', sizing: '33', why: 'IP + duas overcards em board seco alto: bluff de range justificado! Sua range como opener tem enorme vantagem — oponente raramente conectou. Bet 33% com quase toda a range é GTO.' },
  ip_dry_low_two_overcards:   { action: 'cbet', sizing: '33', why: 'IP + duas overcards em board baixo: bluff forte. Você representa overpairs/overcards que oponente (BB) raramente tem. Board baixo favorece muito a range do opener.' },
  ip_wet_two_overcards:       { action: 'check', sizing: null, why: 'IP + duas overcards em board molhado: check. Sem equity de draw — bluff não é rentável quando oponente tem tantas mãos que conectaram.' },
  ip_paired_two_overcards:    { action: 'cbet', sizing: '33', why: 'IP + duas overcards em board pareado: bet pequeno de range. Ninguém conectou forte — você representa toda a sua range de opener.' },
  ip_monotone_two_overcards:  { action: 'check', sizing: null, why: 'IP + duas overcards em board monotone: check. Oponente pode ter o flush ou flush draw — sem equity, não aposte.' },
  ip_connected_two_overcards: { action: 'check', sizing: null, why: 'IP + duas overcards em board conectado: check. Oponente tem pares, draws e mãos conectadas que resistem ao bluff.' },

  // ── IP · UMA OVERCARD ───────────────────────────────────────────────────────
  ip_dry_high_one_overcard:   { action: 'check', sizing: null, why: 'IP + uma overcard: check. Equity marginal para bluff — realize no turn.' },
  ip_dry_low_one_overcard:    { action: 'cbet', sizing: '33', why: 'IP + uma overcard em board baixo seco: bet pequeno como bluff de range. Board favorece muito o opener — oponente dificilmente tem par forte.' },
  ip_wet_one_overcard:        { action: 'check', sizing: null, why: 'IP + uma overcard em board molhado: check. Equity insuficiente.' },
  ip_paired_one_overcard:     { action: 'check', sizing: null, why: 'IP + uma overcard em board pareado: check.' },
  ip_monotone_one_overcard:   { action: 'check', sizing: null, why: 'IP + uma overcard em board monotone: check.' },
  ip_connected_one_overcard:  { action: 'check', sizing: null, why: 'IP + uma overcard em board conectado: check.' },

  // ── IP · NADA (air puro) ─────────────────────────────────────────────────────
  ip_dry_high_nothing:        { action: 'cbet', sizing: '33', why: 'IP + air em board seco: bluff de range! Em boards secos IP, você deve apostar ~70-80% da sua range para balancear o range. Bet 33% é eficiente com equity mínima.' },
  ip_dry_low_nothing:         { action: 'cbet', sizing: '33', why: 'IP + air em board baixo seco: bluff rentável. Sua range de opener tem enorme vantagem neste board — oponente (BB) dificilmente tem par ou melhor.' },
  ip_wet_nothing:             { action: 'check', sizing: null, why: 'IP + air em board molhado: check. Sem equity, bluff não é rentável — oponente tem muitas mãos que connectaram e vão call.' },
  ip_paired_nothing:          { action: 'check', sizing: null, why: 'IP + air em board pareado: check. Sem equity, preserve o pot.' },
  ip_monotone_nothing:        { action: 'check', sizing: null, why: 'IP + air em board monotone: check. Alto risco — oponente pode ter flush.' },
  ip_connected_nothing:       { action: 'check', sizing: null, why: 'IP + air em board conectado: check. Oponente tem draws, pares e mãos conectadas — bluff sem equity não funciona.' },

  // ═══════════════════════════════════════════════════════════════════════════
  // OOP — OUT OF POSITION (hero age primeiro post-flop)
  // ═══════════════════════════════════════════════════════════════════════════

  // ── OOP · TOP PAIR PLUS ──────────────────────────────────────────────────────
  oop_dry_high_top_pair_plus:  { action: 'cbet', sizing: '50', why: 'OOP + top pair+ em board seco: aposte (50% pot). Extraia valor antes do turn — OOP exige sizing um pouco maior para compensar a desvantagem posicional.' },
  oop_dry_low_top_pair_plus:   { action: 'cbet', sizing: '33', why: 'OOP + top pair+ em board baixo: bet pequeno de range. Sua range tem vantagem — bet frequente com sizing pequeno é eficiente OOP.' },
  oop_wet_top_pair_plus:       { action: 'cbet', sizing: '67', why: 'OOP + top pair+ em board molhado: aposte grande (67% pot). Negue draws do oponente — sem valor forte, você perde o pot para draws que completam.' },
  oop_paired_top_pair_plus:    { action: 'cbet', sizing: '33', why: 'OOP + top pair+ em board pareado: bet pequeno. Range ampla com small bet funciona bem — ninguém conectou forte no board pareado.' },
  oop_monotone_top_pair_plus:  { action: 'cbet', sizing: '50', why: 'OOP + top pair+ em board monotone: aposte. Sem o flush, oponente não tem razão forte para raise. Construa pot com valor.' },
  oop_connected_top_pair_plus: { action: 'cbet', sizing: '67', why: 'OOP + top pair+ em board conectado: aposte grande. Proteja seu valor — board favorece draws do oponente que precisam pagar para continuar.' },

  // ── OOP · MIDDLE PAIR ───────────────────────────────────────────────────────
  oop_dry_high_middle_pair:    { action: 'check', sizing: null, why: 'OOP + middle pair em board seco: check. Sem posição + mão marginal = pot control obrigatório. Check com frequência — reavalie no turn.' },
  oop_dry_low_middle_pair:     { action: 'check', sizing: null, why: 'OOP + middle pair: check para pot control.' },
  oop_wet_middle_pair:         { action: 'check', sizing: null, why: 'OOP + middle pair em board molhado: check. Alta vulnerabilidade OOP.' },
  oop_paired_middle_pair:      { action: 'check', sizing: null, why: 'OOP + middle pair em board pareado: check.' },
  oop_monotone_middle_pair:    { action: 'check', sizing: null, why: 'OOP + middle pair em board monotone: check.' },
  oop_connected_middle_pair:   { action: 'check', sizing: null, why: 'OOP + middle pair em board conectado: check.' },

  // ── OOP · BOTTOM PAIR ───────────────────────────────────────────────────────
  oop_dry_high_bottom_pair:    { action: 'check', sizing: null, why: 'OOP + bottom pair: check. Mão fraca OOP — sempre check.' },
  oop_dry_low_bottom_pair:     { action: 'check', sizing: null, why: 'OOP + bottom pair: check.' },
  oop_wet_bottom_pair:         { action: 'check', sizing: null, why: 'OOP + bottom pair: check.' },
  oop_paired_bottom_pair:      { action: 'check', sizing: null, why: 'OOP + bottom pair: check.' },
  oop_monotone_bottom_pair:    { action: 'check', sizing: null, why: 'OOP + bottom pair: check.' },
  oop_connected_bottom_pair:   { action: 'check', sizing: null, why: 'OOP + bottom pair: check.' },

  // ── OOP · FLUSH DRAW ────────────────────────────────────────────────────────
  oop_dry_high_flush_draw:     { action: 'cbet', sizing: '50', why: 'OOP + flush draw em board seco: semi-bluff! Você tem ~9 outs + a board favorece sua range como opener. Aposte para fold equity máxima antes de ir OOP no turn.' },
  oop_dry_low_flush_draw:      { action: 'cbet', sizing: '50', why: 'OOP + flush draw em board baixo: aposte. Equity real (~36%) + board seco favorece sua range. Fold equity boa.' },
  oop_wet_flush_draw:          { action: 'cbet', sizing: '67', why: 'OOP + flush draw em board molhado: aposte grande! Você tem equity forte e nega odds de mãos que te superam. Bet grande OOP é justificado com draw forte.' },
  oop_paired_flush_draw:       { action: 'check', sizing: null, why: 'OOP + flush draw em board pareado: check. Board desfavorável para bluffs OOP. Realize equity de graça no turn.' },
  oop_monotone_flush_draw:     { action: 'check', sizing: null, why: 'OOP + flush draw em board monotone: TRAP! Você tem 4 cartas para o flush — check-raise ou check-call é mais lucrativo que bet. Extraia mais valor via indução.' },
  oop_connected_flush_draw:    { action: 'cbet', sizing: '67', why: 'OOP + flush draw em board conectado: aposte grande! Alta equity combinada (flush + possível straight). Ataque antes que turn piore sua posição OOP.' },

  // ── OOP · OESD ──────────────────────────────────────────────────────────────
  oop_dry_high_oesd:           { action: 'check', sizing: null, why: 'OOP + OESD em board seco: check. OOP sem posição — realize equity de graça no turn. Board seco não justifica semi-bluff OOP.' },
  oop_dry_low_oesd:            { action: 'cbet', sizing: '50', why: 'OOP + OESD em board baixo: aposte. Board favorece sua range de opener e você tem 8 outs reais. Fold equity + equity real justificam bet OOP.' },
  oop_wet_oesd:                { action: 'cbet', sizing: '67', why: 'OOP + OESD em board molhado: aposte grande! Alta equidade (~32%) em board molhado. Ataque enquanto tem fold equity.' },
  oop_paired_oesd:             { action: 'check', sizing: null, why: 'OOP + OESD em board pareado: check. Difícil realizar equity OOP em board pareado.' },
  oop_monotone_oesd:           { action: 'check', sizing: null, why: 'OOP + OESD em board monotone: check. Sem flush, sua draw fica subordinada ao flush do oponente.' },
  oop_connected_oesd:          { action: 'cbet', sizing: '50', why: 'OOP + OESD em board conectado: aposte. Equity forte com 8 outs em board que favorece bets para proteger seu range.' },

  // ── OOP · GUTSHOT ───────────────────────────────────────────────────────────
  oop_dry_high_gutshot:        { action: 'check', sizing: null, why: 'OOP + gutshot: check. 4 outs (~17%) é insuficiente para semi-bluff OOP. Realize equity de graça.' },
  oop_dry_low_gutshot:         { action: 'check', sizing: null, why: 'OOP + gutshot: check.' },
  oop_wet_gutshot:             { action: 'check', sizing: null, why: 'OOP + gutshot: check.' },
  oop_paired_gutshot:          { action: 'check', sizing: null, why: 'OOP + gutshot: check.' },
  oop_monotone_gutshot:        { action: 'check', sizing: null, why: 'OOP + gutshot: check.' },
  oop_connected_gutshot:       { action: 'check', sizing: null, why: 'OOP + gutshot: check.' },

  // ── OOP · DUAS OVERCARDS ────────────────────────────────────────────────────
  oop_dry_high_two_overcards:  { action: 'check', sizing: null, why: 'OOP + duas overcards em board seco: check. Sem posição e sem par — bluff OOP não é rentável sem equity.' },
  oop_dry_low_two_overcards:   { action: 'check', sizing: null, why: 'OOP + duas overcards em board baixo: check. Apesar da range advantage, OOP sem equity é custoso.' },
  oop_wet_two_overcards:       { action: 'check', sizing: null, why: 'OOP + duas overcards em board molhado: check. Alta vulnerabilidade OOP.' },
  oop_paired_two_overcards:    { action: 'check', sizing: null, why: 'OOP + duas overcards em board pareado: check.' },
  oop_monotone_two_overcards:  { action: 'check', sizing: null, why: 'OOP + duas overcards em board monotone: check.' },
  oop_connected_two_overcards: { action: 'check', sizing: null, why: 'OOP + duas overcards em board conectado: check.' },

  // ── OOP · UMA OVERCARD ──────────────────────────────────────────────────────
  oop_dry_high_one_overcard:   { action: 'check', sizing: null, why: 'OOP + uma overcard: check. Equity insuficiente para c-bet OOP.' },
  oop_dry_low_one_overcard:    { action: 'check', sizing: null, why: 'OOP + uma overcard: check.' },
  oop_wet_one_overcard:        { action: 'check', sizing: null, why: 'OOP + uma overcard: check.' },
  oop_paired_one_overcard:     { action: 'check', sizing: null, why: 'OOP + uma overcard: check.' },
  oop_monotone_one_overcard:   { action: 'check', sizing: null, why: 'OOP + uma overcard: check.' },
  oop_connected_one_overcard:  { action: 'check', sizing: null, why: 'OOP + uma overcard: check.' },

  // ── OOP · NADA ──────────────────────────────────────────────────────────────
  oop_dry_high_nothing:        { action: 'check', sizing: null, why: 'OOP + air em board seco: check. Sem posição e sem equity — bluff OOP com air não é rentável. Preserve o pot.' },
  oop_dry_low_nothing:         { action: 'check', sizing: null, why: 'OOP + air: check.' },
  oop_wet_nothing:             { action: 'check', sizing: null, why: 'OOP + air em board molhado: check.' },
  oop_paired_nothing:          { action: 'check', sizing: null, why: 'OOP + air em board pareado: check.' },
  oop_monotone_nothing:        { action: 'check', sizing: null, why: 'OOP + air em board monotone: check.' },
  oop_connected_nothing:       { action: 'check', sizing: null, why: 'OOP + air em board conectado: check.' },
}

export function getCbetDecision(ipOop, boardTexture, handStrength) {
  const key = `${ipOop}_${boardTexture}_${handStrength}`
  return D[key] || { action: 'check', sizing: null, why: 'Spot não mapeado — check como linha padrão segura.' }
}

export const TEXTURE_LABELS = {
  dry_high:  'Seco Alto (A-7-2 rainbow)',
  dry_low:   'Seco Baixo (8-4-2 rainbow)',
  wet:       'Molhado (J-T-8 two-tone)',
  paired:    'Pareado (K-K-5)',
  monotone:  'Monotone (Q-8-3 flush)',
  connected: 'Conectado (8-7-6)',
}

export const STRENGTH_LABELS = {
  flush_made:     'Flush Completo',
  top_pair_plus:  'Top Pair+ (par alto, dois pares, trinca, sobrepair)',
  middle_pair:    'Middle Pair (par do meio)',
  bottom_pair:    'Bottom Pair / Underpair',
  flush_draw:     'Flush Draw (4 cartas para flush ~36%)',
  oesd:           'OESD (straight draw aberto — 8 outs ~32%)',
  gutshot:        'Gutshot (straight draw interno — 4 outs ~17%)',
  two_overcards:  'Duas Overcards',
  one_overcard:   'Uma Overcard',
  nothing:        'Sem conexão (air)',
}

export const STRENGTH_COLORS = {
  flush_made:     '#14b8a6',
  top_pair_plus:  '#22c55e',
  middle_pair:    '#84cc16',
  bottom_pair:    '#f59e0b',
  flush_draw:     '#06b6d4',
  oesd:           '#3b82f6',
  gutshot:        '#8b5cf6',
  two_overcards:  '#f97316',
  one_overcard:   '#ef4444',
  nothing:        '#6b7280',
}
