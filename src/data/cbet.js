export const CBET_RECS = {
  dry: {
    IP: { freq: '70-80%', size: '33-40% pot', note: 'Board favorece PFR. Bet quase toda a range com polarização.' },
    OOP: { freq: '50-60%', size: '40-50% pot', note: 'Sem posição, seja mais seletivo. Foque em nutted hands.' },
  },
  wet: {
    IP: { freq: '40-55%', size: '50-67% pot', note: 'Board conectado. Aposte grande com valor e bluffs com draws.' },
    OOP: { freq: '25-40%', size: '67-75% pot', note: 'OOP em board molhado: check frequente. Aposte apenas nutted.' },
  },
  paired: {
    IP: { freq: '60-75%', size: '25-33% pot', note: 'Board pareado favorece o defensor. Bet small frequente com range.' },
    OOP: { freq: '45-60%', size: '25-33% pot', note: 'Bet pequeno com range ampla. Trips+ aposta grande.' },
  },
  monotone: {
    IP: { freq: '30-45%', size: '33% pot', note: 'Board monotone: a maioria das mãos check. Bet com flush nutted ou air forte.' },
    OOP: { freq: '20-35%', size: '33% pot', note: 'Check quase sempre OOP. Muito difícil defender.' },
  },
  connected: {
    IP: { freq: '35-50%', size: '50-67% pot', note: 'Board conectado: range estreito, tamanho grande. Bluffs com OESD/FD.' },
    OOP: { freq: '20-35%', size: '67% pot', note: 'OOP em board conectado: prefira check-raise com draws fortes.' },
  },
}

export const SPR_NOTES = {
  low: ' <strong>SPR baixo</strong>: considere shove ou jam linha direta.',
  high: ' <strong>SPR alto</strong>: mais cautela, gerencie pot size.',
  mid: '',
}

export const BOARD_LABELS = {
  dry: 'Seco (A-7-2 rainbow)',
  wet: 'Molhado (J-T-9 two-tone)',
  paired: 'Pareado (K-K-5)',
  monotone: 'Monotone (Q-8-3 flush)',
  connected: 'Conectado (8-7-6)',
}

export const SPR_LABELS = {
  low: 'Baixo (<3)',
  mid: 'Médio (3-6)',
  high: 'Alto (>6)',
}
