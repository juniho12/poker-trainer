// Base de conhecimento GTO — domínio público, teoria matemática e consenso da comunidade
// Derivado de: ICMIZER, HRC (Hold'em Resources Calculator), Nash equilibrium calculators,
// PioSOLVER, solvers open-source, e teoria consolidada de torneios (Sklansky, Chen, Elias et al.)
// Revisado e corrigido contra Nash equilibrium real (chip EV) — v2

export const POKER_KNOWLEDGE_BASE = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SEÇÃO 1 — RANGES DE ABERTURA PRÉ-FLOP (RFI)
Contexto: MTT, sem limpers, primeiro a abrir, deep stack (30bb+)
Nota: GTO usa estratégias mistas — as listas abaixo são simplificações de pure strategy
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

MESA 9-MAX (early/middle stage, 30bb+)
UTG  (~13%): 66+, A8s+, A5s, ATo+, KTs+, KQo, QJs, JTs, T9s
UTG1 (~15%): 55+, A7s+, A5s, A9o+, KTs+, KJo+, QJs, JTs, T9s
MP   (~18%): 44+, A5s+, A8o+, K9s+, KTo+, QTs+, QJo, JTs, T9s, 98s
HJ   (~22%): 33+, A4s+, A7o+, K8s+, KTo+, QTs+, QJo, JTs, T9s, 98s, 87s
CO   (~28%): 22+, A3s+, A6o+, K7s+, K9o+, Q9s+, QTo+, JTs, T9s, 98s, 87s, 76s
BTN  (~47%): 22+, A2s+, A4o+, K4s+, K8o+, Q7s+, QTo+, J8s+, JTo, T7s+, 96s+, 86s+, 76s, 65s
SB   (~42%): 22+, A2s+, A6o+, K6s+, K9o+, Q8s+, QTo+, J9s+, JTo, T8s+, 97s+, 87s (raise/fold vs BB)
BB   : Defende vs steal (ver seção 3)

MESA 6-MAX (ajuste — mais aberto que 9-max)
UTG  (~20%): 55+, A7s+, A5s, ATo+, KTs+, KJo+, QJs, JTs, T9s, 98s
MP   (~26%): 33+, A5s+, A8o+, K9s+, KTo+, QTs+, QJo, JTs, T9s, 98s, 87s
CO   (~33%): 22+, A3s+, A6o+, K7s+, K9o+, Q8s+, QTo+, JTs, T9s, 98s, 87s, 76s
BTN  (~52%): 22+, A2s+, A3o+, K2s+, K7o+, Q5s+, Q9o+, J7s+, JTo, T7s+, 96s+, 86s+, 75s+, 65s
SB   (~47%): 22+, A2s+, A5o+, K5s+, K8o+, Q7s+, Q9o+, J8s+, JTo, T8s+, 97s+, 87s, 76s

AJUSTES POR STACK (short/mid stack, MTT):
Stack 25-35bb: eliminar conectores offsuit, suited baixos marginals; contrair ~20%
Stack 16-24bb: modo semi-push/fold. Open/fold transita para open/call/push
Stack 10-15bb: push/fold quase puro — ver Seção 2 (Nash equilibrium)
Stack ≤9bb: Nash equilibrium puro — fold ou shove, nunca limp ou raise/fold

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SEÇÃO 2 — PUSH/FOLD NASH EQUILIBRIUM
Fonte: HRC, ICMIZER — Chip EV puro (sem ICM)
ATENÇÃO: Com ICM (bolha/final table), contrair ~20-40% dessas ranges
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

═══════════════════════════════════════
SB PUSH vs BB (1 caller — cenário mais HU-like)
═══════════════════════════════════════

