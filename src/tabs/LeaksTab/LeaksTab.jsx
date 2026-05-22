import { memo, useState, useRef, useCallback, useEffect } from 'react'
import JSZip from 'jszip'
import useGameStore from '../../store/gameStore'
import useCbetTrainerStore from '../../store/cbetTrainerStore'
import useLeaksStore from '../../store/leaksStore'
import { useAICoach, buildLeaksPrompt } from '../../hooks/useAICoach'
import { formatAnalysis } from '../../utils/formatAnalysis'
import { compactHandHistory, detectHeroName, dedupeHands, extractHandIds } from '../../utils/parseHandHistory'
import s from './LeaksTab.module.css'

// ── Helpers ─────────────────────────────────────────────────────

function parseAnalysisJSON(text) {
  try {
    // Match completo com fechamento
    const match = text.match(/```json\s*([\s\S]*?)\s*```/i)
    if (match) return JSON.parse(match[1])

    // Resposta truncada: tenta extrair do ``` até o fim do texto
    const open = text.match(/```json\s*([\s\S]*)/i)
    if (open) {
      const raw = open[1].trim()
      // Tenta fechar o JSON se estiver incompleto
      const closed = raw.endsWith('}') ? raw : raw + '\n}}'
      return JSON.parse(closed)
    }

    // IA retornou JSON puro sem code block
    const jsonStart = text.lastIndexOf('{')
    if (jsonStart !== -1) return JSON.parse(text.slice(jsonStart))

    return null
  } catch {
    return null
  }
}

function extractNarrative(text) {
  const jsonStart = text.indexOf('```json')
  return jsonStart > -1 ? text.slice(0, jsonStart).trim() : text.trim()
}

function AccuracyColor(pct) {
  if (pct >= 70) return 'green'
  if (pct < 50) return 'red'
  return 'yellow'
}

// Read a plain text file as string
function readTextFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.onerror = reject
    reader.readAsText(file, 'utf-8')
  })
}

// Extract all text files from a ZIP archive
async function extractZip(file) {
  const zip = await JSZip.loadAsync(file)
  const texts = []
  const entries = Object.values(zip.files).filter(
    (f) => !f.dir && /\.(txt|log|hh)$/i.test(f.name)
  )
  for (const entry of entries) {
    const text = await entry.async('string')
    texts.push(`\n--- ${entry.name} ---\n${text}`)
  }
  return texts.join('\n')
}

// ── Sub-components ───────────────────────────────────────────────

function SummaryCards({ summary }) {
  const orColor = AccuracyColor(summary.openRangeAccuracy)
  const cbColor = AccuracyColor(summary.cbetAccuracy)
  return (
    <div className={s.summaryGrid}>
      <div className={s.summaryCard}>
        <div className={s.summaryLabel}>Mãos analisadas</div>
        <div className={s.summaryValue}>{summary.handsAnalyzed}</div>
      </div>
      <div className={s.summaryCard}>
        <div className={s.summaryLabel}>Open Range</div>
        <div className={`${s.summaryValue} ${s[orColor]}`}>{summary.openRangeAccuracy}%</div>
        <div className={s.summaryBar}>
          <div className={s.summaryBarFill} style={{
            width: `${summary.openRangeAccuracy}%`,
            background: orColor === 'green' ? 'var(--green)' : orColor === 'red' ? 'var(--red)' : 'var(--yellow)',
          }} />
        </div>
      </div>
      <div className={s.summaryCard}>
        <div className={s.summaryLabel}>C-Bet</div>
        <div className={`${s.summaryValue} ${s[cbColor]}`}>{summary.cbetAccuracy}%</div>
        <div className={s.summaryBar}>
          <div className={s.summaryBarFill} style={{
            width: `${summary.cbetAccuracy}%`,
            background: cbColor === 'green' ? 'var(--green)' : cbColor === 'red' ? 'var(--red)' : 'var(--yellow)',
          }} />
        </div>
      </div>
      {summary.topLeak && (
        <div className={s.summaryCard} style={{ gridColumn: 'span 2' }}>
          <div className={s.summaryLabel}>Maior leak</div>
          <div className={s.topLeakText}>"{summary.topLeak}"</div>
        </div>
      )}
    </div>
  )
}

