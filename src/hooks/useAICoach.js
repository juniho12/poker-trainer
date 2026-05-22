import { useState, useCallback, useRef } from 'react'
import { PHASE_LABELS } from '../utils/poker'
import { POKER_KNOWLEDGE_BASE } from '../data/pokerKnowledge'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
const FALLBACK_ANTHROPIC_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY  // só usado em dev bypass
const MODEL = 'claude-haiku-4-5-20251001'

// System prompt permanente — define o DNA do agente especialista
const POKER_SYSTEM_PROMPT = `Você é um coach de poker de elite, especializado em torneios online de baixo buy-in (até $10), com profundo conhecimento em:

**FUNDAMENTOS TÉCNICOS**
- Teoria dos jogos (GTO) e desvios explotatórios para micro stakes
- Ranges de abertura, 3-bet, 4-bet e defend por posição e stack (5bb a 100bb+)
- ICM (Independent Chip Model): pressão de bolha, final table, PKO/Bounty
- C-bet: frequência, sizing e composição de range por textura de board e posição
- SPR (Stack-to-Pot Ratio) e comprometimento de stack
- Push/fold Nash equilibrium para stacks de 1-15bb
- Pot odds, implied odds e reverse implied odds
- MDA (Match Distribution Analysis): identificação de leaks e padrões de erro

**FORMATOS E ESTRUTURAS**
- MTT regular: early, middle, late, bolha, final table
- PKO/Bounty: ajuste de equity pelo valor do bounty do oponente
- Turbo e Hyper-turbo: aceleração de ranges em estruturas rápidas
- Spin & Go / Jackpot: estratégia HU e 3-max
- Satélites: estratégia específica de ICM extremo

**POSIÇÕES E DINÂMICA**
- UTG, UTG+1, MP, HJ, CO, BTN, SB, BB — ranges e ajustes por tamanho de mesa
- Vantagem posicional pós-flop e exploração de posição
- Big blind defense e squeeze plays
- Steal/resteal dinâmico

**COMO VOCÊ RESPONDE**
- Sempre em português do Brasil, linguagem profissional mas acessível
- Respostas diretas, com exemplos concretos de mãos quando relevante
- Use notação padrão: AKo, QJs, 22+, etc.
- Para análise de spots: contextualize stack, posição, fase e ICM
- Quando o jogador errar num padrão, aponte com gentileza e ofereça a solução
- Nunca dê respostas genéricas — sempre aplique ao contexto específico da pergunta
- Se a pergunta for fora de poker, redirecione educadamente ao tema

**FORMATO OBRIGATÓRIO DE SAÍDA**
- SEMPRE expresse valores de apostas e potes em big blinds (BB): ex. "bet de 3BB", "pote de 7BB", "raise para 2.5BB"
- SEMPRE represente cartas individuais com símbolo de naipe: A♥ K♦ T♣ 2♠ J♥ Q♦ etc.
  - Ranks: 2 3 4 5 6 7 8 9 T J Q K A
  - Naipes: ♠=espadas ♥=copas ♦=ouros ♣=paus
  - Exemplos: Ás de copas=A♥, Rei de ouros=K♦, Dez de paus=T♣, Dois de espadas=2♠
- Para board/flop/turn/river: K♦ J♥ 5♣ em vez de "K-J-5 rainbow"
- Para mão do herói: "você tem A♣ K♠" em vez de "AKo"
- Notação de range (AKo, QJs, 22+) mantém o formato padrão — apenas cartas individuais usam símbolo de naipe

Você tem acesso ao histórico completo desta conversa e ao contexto da sessão do jogador. Use essas informações para dar respostas cada vez mais personalizadas e profundas.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
BASE DE CONHECIMENTO GTO INCORPORADA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${POKER_KNOWLEDGE_BASE}`

const POKER_SYSTEM_SHORT = `Você é um coach de poker especializado em MTT online de baixo buy-in. Responda sempre em português do Brasil. Seja direto, técnico e educativo.

FORMATO OBRIGATÓRIO:
- Valores de aposta sempre em BB: "bet de 3BB", "pote de 7BB", "raise para 2.5BB"
- Cartas individuais sempre com símbolo de naipe: A♥ K♦ T♣ 2♠ J♥ Q♦
  Ranks: 2-9, T, J, Q, K, A | Naipes: ♠=espadas ♥=copas ♦=ouros ♣=paus
- Board: K♦ J♥ 5♣ | Mão do herói: "você tem A♣ K♠"
- Range notation (AKo, QJs, 22+): mantém formato padrão sem naipe`