≤4bb  : qualquer mão (100%)
5bb   : ~92% — 22+, Ax, K2s+, K4o+, Q2s+, Q7o+, J4s+, J8o+, T6s+, T9o, 95s+, 85s+, 75s+, 64s+, 54s
7bb   : ~78% — 22+, A2+, K2s+, K6o+, Q5s+, Q9o+, J7s+, JTo, T7s+, T9o, 97s+, 87s, 76s, 65s
10bb  : ~65% — 22+, A2s+, A3o+, K5s+, K8o+, Q8s+, QTo+, J8s+, JTo, T8s+, 97s+, 87s
12bb  : ~52% — 22+, A2s+, A7o+, K9s+, KJo+, Q9s+, QJo, JTs, T9s
15bb  : ~40% — 33+, A2s+, A9o+, KTs+, KQo, QTs+, JTs
18bb  : ~28% — 66+, A5s+, AJo+, KJs+, KQo
20bb  : ~20% — 88+, A8s+, AQo+, KQs

═══════════════════════════════════════
BTN PUSH vs BB (SB folds — chip EV)
═══════════════════════════════════════

≤4bb  : qualquer mão (100%)
5bb   : ~90% — 22+, Ax, K2s+, K5o+, Q4s+, Q8o+, J6s+, J9o+, T7s+, T9o, 96s+, 86s+, 76s, 65s
7bb   : ~73% — 22+, A2+, K4s+, K8o+, Q7s+, QTo+, J8s+, JTo, T8s+, 97s+, 87s, 76s
10bb  : ~60% — 22+, A2s+, A5o+, K7s+, K9o+, Q8s+, QJo+, J9s+, JTo, T9s, 98s
12bb  : ~48% — 22+, A2s+, A8o+, KTs+, KQo, Q9s+, QJo, JTs
15bb  : ~36% — 44+, A3s+, ATo+, KJs+, KQo, QTs+
18bb  : ~25% — 66+, A7s+, AQo+, KQs
20bb  : ~18% — 88+, ATs+, AQo+, KQs

═══════════════════════════════════════
CO PUSH vs BTN+SB+BB (~10bb — 3 callers possíveis)
═══════════════════════════════════════

10bb  : ~28% — 55+, A7s+, A9o+, KTs+, KQo, QJs
12bb  : ~20% — 77+, A9s+, AJo+, KQs
15bb  : ~12% — 99+, ATs+, AQo+

═══════════════════════════════════════
HJ/MP PUSH vs CO+BTN+SB+BB (~10bb — 4 callers)
═══════════════════════════════════════

10bb  : ~20% — 66+, A9s+, AJo+, KQs
12bb  : ~13% — 88+, ATs+, AQo+
15bb  : ~8%  — QQ+, AJs+, AKo

═══════════════════════════════════════
CALL RANGES — BB defendendo vs push (chip EV Nash)
═══════════════════════════════════════

BB call vs BTN push (SB j´a foldou):
5bb shove  : ~42% — 22+, A2+, K8s+, KTo+, QTs+, JTs, T9s
8bb shove  : ~30% — 22+, A5s+, A9o+, K9s+, KQo, QJs, JTs
10bb shove : ~22% — 33+, A7s+, ATo+, KTs+, KQo
12bb shove : ~16% — 55+, A8s+, AJo+, KQs
15bb shove : ~10% — 77+, ATs+, AQo+
20bb shove : ~6%  — TT+, AQs+, AKo

BB call vs SB push:
10bb shove : ~30% — 22+, A5s+, A8o+, KTs+, KQo, QJs, JTs
15bb shove : ~18% — 33+, A8s+, AJo+, KQs
20bb shove : ~10% — 66+, ATs+, AQo+, KQs

REFERÊNCIA DE EQUITY MÍNIMA PARA CALL:
Call é +EV quando: sua equity ≥ (aposta adversária) / (pot total após call)
Ex: BB tem 9bb, SB faz all-in por 14bb total. Pot = 14+9=23bb. Call = 8bb
    Equity mínima = 8/23 = 34.8% para breakeven em chip EV (sem ICM)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SEÇÃO 3 — RANGES DE 3-BET E DEFEND
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

3-BET RANGES vs open UTG (deep stack 40bb+):
BTN 3-bet (~10%): QQ+, AKs, AKo, AQs (value) + A5s-A3s, KQs, KJs, QJs (bluff)
CO 3-bet  (~7%) : KK+, AKs, AQs (value) + A5s-A4s, KQs (bluff)
BB 3-bet  (~12%): JJ+, AQs+, AKo (value) + A5s-A2s, K9s, QJs, J9s (bluff)
SB 3-bet  (~9%) : QQ+, AQs+, AKo (value) + A4s-A2s, KTs, QJs (bluff)

