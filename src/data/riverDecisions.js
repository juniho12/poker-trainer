// River decision matrix
// Key: {ip|oop}_{strengthCat}_{turnAction}
// strengthCat: strong | tpgk | weak | draw (missed) | air
// turnAction:  bet | check
// Note: 'draw' on river means MISSED draw → treated as 'air' internally
// action: 'bet' | 'check'
// sizing: string (% pot) or null

const R = {

  // ═══════════════════════════════════════════════════════════════════════
  // IP — In Position (hero age last)
  // ═══════════════════════════════════════════════════════════════════════

  ip_strong_bet: {
    action: 'bet', sizing: '66-75',
    why: 'Aposta grande de valor river IP com mão muito forte (set, flush, straight, dois pares). Você chegou com dois barrels de valor — extraia o máximo agora. Oponente pode ter top pair, flush menor ou mão que não pode largar.',
  },
  ip_strong_check: {
    action: 'bet', sizing: '50',
    why: 'Bet river IP com mão forte após checar o turn. Sua linha check-bet no river representa trap bem executado — oponente pode tentar bluffar após seu passividade ou value-bet com mão inferior. Aproveite.',
  },

  ip_tpgk_bet: {
    action: 'bet', sizing: '33',
    why: 'Aposta fina de valor river IP com top pair / overpair. Tamanho pequeno (33%) maximiza chamadas de pares menores e mãos marginais. Apostar grande com par único arrisca ser dominado — extraia fino e seguro.',
  },
  ip_tpgk_check: {
    action: 'check',
    why: 'Mão de showdown IP. Após linha passiva (check/check ou check após flop cbet), vá ao showdown. Apostar agora seria inconsistente com sua linha e só faz mãos piores foldarem enquanto mãos melhores chamam.',
  },

  ip_weak_bet: {
    action: 'check',
    why: 'Não aposte com par fraco river IP. Showdown value mínimo — checar e ir ao showdown é mais rentável. Apostas com par fraco só fazem mãos melhores chamarem e mãos piores foldarem: EV negativo.',
  },
  ip_weak_check: {
    action: 'check',
    why: 'Correto checar com par fraco IP no river. Mão de showdown — realize equity mínima e vá ao showdown.',
  },

  ip_air_bet: {
    action: 'check',
    why: 'Desista no river IP sem equity. Se bleffou no turn, agora é hora de parar — a narrativa do bluff esgotou e continuações no river raramente têm fold equity suficiente para ser rentáveis.',
  },
  ip_air_check: {
    action: 'check',
    why: 'Correto checar no river sem equity IP. Vá ao showdown ou descarte quando o oponente apostar.',
  },

  // ═══════════════════════════════════════════════════════════════════════
  // OOP — Out of Position (hero age first)
  // ═══════════════════════════════════════════════════════════════════════

  oop_strong_bet: {
    action: 'bet', sizing: '66',
    why: 'Aposta de valor river OOP com mão forte. Três barrels OOP representam range fortíssima — extraia máximo de pares, draws pagos ou mãos que chamaram múltiplas ruas sem desistir.',
  },
  oop_strong_check: {
    action: 'bet', sizing: '50',
    why: 'Lead river OOP com mão forte após checar turn. Sua linha passiva no turn e aposta no river representa trap — oponente IP pode tentar bluff ou value-bet com mão inferior. Capitalize.',
  },

  oop_tpgk_bet: {
    action: 'bet', sizing: '33',
    why: 'Aposta fina de valor OOP com top pair river. Tamanho pequeno (33%) é chave fora de posição — você quer ser chamado por pares menores sem exagerar o risco. Thin value OOP requer sizing conservador.',
  },
  oop_tpgk_check: {
    action: 'check',
    why: 'Cheque-call ou cheque-fold OOP com top pair no river. Após linha passiva, vá ao showdown — forçar valor com linha inconsistente OOP expõe ao raise e a situações difíceis.',
  },

  oop_weak_bet: {
    action: 'check',
    why: 'Não aposte com par fraco OOP no river. Mão de showdown — cheque e veja o resultado. Apostas com pares fracos OOP raramente extraem valor real e frequentemente são dominadas.',
  },
  oop_weak_check: {
    action: 'check',
    why: 'Correto checar com par fraco OOP no river. Realize equity mínima e vá ao showdown.',
  },

  oop_air_bet: {
    action: 'check',
    why: 'Desista sem equity OOP no river. River é hora de controle de dano — blefar OOP sem equity é EV muito negativo. Oponente IP pode facilmente chamar ou levantar.',
  },
  oop_air_check: {
    action: 'check',
    why: 'Correto checar sem equity OOP. Realize equity mínima e encerre a mão.',
  },
}

export function getRiverDecision(ipOop, strengthCat, turnAction) {
  // Missed draw on river = air
  const cat = strengthCat === 'draw' ? 'air' : strengthCat
  const key = `${ipOop}_${cat}_${turnAction}`
  return R[key] || { action: 'check', sizing: null, why: 'Situação atípica — checar é a jogada padrão mais segura.' }
}