function GapBadge({ gap }) {
  if (gap === undefined || gap === null) return null
  const abs = Math.abs(gap)
  const sign = gap > 0 ? '+' : ''
  const cls = gap > 2 ? s.gapLoose : gap < -2 ? s.gapTight : s.gapOk
  return <span className={`${s.gapBadge} ${cls}`}>{sign}{gap}%</span>
}

function PositionBreakdown({ breakdown }) {
  if (!breakdown?.length) return null
  return (
    <div className={s.section}>
      <div className={s.sectionHeader}>
        <span className={s.sectionTitle}>Range Pré-flop por Posição</span>
        <span className={s.sectionCount}>{breakdown.length} posições</span>
      </div>
      <div className={s.posTable}>
        <div className={s.posTableHead}>
          <span>Pos</span>
          <span>Mãos</span>
          <span>Abriu</span>
          <span>Real%</span>
          <span>GTO%</span>
          <span>Gap</span>
        </div>
        {breakdown.map((row) => (
          <div key={row.position} className={s.posTableRow}>
            <span className={s.posTag}>{row.position}</span>
            <span>{row.handsTotal}</span>
            <span>{row.handsOpened}</span>
            <span className={s.posReal}>{row.pctActual}%</span>
            <span className={s.posGto}>{row.pctGTO}%</span>
            <GapBadge gap={row.gap} />
            {(row.missedOpenHands?.length > 0 || row.missed3BetHands?.length > 0 || row.missedCallHands?.length > 0 || row.missedHands?.length > 0 || row.looseHands?.length > 0) && (
              <div className={s.posMissed}>
                {(row.missedOpenHands ?? row.missedHands)?.length > 0 && (
                  <span className={s.missedLabel}>
                    Deixou de abrir: <strong>{(row.missedOpenHands ?? row.missedHands).join(', ')}</strong>
                  </span>
                )}
                {row.missed3BetHands?.length > 0 && (
                  <span className={s.missed3BetLabel}>
                    Deixou de 3-bet: <strong>{row.missed3BetHands.join(', ')}</strong>
                  </span>
                )}
                {row.missedCallHands?.length > 0 && (
                  <span className={s.missedCallLabel}>
                    Deixou de dar call: <strong>{row.missedCallHands.join(', ')}</strong>
                  </span>
                )}
                {row.looseHands?.length > 0 && (
                  <span className={s.looseLabel}>
                    Abriu loose: <strong>{row.looseHands.join(', ')}</strong>
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function DrillCard({ drill, onTrain }) {
  const hasFocus = drill.focusHands?.length > 0
  const done = drill.completed === true
  const score = drill.score

  return (
    <div className={`${s.drillCard} ${done ? s.drillDone : ''}`}>
      <div className={s.drillLeft}>
        <div className={s.drillTitleRow}>
          <span className={s.drillTitle}>{drill.title}</span>
          <span className={`${s.areaBadge} ${s[drill.area]}`}>
            {drill.area === 'open_range' ? 'Open Range' : 'C-Bet'}
          </span>
          <span className={`${s.priorityBadge} ${s[drill.priority]}`}>{drill.priority}</span>
          {done && score && (
            <span className={`${s.scoreBadge} ${score.correct >= 7 ? s.scoreGreen : score.correct >= 5 ? s.scoreYellow : s.scoreRed}`}>
              ✓ {score.correct}/{score.total}
            </span>
          )}
        </div>
        <div className={s.drillDesc}>{drill.description}</div>
        {hasFocus && (
          <div className={s.focusHandsRow}>
            <span className={s.focusLabel}>Foco exato:</span>
            {drill.focusHands.map((h) => (
              <span key={h} className={s.focusHand}>{h}</span>
            ))}
          </div>
        )}
      </div>
      <button className={`${s.trainBtn} ${done ? s.trainBtnRedo : ''}`} onClick={() => onTrain(drill)}>
        {done ? '↺ Refazer' : '▶ Treinar'}
      </button>
    </div>
  )
}

// ── Main component ───────────────────────────────────────────────

const LeaksTab = memo(function LeaksTab() {
  const textRef     = useRef(null)
  const fileRef     = useRef(null)
  const skipSaveRef = useRef(false) // prevents double-save when loading a saved session

  const [analysisText, setAnalysisText]       = useState('')
  const [parsedData,   setParsedData]         = useState(null)
  const [fileStatus,   setFileStatus]         = useState(null)
  const [loadingFile,  setLoadingFile]        = useState(false)
  const [activeSessionId, setActiveSessionId] = useState(null)

  const { setPosition, setStack, setScenario, setActiveTab, setFocusHands, startDrill, dealNewHand } = useGameStore()
  const { setHeroPos, setCallerPos, setTextureFilter }                                   = useCbetTrainerStore()
  const { sessions, saveSession, deleteSession, getKnownHandIds }                         = useLeaksStore()
  const lastAnalyzedIdsRef = useRef([])

  const coach = useAICoach({ endpoint: 'leaks', maxTokens: 4500, lightSystem: true })

  // Sync coach.result → local state
  useEffect(() => {
    if (!coach.result) return
    setAnalysisText(coach.result)
    setParsedData(parseAnalysisJSON(coach.result))
  }, [coach.result])

  // Auto-save new analysis to leaksStore (skip when loading a saved session)
  useEffect(() => {
    if (!parsedData?.summary) return
    if (skipSaveRef.current) { skipSaveRef.current = false; return }
    let cancel = false
    ;(async () => {
      const id = await saveSession({
        summary: parsedData.summary,
        positionBreakdown: parsedData.positionBreakdown || null,
        narrative: extractNarrative(analysisText),
        drills: parsedData.drills || [],
        handIds: lastAnalyzedIdsRef.current,
      })
      if (!cancel && id) setActiveSessionId(id)
    })()
    return () => { cancel = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsedData])

  const loadSession = useCallback((session) => {
    skipSaveRef.current = true
    setActiveSessionId(session.id)
    // Reconstruct view from persisted session data
    const restoredParsed = {
      summary: session.summary,
      positionBreakdown: session.positionBreakdown,
      drills: session.drills, // drills here carry completed/score from store
    }
    setParsedData(restoredParsed)
    setAnalysisText(session.narrative || ' ')
  }, [])

  // ── File upload ──────────────────────────────────────────────
  const handleFileChange = useCallback(async (e) => {
    const files = Array.from(e.target.files)
    if (!files.length) return

    setLoadingFile(true)
    setFileStatus(null)

    const parts = []
    const errors = []
    const loadedNames = []

    for (const file of files) {
      const ext = file.name.split('.').pop().toLowerCase()

      if (ext === 'rar') {
        errors.push(`"${file.name}" — arquivos .rar não podem ser abertos no navegador. Extraia com WinRAR ou 7-Zip.`)
        continue
      }

      try {
        if (ext === 'zip') {
          const content = await extractZip(file)
          if (!content.trim()) { errors.push(`"${file.name}" — nenhum .txt encontrado dentro do ZIP.`); continue }
          parts.push(content)
        } else {
          const content = await readTextFile(file)
          parts.push(content)
        }
        loadedNames.push(file.name)
      } catch (err) {
        errors.push(`"${file.name}" — ${err.message || 'erro ao ler'}`)
      }
    }

    if (parts.length > 0 && textRef.current) {
      const incoming = parts.join('\n\n')
      const existingText = textRef.current.value || ''
      const existingIds = extractHandIds(existingText)
      const knownIds = getKnownHandIds()
      const excludeIds = new Set([...existingIds, ...knownIds])

      const { text: dedupedIncoming, addedCount, duplicateCount } = dedupeHands(incoming, excludeIds)

      const merged = existingText && dedupedIncoming
        ? `${existingText.trimEnd()}\n\n${dedupedIncoming}`
        : (existingText || dedupedIncoming)
      textRef.current.value = merged

      const label = loadedNames.length === 1
        ? loadedNames[0]
        : `${loadedNames.length} arquivos carregados`

      setFileStatus({
        name: label,
        chars: merged.length,
        addedCount,
        duplicateCount,
        warnings: errors.length > 0 ? errors : null,
      })
    } else if (errors.length > 0) {
      setFileStatus({ error: errors.join('\n') })
    }

    setLoadingFile(false)
    if (fileRef.current) fileRef.current.value = ''
  }, [getKnownHandIds])

  // ── Analysis ─────────────────────────────────────────────────
  const handleAnalyze = useCallback(() => {
    const text = textRef.current?.value?.trim()
    if (!text) { alert('Cole ou carregue um histórico de mãos antes de analisar.'); return }

    const knownIds = getKnownHandIds()
    const { text: dedupedText, addedCount, duplicateCount, addedIds } = dedupeHands(text, knownIds)

    if (!dedupedText) {
      alert(
        duplicateCount > 0
          ? `Todas as ${duplicateCount} mãos já foram analisadas em sessões anteriores. Apague uma sessão salva se quiser re-analisar.`
          : 'Cole ou carregue um histórico de mãos antes de analisar.'
      )
      return
    }

    // Reflect dedup back into textarea + status so user sees what will actually be analyzed
    if (dedupedText !== text && textRef.current) {
      textRef.current.value = dedupedText
    }
    if (duplicateCount > 0) {
      setFileStatus((prev) => ({
        ...(prev || {}),
        name: prev?.name || 'histórico colado',
        chars: dedupedText.length,
        addedCount,
        duplicateCount,
      }))
    }

    const hero = detectHeroName(dedupedText)
    if (!hero) { alert('Não foi possível identificar o herói no histórico. Verifique o formato PokerStars.'); return }

    const compact = compactHandHistory(dedupedText, hero)
    lastAnalyzedIdsRef.current = addedIds
    setAnalysisText('')
    setParsedData(null)
    setActiveSessionId(null)
    coach.run(buildLeaksPrompt(compact))
  }, [coach, getKnownHandIds])

  const handleClear = useCallback(() => {
    if (textRef.current) textRef.current.value = ''
    setAnalysisText('')
    setParsedData(null)
    setFileStatus(null)
    setActiveSessionId(null)
  }, [])

  const handleTrain = useCallback((drill, sessionId) => {
    if (drill.trainer === 'openRange') {
      const { position, stack, scenario } = drill.settings
      if (position) setPosition(position)
      if (stack)    setStack(stack)
      if (scenario) setScenario(scenario)
      setFocusHands(drill.focusHands?.length ? drill.focusHands : [])
      startDrill(sessionId || activeSessionId, drill.id, drill.title)
      dealNewHand()
      setActiveTab('trainer')
    } else if (drill.trainer === 'cbetTrainer') {
      const { heroPos, callerPos, textureFilter } = drill.settings
      if (heroPos)       setHeroPos(heroPos)
      if (callerPos)     setCallerPos(callerPos)
      if (textureFilter) setTextureFilter(textureFilter)
      setActiveTab('cbetTrainer')
    }
  }, [setPosition, setStack, setScenario, setActiveTab, setFocusHands, startDrill, dealNewHand, activeSessionId, setHeroPos, setCallerPos, setTextureFilter])

  const narrative           = analysisText ? extractNarrative(analysisText) : ''
  const summary             = parsedData?.summary           || null
  const positionBreakdown   = parsedData?.positionBreakdown || null
  // When viewing a saved session, always use live drill data (reflects completion updates)
  const liveDrills = activeSessionId
    ? (sessions.find((s) => s.id === activeSessionId)?.drills || parsedData?.drills || [])
    : (parsedData?.drills || [])
  const drills = liveDrills

  // ── Render ───────────────────────────────────────────────────
  return (
    <div className={s.root}>
      <div className={s.split}>

        {/* ── INPUT PANEL ── */}
        <div className={s.inputPanel}>
          <div className={s.panelTitle}>Analisador de Leaks</div>
          <div className={s.panelHint}>
            Carregue um arquivo ou cole seu histórico de mãos. A IA analisa seus erros em Open Range e C-Bet e gera um plano de treino personalizado.
          </div>

          {/* File upload button */}
          <div className={s.uploadRow}>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.log,.hh,.zip,.rar"
              multiple
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
            <button
              className={s.uploadBtn}
              onClick={() => fileRef.current?.click()}
              disabled={loadingFile}
            >
              {loadingFile ? '⏳ Lendo arquivo...' : '📁 Carregar arquivo'}
            </button>
            <div className={s.formatsRow}>
              {['.txt', '.zip', '.log'].map((f) => (
                <span key={f} className={s.formatBadge}>{f}</span>
              ))}
              <span className={`${s.formatBadge} ${s.formatWarn}`}>.rar*</span>
            </div>
          </div>

          {/* File status feedback */}
          {fileStatus && (
            fileStatus.error
              ? <div className={s.fileError}>{fileStatus.error}</div>
              : <>
                  <div className={s.fileOk}>
                    ✓ {fileStatus.name}
                    {fileStatus.chars ? ` · ${(fileStatus.chars / 1000).toFixed(1)}k caracteres` : ''}
                  </div>
                  {(fileStatus.addedCount != null || fileStatus.duplicateCount != null) && (
                    <div className={s.fileOk}>
                      {fileStatus.addedCount > 0
                        ? `+${fileStatus.addedCount} mão${fileStatus.addedCount === 1 ? '' : 's'} adicionada${fileStatus.addedCount === 1 ? '' : 's'}`
                        : 'Nenhuma mão nova'}
                      {fileStatus.duplicateCount > 0
                        ? ` · ${fileStatus.duplicateCount} duplicada${fileStatus.duplicateCount === 1 ? '' : 's'} ignorada${fileStatus.duplicateCount === 1 ? '' : 's'}`
                        : ''}
                    </div>
                  )}
                  {fileStatus.warnings?.map((w, i) => (
                    <div key={i} className={s.fileWarn}>⚠ {w}</div>
                  ))}
                </>
          )}

          <div className={s.dividerText}>ou cole aqui</div>

          <textarea
            ref={textRef}
            className={s.textarea}
            placeholder={`Cole suas mãos aqui...\n\nExemplo (PokerStars):\nPokerStars Hand #123456789: Tournament ...\nTable '12345 1' 9-max Seat #5 is the button\nSeat 1: Hero (3000 in chips)\n...\n\nOu formato livre:\n"Abri KTo no UTG com 25bb na bolha..."`}
          />

          <div className={s.inputActions}>
            <button className={s.analyzeBtn} onClick={handleAnalyze} disabled={coach.loading}>
              {coach.loading ? '⏳ Analisando...' : '✦ Analisar mãos'}
            </button>
            <button className={s.clearBtn} onClick={handleClear}>Limpar</button>
          </div>

          {coach.loading && (
            <div className={s.loadingText}>
              <div className={s.spinner} />
              A IA está analisando seus padrões de erro...
            </div>
          )}

          <div className={s.tipsBox}>
            <div className={s.tipsTitle}>Dicas</div>
            <ul className={s.tipsList}>
              <li>Cole 5+ mãos para análise significativa</li>
              <li>Arquivos .zip são extraídos automaticamente</li>
              <li>Arquivos .rar: extraia com WinRAR/7-Zip primeiro</li>
              <li>Clique "▶ Treinar" para praticar o leak identificado</li>
            </ul>
          </div>
        </div>

        {/* ── RESULTS PANEL ── */}
        <div className={s.resultsPanel}>

          {/* ── Sessions history ── */}
          {sessions.length > 0 && (
            <div className={s.sessionsPanel}>
              <div className={s.sessionsPanelHeader}>
                <span className={s.sessionsPanelTitle}>Sessões salvas</span>
                <span className={s.sessionsPanelCount}>{sessions.length}/5</span>
              </div>
              <div className={s.sessionsList}>
                {sessions.map((sess) => {
                  const doneCount = sess.drills.filter((d) => d.completed).length
                  const totalDrills = sess.drills.length
                  const date = new Date(sess.savedAt)
                  const label = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
                    + ' ' + date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                  return (
                    <div
                      key={sess.id}
                      className={`${s.sessionCard} ${activeSessionId === sess.id ? s.sessionActive : ''}`}
                      onClick={() => loadSession(sess)}
                    >
                      <div className={s.sessionCardTop}>
                        <span className={s.sessionDate}>{label}</span>
                        <span className={`${s.sessionDrillsChip} ${doneCount === totalDrills && totalDrills > 0 ? s.chipDone : ''}`}>
                          {doneCount}/{totalDrills} drills
                        </span>
                        <button
                          className={s.sessionDeleteBtn}
                          onClick={(e) => { e.stopPropagation(); deleteSession(sess.id); if (activeSessionId === sess.id) { setActiveSessionId(null); setAnalysisText(''); setParsedData(null) } }}
                          title="Remover"
                        >×</button>
                      </div>
                      <div className={s.sessionLeak}>{sess.summary?.topLeak || '—'}</div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {coach.error && (
            <div className={s.errorBox}>Erro na análise: {coach.error}</div>
          )}

          {!analysisText && !coach.loading && !coach.error && sessions.length === 0 && (
            <div className={s.emptyResults}>
              <div className={s.emptyIcon}>🔍</div>
              <div className={s.emptyTitle}>Nenhuma análise ainda</div>
              <div className={s.emptyHint}>
                Carregue um arquivo (.txt ou .zip) ou cole suas mãos e clique "Analisar mãos" para receber um relatório de leaks e um plano de treino personalizado.
              </div>
            </div>
          )}


          {analysisText && (
            <div className={s.fadeIn}>
              {summary && <SummaryCards summary={summary} />}

              {positionBreakdown && (
                <PositionBreakdown breakdown={positionBreakdown} />
              )}

              {narrative && (
                <div className={s.section}>
                  <div className={s.sectionHeader}>
                    <span className={s.sectionTitle}>Análise detalhada</span>
                  </div>
                  <div
                    className={s.narrative}
                    dangerouslySetInnerHTML={{ __html: formatAnalysis(narrative) }}
                  />
                </div>
              )}

              {drills.length > 0 && (
                <div className={s.section}>
                  <div className={s.sectionHeader}>
                    <span className={s.sectionTitle}>Plano de treino personalizado</span>
                    <span className={s.sectionCount}>{drills.length} drill{drills.length !== 1 ? 's' : ''}</span>
                  </div>
                  <div className={s.drillList}>
                    {drills.map((drill) => (
                      <DrillCard key={drill.id} drill={drill} onTrain={handleTrain} />
                    ))}
                  </div>
                </div>
              )}

              {!parsedData && narrative && (
                <div className={s.section}>
                  <div className={s.sectionHeader}>
                    <span className={s.sectionTitle}>Resultado da análise</span>
                  </div>
                  <div
                    className={s.narrative}
                    dangerouslySetInnerHTML={{ __html: formatAnalysis(narrative) }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
})

export default LeaksTab