3-BET RANGES vs open BTN (campo amplo):
BB 3-bet  (~15%): TT+, AJs+, AQo+ (value) + A5s-A2s, K9s-KTs, QJs, JTs, T9s (bluff)
SB 3-bet  (~12%): JJ+, AQs+, AKo (value) + A4s-A2s, KTs, QJs, J9s (bluff)

3-BET POLARIZADO vs LINEAR:
Polarizado: value pesado + bluffs sem showdown value (A5s, A3s como bluff)
  → Usar vs opens amplos (BTN, CO) onde range adversária é fraca
Linear: apenas value + near-value (AJs, KQs como valor de segunda linha)
  → Usar vs opens fechados (UTG, UTG1) onde range adversária é forte

DEFEND vs 3-BET (com JJ-QQ):
≥40bb: 4-bet/call é padrão — muita equity para foldar
25-40bb: 4-bet/fold ou call (commit threshold ~33% do stack em jogo)
<20bb: shove direto > call > fold (stack size já define a linha)

COLD 4-BET RANGE (vs open + 3-bet):
Padrão: QQ+, AKs (~3-4%)
MTT com ICM: KK+, AKs — muito seletivo perto de bolha

BB DEFEND vs steal (sem stack para 3-bet all-in):
Vs BTN open: defender ~65-70% (pot odds + posição passiva não tão severa)
Vs SB open : defender ~68-75% (pot odds melhores — paga apenas metade)
Vs CO open : defender ~42-48%
Vs MP/HJ   : defender ~32-38%
Vs UTG     : defender ~28-32%
Princípio: fold frequency deve ser baixo o suficiente para o adversário não ter lucro no steal

SQUEEZE (3-bet com caller entre você e o abridor):
Apertar range significativamente vs caller — mais callers = mais tight na squeeze
Vs 1 caller: ampla squeeze com bluffs (A2s+, K9s+, suited connectors)
Vs 2+ callers: apenas value forte e semi-bluffs com equity real

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SEÇÃO 4 — ICM: INDEPENDENT CHIP MODEL
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CONCEITO CENTRAL:
Chips em torneio têm valor decrescente marginal — dobrar seu stack NÃO dobra seu $EV.
Ex: Com 10% dos chips na mesa, seu $EV ≠ 10% do prize pool (é menor, pois outros jogadores
têm mais chance de sobrevivência). ICM converte chips em equity monetária real.

BUBBLE FACTOR (BF) — pressão ICM:
BF = equity $ perdida ao bust / equity $ ganha ao duplicar
Quanto maior o BF, mais tight você deve jogar em spots de all-in.
BF = 1.0 → jogue chip EV puro (sem pressão ICM)
BF = 2.0 → precisa de 2x mais equity para justificar o mesmo call

FASES E PRESSÃO ICM TÍPICA (torneio 9-max, payout 50/30/20):
Early stage (muitos jogadores, longe da bolha): BF ≈ 1.0-1.1
Middle stage (2x jogadores até a caixa): BF ≈ 1.2-1.5
Bolha iminente (1-3 jogadores até a caixa): BF ≈ 2.0-3.5+
Bolha explodiu (just made it): BF retorna a ~1.0-1.3 — hora de pressionar
Final table, 6 left (prêmios steepados): BF ≈ 1.4-2.0
Final table, 3 left (payout grande): BF ≈ 1.2-1.5
Heads-up: BF ≈ 1.0 (tudo em jogo, praticamente chip EV)

SITUAÇÕES CRÍTICAS DE ICM:

1. BOLHA: Big stack pressiona sem risco. Mid stack evita confronto vs big stack.
   Short stack TEM PERMISSÃO de shover mais amplo — campo evita chamar para não bust.

2. COVER (você cobre o oponente): Eliminar vs ser eliminado tem peso ICM diferente.
   Quando você "cobre" alguém, pode chamar mais amplo. Quando você está "covered", fold mais.

3. NEAR-DEAL / ICM CHOP: Deal por equity de chip geralmente favorece o big stack.
   Deal ICM favorece stacks equilibrados. Negocie com base na equity ICM real, não em chips.

