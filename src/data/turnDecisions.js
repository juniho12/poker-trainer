// Turn decision matrix
// Key: {ip|oop}_{strengthCat}_{flopAction}
// strengthCat: strong | tpgk | weak | draw | air
// flopAction:  cbet | check
// action: 'bet' | 'check'
// sizing: string (% pot) or null

const T = {

  // ═══════════════════════════════════════════════════════════════════════
  // IP — In Position (hero age last)
  // ═══════════════════════════════════════════════════════════════════════

  ip_strong_cbet: {
    action: 'bet', sizing: '50-66',
    why: 'Continue barrelando IP com mão muito forte (dois pares, set, flush, straight). Você apostou o flop — continue construindo o pote no turn. Oponente pode ter top pair, draws ou pares menores que pagarão múltiplas ruas.',
  },
  ip_strong_check: {
    action: 'bet', sizing: '50',
    why: 'C-bet atrasado (delayed cbet) IP com mão forte. Checar o flop e apostar o turn é uma linha poderosa que representa range premium. Extraia valor agora — oponente pode tentar bluff após seu check no flop.',
  },

  ip_tpgk_cbet: {
    action: 'bet', sizing: '33-50',
    why: 'Continue apostando IP com top pair / overpair no turn. Aposta de proteção e thin value — tamanho menor mantém equilíbrio. Oponente pode ter draws que precisam pagar e pares menores que chamam.',
  },
  ip_tpgk_check: {
    action: 'check',
    why: 'Após checar o flop IP, cheque novamente com top pair para pot control. Mão de showdown sólida — realize equity barato e avalie o river para possível thin value bet se checar atrás.',
  },

  ip_weak_cbet: {
    action: 'check',
    why: 'Abandone a aposta com par fraco no turn IP. Sem equity suficiente para segunda rua — continuar apostando só constrói pote que você tende a perder. Vá ao showdown de graça.',
  },
  ip_weak_check: {
    action: 'check',
    why: 'Correto checar com par fraco IP. Controle o pote e realize equity passivamente. Não há justificativa para apostar sem valor claro ou draw.',
  },

  ip_draw_cbet: {
    action: 'bet', sizing: '50',
    why: 'Continue semi-bluffando IP com seu draw no turn. Você tem fold equity + equity real (flush draw: ~36%, OESD: ~32%). Pressione antes do river quando as odds de chamada aumentam. Você ganha tanto por fold quanto se completar.',
  },
  ip_draw_check: {
    action: 'bet', sizing: '33',
    why: 'Delayed semi-bluff IP: aposte turn com draw após checar o flop. Você tem equity e fold equity — use-as antes do river. Aposta pequena oferece odds ruins ao oponente e protege seu equity.',
  },

  ip_air_cbet: {
    action: 'check',
    why: 'Desista do bluff no turn IP. Sem equity nem showdown value, continuar apostando é EV negativo. Dois barrels de puro ar sem draw não são rentáveis. Aceite a perda mínima.',
  },
  ip_air_check: {
    action: 'check',
    why: 'Correto checar sem equity IP. Blefar sem draw ou showdown value não tem fundamento matemático. Descarte ou espere pelo showdown.',
  },

  // ═══════════════════════════════════════════════════════════════════════
  // OOP — Out of Position (hero age first)
  // ═══════════════════════════════════════════════════════════════════════

  oop_strong_cbet: {
    action: 'bet', sizing: '50-66',
    why: 'Continue barrelando OOP com mão muito forte no turn. Construa o pote antes do river — oponente IP pode levantar ou chamar com range amplo. Extraia valor máximo com mão que domina a range dele.',
  },
  oop_strong_check: {
    action: 'bet', sizing: '50',
    why: 'Lead turn OOP com mão forte após check-check no flop. Excelente spot — oponente checou atrás demonstrando fraqueza. Sua aposta extrai valor e protege contra overcards no river.',
  },

  oop_tpgk_cbet: {
    action: 'bet', sizing: '33',
    why: 'Aposta pequena de proteção/thin value OOP com top pair no turn. Tamanho menor (33%) minimiza o risco fora de posição e ainda extrai valor de pares menores. Apostar grande OOP com um par é perigoso.',
  },
  oop_tpgk_check: {
    action: 'check',
    why: 'Cheque com top pair OOP após check-check no flop. Realize equity passivamente — vá ao showdown barato. Apostar OOP com top pair depois de checar o flop cria linha inconsistente.',
  },

  oop_weak_cbet: {
    action: 'check',
    why: 'Desista com par fraco OOP no turn. Sem equity suficiente para segunda aposta fora de posição. Continuar construindo o pote com mão marginal é EV negativo — controle o dano.',
  },
  oop_weak_check: {
    action: 'check',
    why: 'Correto checar com par fraco OOP. Realize equity passivamente com mão marginal. Fora de posição, pares fracos são mãos de pot control.',
  },

  oop_draw_cbet: {
    action: 'bet', sizing: '50',
    why: 'Semi-bluff turn OOP com draw após c-bet no flop. Você tem equity real e fold equity — pressione o oponente IP antes do river. OOP com draw forte, manter agressão é estratégia correta.',
  },
  oop_draw_check: {
    action: 'bet', sizing: '33',
    why: 'Lead turn OOP com draw após check-check no flop. Com draw forte (flush draw ou OESD), uma aposta pequena aplica pressão e pode ganhar o pote sem ver o river. Realize equity com agressão.',
  },

  oop_air_cbet: {
    action: 'check',
    why: 'Desista do bluff OOP no turn. Sem equity, blefar fora de posição é EV muito negativo — oponente IP tem toda a informação e pode levantar ou simplesmente chamar confortavelmente.',
  },
  oop_air_check: {
    action: 'check',
    why: 'Correto checar sem equity OOP. Realize equity mínima e descarte ou vá ao showdown.',
  },
}

export function getTurnDecision(ipOop, strengthCat, flopAction) {
  const key = `${ipOop}_${strengthCat}_${flopAction}`
  return T[key] || { action: 'check', sizing: null, why: 'Situação atípica — checar é a jogada padrão mais segura.' }
}