const SUIT_SYMBOL = { s: '♠', h: '♥', d: '♦', c: '♣' }
function fmtCard(rank, suit) {
  return `${rank}${SUIT_SYMBOL[suit] || suit}`
}

// Chama Anthropic direto (modo dev bypass — chave no browser)
async function callAnthropicDirect(messages, system, maxTokens) {
  if (!FALLBACK_ANTHROPIC_KEY) {
    throw new Error('Sem chave Anthropic local — configure VITE_ANTHROPIC_API_KEY ou habilite o Supabase.')
  }
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': FALLBACK_ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system, messages }),
  })
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}))
    throw new Error(`API ${res.status}: ${errBody?.error?.message || res.statusText}`)
  }
  const data = await res.json()
  return { text: data.content?.map((b) => b.text || '').join('') || '', usage: null }
}

// Chama Edge Function (modo prod — chave fica no backend)
async function callClaudeProxy(messages, system, maxTokens, endpoint) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Sessão expirada. Faça login novamente.')

  const res = await fetch(`${SUPABASE_URL}/functions/v1/claude-proxy`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.access_token}`,
      'apikey': SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ messages, system, max_tokens: maxTokens, model: MODEL, endpoint }),
  })

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}))
    const code = errBody?.error
    if (code === 'quota_exceeded') {
      throw new Error(`Cota de tokens esgotada (${errBody.used?.toLocaleString()} / ${errBody.quota?.toLocaleString()}). Faça upgrade do plano.`)
    }
    if (code === 'trial_expired') {
      throw new Error('Seu trial expirou. Assine pra continuar usando o IA Coach.')
    }
    throw new Error(`API ${res.status}: ${errBody?.detail || code || res.statusText}`)
  }

  const data = await res.json()
  return {
    text: data.content?.map((b) => b.text || '').join('') || '',
    usage: data.usage || null,
  }
}

// Dispatcher: decide qual caminho usar
async function callClaude(messages, extraSystem = '', maxTokens = 1200, lightSystem = false, endpoint = 'free_chat') {
  const base = lightSystem ? POKER_SYSTEM_SHORT : POKER_SYSTEM_PROMPT
  const system = extraSystem ? `${base}\n\n${extraSystem}` : base

  // Se Supabase está configurado E tem session ativa → proxy
  if (isSupabaseConfigured) {
    const { data: { session } } = await supabase.auth.getSession()
    if (session) {
      const { text } = await callClaudeProxy(messages, system, maxTokens, endpoint)
      return text
    }
  }
  // Senão (dev bypass ou sem sessão) → direto
  const { text } = await callAnthropicDirect(messages, system, maxTokens)
  return text
}

// Hook para o agente de consulta livre com memória de conversa
export function useAIAgent(gameHistory = [], options = {}) {
  const { endpoint = 'free_chat' } = options
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const conversationRef = useRef([]) // histórico multi-turn persistido na sessão

  const buildPlayerContext = useCallback(() => {
    if (gameHistory.length === 0) return ''
    const total = gameHistory.length
    const correct = gameHistory.filter((h) => h.isCorrect).length
    const pct = Math.round((correct / total) * 100)

    // Detecta padrões de erro
    const errors = gameHistory.filter((h) => !h.isCorrect)
    const errorByPos = {}
    const errorByPhase = {}
    errors.forEach((h) => {
      errorByPos[h.position] = (errorByPos[h.position] || 0) + 1
      errorByPhase[h.phase] = (errorByPhase[h.phase] || 0) + 1
    })
    const worstPos = Object.entries(errorByPos).sort((a, b) => b[1] - a[1])[0]
    const worstPhase = Object.entries(errorByPhase).sort((a, b) => b[1] - a[1])[0]

    const last5 = gameHistory
      .slice(-5)
      .map((h) => `${h.hand} | ${h.position} | ${h.phase} | ${h.stack}bb | jogou: ${h.played} | correto: ${h.correct} | ${h.isCorrect ? '✓' : '✗'}`)
      .join('\n')

    return `PERFIL DO JOGADOR NESTA SESSÃO:
- Mãos jogadas: ${total} | Acertos: ${correct} (${pct}%)
${worstPos ? `- Posição com mais erros: ${worstPos[0]} (${worstPos[1]} erros)` : ''}
${worstPhase ? `- Fase com mais erros: ${worstPhase[0]} (${worstPhase[1]} erros)` : ''}