4. FINAL TABLE BUBBLE: Ex — 10 jogadores, 9 pagos. Máxima pressão.
   O 10º colocado (short stack) tem leverage — campo evita chamar por ICM.
   Big stack deve pressionar todo mundo (especialmente mid stacks com medo de bolha).

EQUIDADE MÍNIMA COM ICM:
Equity mínima para call = (equity normal para breakeven) × bubble factor
Ex: call requer 35% equity em chip EV, BF = 2.0 → precisa de ~52% equity real
Ex: call requer 35% equity em chip EV, BF = 1.3 → precisa de ~40% equity real

PUSH RANGE AJUSTADA POR ICM (na bolha):
Contrair Nash chip EV range em ~20-35% dependendo do BF.
Com BF ≈ 2.0: só push com as melhores ~60% do que Nash puro indicaria.
Com BF ≈ 3.0+: push apenas com mãos que têm equity sólida mesmo vs call range ampla.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SEÇÃO 5 — C-BET: FREQUÊNCIA E SIZING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PRINCÍPIO GERAL:
C-bet é lucrativa quando sua range tem RANGE ADVANTAGE + NUT ADVANTAGE.
Range advantage = mais equidade total. Nut advantage = mais mãos nutted.
Só range adv → bet pequeno e frequente. Só nut adv → bet grande e infrequente (polarizado).

C-BET IN POSITION (IP) POR TEXTURA DE BOARD:

Board SECO rainbow (A-7-2r, K-8-3r):
Frequência: 70-80% | Sizing: 25-33% pot
Range para bet: todos os Ax/Kx, overpairs, bluffs com backdoor draws (76s BDFD, 65s BDFD)
Range para check: medium strength sem redraw (QQ/JJ em A-alto — trap line, pot control)

Board ÚMIDO conectado (J-T-9, 8-7-6, T-8-6):
Frequência: 35-50% | Sizing: 50-67% pot
Range para bet: top pair+ com kicker forte, sets, draws fortes (FD+OESD, OESD nutted)
Range para check: overpairs sem redraw, medium pairs, bluffs sem equity

Board PAREADO (K-K-5, A-A-7, 9-9-3):
Frequência: 60-75% | Sizing: 25-33% pot
Range para bet: range ampla incluindo bluffs — ninguém conectou forte, bet pequeno é exploitável
Range para check: trips+ em trap line, mãos que querem inducing bluffs

Board MONOTONE (Q-8-3 flush, K-7-2 flush):
Frequência: 30-40% | Sizing: 33% pot
Range para bet: flush nutted (As, Ks no suit do board), top pair + FD nut, puro bluff é raro
Range para check: a grande maioria — sem o flush é difícil apostar com credibilidade

Board BAIXO SECO (5-4-2r, 6-3-2r):
Frequência: 80-90% | Sizing: 25-33% pot
Motivo: range PFR tem enorme vantagem de overpairs vs range defensora (low boards não conectam)
Range para bet: quase toda a range — overpairs, overcards, bluffs todos têm equity

Board MIDDLING CONECTADO (7-6-5, 9-8-7):
Frequência: 30-45% | Sizing: 50-67% pot
Range para bet: sets, dois pares, OESD nutted, flush draws fortes
Range para check: overpairs (vulneráveis), single pairs sem backup, bluffs secos

C-BET OUT OF POSITION (OOP) — Reduzir 15-20% de frequência:
OOP você tem desvantagem de informação pós-bet (agir primeiro no turn/river).
Proteja sua check range com nutted hands para ter credibilidade no check-raise.
OOP dry: 50-60% | OOP wet: 20-32% | OOP monotone: 15-25% | OOP low dry: 65-75%

SPR E DECISÕES DE BET:
SPR < 1.5: commit ou fold com top pair+. Bet sizing amplo com range toda.
SPR 2-4  : bet médio. Gerencie pot para não se comprometer sem equity.
SPR 4-7  : bet selectivo. Bluffs precisam de equity real (semi-bluffs, não puro air).
SPR > 7  : menor frequência de c-bet. Projete 3 streets de valor — seja seletivo.

DOUBLE BARREL (flop + turn):
Aposte turn quando: board runa carta que ajuda sua range (overcard, conecta com sua range)
ou quando você tem semi-bluff (draw) que mantém equity.
Evite double barrel: quando turn conecta range adversária e você não tem equity real.

TRIPLE BARREL (river):
Use apenas com value ou bluffs que têm boa combinação de blockers + desconecta range adversária.
Bluffs de river ideais: bloqueiam mãos de call adversárias E não bloqueiam mãos de fold.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SEÇÃO 6 — PKO/BOUNTY: EQUITY AJUSTADA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CONCEITO CHAVE:
Em PKO, 50% do bounty de cada jogador vai para quem o elimina, 50% fica "no stack"
do eliminado e é repassado quando o próximo jogador o eliminar.
→ O bounty aumenta a equity real do seu call. Você deve chamar mais amplo vs oponentes com bounty alto.

CÁLCULO DO BOUNTY EQUITY:
Equity extra = (Bounty do oponente × 0.5) / (Pot total após seu call)
Equity mínima ajustada = equity normal mínima − equity extra do bounty

Exemplo prático:
  Você call $20 em pot de $40. Bounty do oponente = $5.
  Equity extra = ($5 × 0.5) / $40 = 6.25%
  Se call normal precisaria de 33% equity → com bounty precisa apenas de ~27%

AJUSTE DE RANGE PKO:
Bounty = 1-2 BBs de equity extra  → +3-5% mais combos no call range
Bounty = 5-10 BBs de equity extra → +10-15% mais combos (call muito mais amplo)
Bounty = 20%+ do pot            → pode chamar com equity bem abaixo do normal
LIMITE: nunca chame sem pelo menos 20% equity real + bounty equity cobrindo o restante.

SITUAÇÕES ESPECIAIS PKO:
Re-entry: ao eliminar alguém que faz re-entry, você RECEBE o bounty normalmente.
  O jogador re-entrante começa com um novo bounty menor (sem o acumulado).
  → Eliminar no final do re-entry period é mais valioso (sem risco de "ressurreição com bounty").

Short stack com bounty alto: prime target. Chame muito mais amplo — EV do bounty é alto.
  Cálculo: se bounty = metade do pot, você pode chamar praticamente qualquer mão com equity.

Seu próprio bounty é alto: VOCÊ se torna o alvo preferencial.
  Campo chama mais vs você e pressiona mais. Reduza blefos, seja mais seletivo em confrontos.

PKO vs ICM na bolha: Esses dois fatores conflitam.
  ICM diz: seja tight na bolha.
  Bounty alto diz: chame para capturar equity.
  Resolução: use ferramenta como ICMIZER PKO mode. Regra prática: bounty > 15% do pot → chame mesmo na bolha.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SEÇÃO 7 — CONCEITOS AVANÇADOS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

COMMITMENT THRESHOLD:
Uma vez comprometido, fold é erro matemático. Critério prático:
Se você vai colocar >33% do stack efetivo no pot, jogue como se fosse all-in desde o início.
SPR ≤ 1: commit com top pair+. Fold é quase sempre erro.
SPR ≤ 2: commit com top pair bom kicker+. Gerencie pot no flop para manter opções.

RANGE ADVANTAGE vs NUT ADVANTAGE:
Range advantage = sua range tem mais equidade total no board (ex: board A-alto quando você abriu UTG)
Nut advantage = sua range tem mais mãos nutted (ex: board baixo quando você defendeu o BB)
Só range adv → bet pequeno e frequente (capture equity com toda range)
Só nut adv → bet grande e infrequente (polarizado: value enorme + bluffs, sem meio-termo)
Ambos → bet médio a grande, frequente (posição dominante no board)
Nenhum → check/range (você não tem vantagem para apostar com credibilidade)

EQUITY REALIZATION:
IP realiza ~105-115% da equity nominal (posição gera equity extra)
OOP realiza ~82-92% da equity nominal (desvantagem posicional custa equity)
Isso justifica ranges mais amplas IP e mais fechadas OOP. Mãos especulativas (87s, 65s)
realizem melhor equity IP — mão de muito cuidado OOP.