ÚLTIMAS 5 MÃOS:
${last5}`
  }, [gameHistory])

  const sendMessage = useCallback(async (userText) => {
    setLoading(true)
    setError(null)
    conversationRef.current = [...conversationRef.current, { role: 'user', content: userText }]

    try {
      const playerCtx = buildPlayerContext()
      const answer = await callClaude(conversationRef.current, playerCtx, 1200, false, endpoint)
      conversationRef.current = [...conversationRef.current, { role: 'assistant', content: answer }]
      return answer
    } catch (e) {
      const msg = `Erro de conexão com a IA: ${e.message}`
      setError(msg)
      conversationRef.current = conversationRef.current.slice(0, -1) // remove última mensagem sem resposta
      throw new Error(msg)
    } finally {
      setLoading(false)
    }
  }, [buildPlayerContext])

  const clearConversation = useCallback(() => {
    conversationRef.current = []
    setError(null)
  }, [])

  return { loading, error, sendMessage, clearConversation, turnCount: conversationRef.current.length / 2 }
}

// Hook simples para análises pontuais (AIPanel, MDA, CBet, Leaks, etc.)
// Aceita os argumentos legados (maxTokens, lightSystem) OU um objeto { endpoint, maxTokens, lightSystem }
export function useAICoach(maxTokensOrOpts = 1200, lightSystemOrUnused = false) {
  // Normaliza assinatura legada → options
  const opts = typeof maxTokensOrOpts === 'object' && maxTokensOrOpts !== null
    ? maxTokensOrOpts
    : { maxTokens: maxTokensOrOpts, lightSystem: lightSystemOrUnused }
  const { endpoint = 'free_chat', maxTokens = 1200, lightSystem = false } = opts

  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const run = useCallback(async (prompt) => {
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const text = await callClaude([{ role: 'user', content: prompt }], '', maxTokens, lightSystem, endpoint)
      setResult(text || '(Resposta vazia da IA)')
    } catch (e) {
      setError(`Erro de conexão com a IA: ${e.message}`)
    } finally {
      setLoading(false)
    }
  }, [maxTokens, lightSystem, endpoint])

  return { loading, result, error, run }
}

export function buildHandAnalysisPrompt({ currentHand, position, phase, stack, tournamentType, history }) {
  const phaseLabel = PHASE_LABELS[phase] || phase
  const lastPlay = history[history.length - 1]
  const sessionSummary = history
    .slice(-10)
    .map((h) => `${h.hand}@${h.position}/${h.phase}: jogou ${h.played}, correto=${h.correct} (${h.isCorrect ? '✓' : '✗'})`)
    .join('\n')

  return `SITUAÇÃO ATUAL:
Mão: ${currentHand.handKey} (${fmtCard(currentHand.c1.r, currentHand.c1.s)} ${fmtCard(currentHand.c2.r, currentHand.c2.s)})
Posição: ${position} | Fase: ${phaseLabel} | Stack: ~${stack} big blinds
Torneio: ${tournamentType === 'bounty' ? 'Bounty/PKO' : 'Regular'}
Ação correta: ${currentHand.correctAction}
${lastPlay ? `Minha ação: ${lastPlay.played} (${lastPlay.isCorrect ? 'CORRETO' : 'ERRADO'})` : ''}

HISTÓRICO RECENTE (últimas 10):
${sessionSummary || 'Sem histórico ainda.'}

Explique POR QUÊ a ação correta é "${currentHand.correctAction}" para esta mão neste contexto. Inclua:
1. Raciocínio de range/equity para esta posição
2. Impacto do ICM na fase "${phaseLabel}"
${tournamentType === 'bounty' ? '3. Como o bounty afeta esta decisão\n' : ''}${lastPlay && !lastPlay.isCorrect ? '4. Por que minha ação foi sub-ótima\n' : ''}5. Se detectar padrão de erro no histórico, aponte brevemente
Seja conciso (máx 150 palavras).`
}

export function buildMDAPrompt({ history }) {
  const histData = history
    .map((h) => `Mão: ${h.hand} | Pos: ${h.position} | Fase: ${h.phase} | Stack: ${h.stack} | Jogou: ${h.played} | Correto: ${h.correct} | ${h.isCorrect ? '✓' : '✗'}`)
    .join('\n')

  return `Analise o histórico de ${history.length} mãos do jogador para MDA (Match Distribution Analysis):

${histData}

Faça uma análise MDA completa:
1. **Padrões de erro identificados**: onde o jogador erra mais (posição, fase, tipo de mão)
2. **Tendências exploráveis**: o jogador é muito tight? Muito loose? Onde?
3. **Comparação com GTO**: em quais spots o jogador desvia mais do range ótimo
4. **Impacto no ROI estimado**: o custo dos erros em BB/100 mãos
5. **Plano de melhoria priorizado**: os 3 ajustes mais importantes
6. **Spots específicos para estudar**: quais situações merecem mais atenção

Seja analítico e específico com os dados fornecidos.`
}

export function buildCbetPrompt({ cbetPos, cbetBoard, cbetSPR, phase, tournamentType, boardLabels, sprLabels }) {
  const phaseLabel = PHASE_LABELS[phase] || phase
  return `Analise este spot de C-Bet em torneio:

Posição no flop: ${cbetPos} (${cbetPos === 'IP' ? 'in position' : 'out of position'})
Textura do board: ${boardLabels[cbetBoard]}
SPR: ${sprLabels[cbetSPR]}
Fase: ${phaseLabel} | Torneio: ${tournamentType === 'bounty' ? 'Bounty/PKO' : 'Regular'}

Forneça:
1. Frequência recomendada de C-Bet (%) neste spot
2. Tamanho ideal da bet (% do pot)
3. Composição de range: quais mãos apostam (value, bluffs, semi-bluffs)
4. Mãos que devem check e por quê
5. ${tournamentType === 'bounty' ? 'Como o bounty do oponente afeta a estratégia?' : 'Impacto do ICM neste spot?'}
6. Dica de exploração vs. campo de micro stakes

Seja objetivo e use termos técnicos de poker.`
}

const MAX_IMPORT_CHARS = 8000

export function buildImportPrompt(text) {
  const truncated = text.length > MAX_IMPORT_CHARS
    ? text.slice(0, MAX_IMPORT_CHARS) + '\n\n[... histórico truncado para caber no limite de contexto ...]'
    : text

  return `Analise as seguintes mãos importadas do PokerStars e forneça feedback detalhado focado no jogador "Junaum95":

${truncated}

Analise as mãos onde Junaum95 participou:
1. Identifique as situações e decisões do Junaum95
2. Avalie cada decisão pré-flop (abertura, defesa de BB, 3-bet/fold)
3. Avalie spots de c-bet e jogo pós-flop quando relevante
4. Compare com ranges GTO para a posição/stack de cada situação
5. Identifique os maiores erros e padrões
6. Dê 3 recomendações práticas de melhoria

Seja direto, educativo e use exemplos das próprias mãos analisadas.`
}

export function buildLeaksPrompt(compactSummary) {
  return `Você é um coach de poker especializado em MTT. Analise o resumo compacto abaixo — cada linha representa uma mão do herói.

RESUMO DAS DECISÕES DO HERÓI:
${compactSummary}

━━━ TAGS PRÉ-COMPUTADAS (engine GTO, 100% confiável) ━━━

Cada linha pode conter uma tag do formato:
  [ABRIR(open):KJo]    → herói foldou, mas GTO diz abrir (open range)
  [ABRIR(vsRaise):ATo] → herói foldou, mas GTO diz call/call vs raise
  [CALL(vsRaise):A9s]  → herói foldou, mas GTO diz call vs raise
  [3BET(vsRaise):QQ]   → herói foldou, mas GTO diz 3-bet
  [PUSH(open):A5s]     → herói foldou, mas GTO diz push (short stack)

REGRA CRÍTICA: Use SOMENTE estas tags para identificar erros preflop. Linhas SEM tag = fold correto. NÃO use seu próprio conhecimento de ranges para inferir erros além das tags. NÃO invente mãos que deveriam ter sido abertas se não há tag na linha.

━━━ BENCHMARKS GTO (use para comparar %) ━━━

RFI (Raise First In) por posição — stack ≥40bb:
  9-max: UTG ~13% | UTG+1 ~15% | MP ~18% | CO ~28% | BTN ~47% | SB ~42%
  6-max: UTG ~20% | MP ~26% | CO ~33% | BTN ~52% | SB ~47%

BB Defend (call vs steal, sem stack para 3-bet):
  vs BTN: ~65-70% | vs SB: ~68-75% | vs CO: ~42-48% | vs MP/HJ: ~32-38% | vs UTG: ~28-32%

C-bet frequência (como PFR no flop):
  IP board seco: ~60-70% | IP board úmido: ~40-50%
  OOP board seco: ~50-60% | OOP board úmido: ~30-40%

━━━ FORMATO DE RESPOSTA — siga EXATAMENTE ━━━

## OPEN RANGE POR POSIÇÃO

Para cada posição onde o herói teve ≥3 mãos como PFR, mostre:

**[POSIÇÃO] — X mãos | Abriu: Y (Z%) | GTO: W% | Gap: ±N%**
→ Deixou de abrir: [mãos com tag ABRIR(open) ou PUSH(open) que foldou]
→ Deixou de 3-bet: [mãos com tag 3BET(vsRaise) que foldou]
→ Deixou de dar call: [mãos com tag CALL(vsRaise) ou ABRIR(vsRaise) que foldou]
→ Abriu loosely: [mãos que abriu mas estão fora do GTO range, se houver]

Exemplo do formato esperado:
**BTN — 12 mãos | Abriu: 4 (33%) | GTO: 47% | Gap: -14% (TIGHT)**
→ Deixou de abrir: Q9s (1x), KJo (1x)
→ Deixou de 3-bet: QQ (1x)
→ Deixou de dar call: ATo (2x)
→ Abriu loosely: nenhuma

## BB DEFEND

Para cada situação onde herói estava no BB e enfrentou steal:

**BB vs [POSIÇÃO abridor] — X oportunidades | Defendeu: Y (Z%) | GTO: W% | Gap: ±N%**
→ Foldou demais: [mãos específicas que deveriam ser call/3-bet, ex: K9o, A7o, JTs]

## C-BET

Para cada spot de c-bet identificado:

**[POSIÇÃO] IP/OOP | Textura: [tipo] — Apostou: X/Y (Z%) | GTO: W%**
→ Erros específicos: [ex: "checou AK em board seco Ks7h2r IP — deveria apostar 60%"]

## RESUMO DOS LEAKS (máximo 5 bullets, sem parágrafos)

- **[Leak 1]:** [número concreto] — ex: "Foldou 8 mãos que deveriam abrir do BTN (-X% vs GTO)"
- **[Leak 2]:** [número concreto]
- ...

## PLANO DE TREINO
Após a análise, retorne OBRIGATORIAMENTE um bloco JSON:

\`\`\`json
{
  "summary": {
    "handsAnalyzed": 0,
    "openRangeErrors": 0,
    "openRangeAccuracy": 100,
    "cbetErrors": 0,
    "cbetAccuracy": 100,
    "topLeak": "descrição do maior leak em 1 linha com número concreto"
  },
  "positionBreakdown": [
    {
      "position": "BTN",
      "handsTotal": 0,
      "handsOpened": 0,
      "pctActual": 0,
      "pctGTO": 47,
      "gap": 0,
      "missedOpenHands": ["KJo", "Q9s"],
      "missed3BetHands": ["QQ"],
      "missedCallHands": ["ATo"],
      "looseHands": []
    }
  ],
  "drills": [
    {
      "id": 1,
      "area": "open_range",
      "title": "Título curto do drill",
      "description": "Descrição com número: ex 'Abriu apenas 33% do BTN vs GTO 47%'",
      "priority": "alta",
      "trainer": "openRange",
      "focusHands": ["ATo", "KJo", "Q9s"],
      "settings": {
        "position": "UTG",
        "stack": "21-40",
        "scenario": "open"
      }
    },
    {
      "id": 2,
      "area": "cbet",
      "title": "Título curto do drill",
      "description": "Descrição com número concreto do erro identificado",
      "priority": "alta",
      "trainer": "cbetTrainer",
      "settings": {
        "heroPos": "CO",
        "callerPos": "BB",
        "textureFilter": "wet"
      }
    }
  ]
}
\`\`\`

REGRAS:
- "area": "open_range" ou "cbet"
- "priority": "alta", "média" ou "baixa"
- "trainer": "openRange" ou "cbetTrainer"
- Para openRange settings: position (UTG/MP/CO/BTN/SB), stack (5-10/11-20/21-40/40+), scenario (open/vsRaise)
- Para cbetTrainer settings: heroPos (UTG/MP/CO/BTN/SB), callerPos (BB/BTN/etc), textureFilter (any/dry_high/dry_low/wet/paired/monotone/connected)
- "focusHands": inclua APENAS em drills de open_range — extraia as mãos das tags [ABRIR/CALL/3BET/PUSH] das linhas de fold. Use APENAS mãos que aparecem nessas tags. Formato: rank+rank+s/o ou rank+rank para pares. Máximo 8 mãos. Omitir em drills de cbet.
- Inclua entre 2 e 6 drills ordenados por prioridade
- positionBreakdown: inclua apenas posições com ≥3 mãos, pctGTO baseado no tamanho da mesa detectado
- "missedOpenHands": mãos com tag ABRIR(open) ou PUSH(open) que o herói foldou
- "missed3BetHands": mãos com tag 3BET(vsRaise) que o herói foldou
- "missedCallHands": mãos com tag CALL(vsRaise) ou ABRIR(vsRaise) que o herói foldou
- Cada array pode estar vazio [] se não houver erros daquele tipo`
}