BLOCKER EFFECTS:
Blefos melhores = bloqueiam calls adversários E não bloqueiam folds.
Evite blefar com mãos que bloqueiam folds: ex: blefar board K-K-7 com Kx (elimina trips do adversário).
Bons blefos de river: mãos que bloqueiam valor adversário (AK em board A-alto bloqueia AQ, AT).

PROBE BETS:
PFR checa o flop → você checa atrás → turn você pode "probe" (apostar first).
Probe é eficaz quando: board connect com sua range de checker, turn piora a range adversária.
Sizing de probe: 40-60% pot com range semi-polarizada.

CHECK-RAISE (CR):
IP: CR com sets, draws fortes, alguns bluffs para balancear a check range.
OOP: CR é arma poderosa. CR com: sets, dois pares, draws nutted, bluffs selecionados.
Frequência OOP vs c-bet pequena: ~10-18% de todas as mãos checadas.
Frequência OOP vs c-bet grande: ~6-12% (menos bluffs — adversário está mais comprometido).
Sizing OOP check-raise: 2.5x-3.5x a bet adversária.

DONK BET:
Geralmente não-GTO em teoria pura, mas exploitável em micro stakes quando:
Board favorece muito sua range como defender (ex: BB defendeu 54s, 43s → board 5-4-2 → donk)
Adversário é fit-or-fold e não aposta quando você checa.
Sizing de donk: 30-50% pot, não grande o suficiente para comprometer.

MDA — MATCH DISTRIBUTION ANALYSIS:
Identifica onde a distribuição real das suas ações difere da distribuição GTO ótima.
Leaks mais comuns em micro stakes:
- Over-folding vs 3-bet OOP (>65% fold → range é exploitada com 3-bets frequentes)
- Under-defending BB vs steal (>55% fold → campo lucra com steal automático)
- Over-calling vs push com mãos dominated (A2o vs UTG push = call negativo)
- Under-bluffing river (pot odds da situação favorecem mais bluffs para balancear)
- Passividade OOP (checa demais sem check-raise, dando free cards)
- Shove tarde com short stack (espera até ≤5bb quando deveria ter shoved com 10-12bb)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SEÇÃO 8 — EXPLORAÇÃO EM MICRO STAKES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

TENDÊNCIAS COMUNS DO CAMPO ($1-$10 MTT):
1. Over-fold vs 3-bet: campo folda 70-80% vs 3-bet → 3-bet amplo com bluffs (~15% de range)
2. Call station pós-flop: elimine puro air bluff, value bet thin com segundo par, value 3 streets
3. Não defendem BB: field folda 60%+ do BB → steal BTN/SB com range ~50-60%
4. Fit-or-fold no flop: c-bet 80%+ em qualquer board seco, sizing 25-33% é suficiente
5. Não blefam rivers: quando micro stakes aposta river → credit quase sempre, fold bluffs
6. Esperam muito para shove: grande parte do campo não shova com 12-15bb → pressione com steal
7. Super tight na bolha com big stack → pressione com steal de 2-2.5x em 90%+ das mãos
8. Call muito amplo vs shove curto (<8bb) → shove apenas value quando curto contra esses perfis
9. Não ajustam vs ICM: jogam chip EV na bolha → exploite foldando menos e pressionando mais como big stack

AJUSTES EXPLOITATÓRIOS:
vs Fit-or-fold      : c-bet 80-100% em qualquer board, sizing pequeno (25-33%)
vs Calling station  : eliminar bluffs completamente, value bet 3 streets com top pair
vs Nitty tight-pass : 3-bet amplo 15%+, steal freq 70%+, fold equity muito alta
vs Maniac loose-agg : trap line com nutted hands, wider call range pré-flop, menos 4-bet bluff
vs Over-limper      : raise grande pré-flop (3-4x + 1bb por limper), c-bet forte no flop

SIZING EXPLOITATIVO EM MICROS:
Open sizing: 2.2x-2.5x deep, aumentar para 3x vs jogadores que defendem muito
C-bet sizing: 25-33% vs fit-or-fold, 50-67% vs calling stations (extrai mais valor)
3-bet sizing: 3x-3.5x in position, 4x out of position
`
