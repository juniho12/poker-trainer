import { memo, useMemo, useState, useRef } from 'react'
import { computeMDAStats } from '../../utils/stats'
import { PHASE_LABELS } from '../../utils/poker'
import AIPanel from '../../components/AIPanel/AIPanel'
import s from './MDATab.module.css'

function StatBar({ label, pct, total }) {
  const color = pct >= 70 ? 'green' : pct < 50 ? 'red' : ''
  return (
    <div>
      <div className={s.mdaStat}>
        <span>{label}</span>
        <span className={`${s.pct} ${s[color]}`}>{pct}% ({total})</span>
      </div>
      <div className={s.barWrap}>
        <div className={`${s.bar} ${s[color]}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

const HistoryTab = memo(function HistoryTab({ history }) {
  if (history.length === 0) {
    return <div className={s.empty}>Nenhuma mão registrada. Comece a treinar!</div>
  }
  return (
    <table className={s.table}>
      <thead>
        <tr>
          <th>#</th><th>Mão</th><th>Posição</th><th>Fase</th>
          <th>Stack</th><th>Sua ação</th><th>Correta</th><th>EV</th>
        </tr>
      </thead>
      <tbody>
        {[...history].reverse().map((h, i) => (
          <tr key={history.length - i}>
            <td className={s.num}>{history.length - i}</td>
            <td className={s.hand}>{h.hand}</td>
            <td>{h.position}</td>
            <td>{PHASE_LABELS[h.phase] || h.phase}</td>
            <td>{h.stack}bb</td>
            <td>{h.played}</td>
            <td>
              <span className={`${s.badge} ${h.isCorrect ? s.correct : s.wrong}`}>
                {h.isCorrect ? '✓ SIM' : `✗ NÃO (${h.correct})`}
              </span>
            </td>
            <td className={s.ev}>{h.isCorrect ? '+EV' : '-EV'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
})

const StatsTab = memo(function StatsTab({ history, onAIAnalyze, aiLoading, aiResult, aiError }) {
  const stats = useMemo(() => computeMDAStats(history), [history])

  return (
    <div>
      <div className={s.mdaGrid}>
        <div className={s.mdaCard}>
          <div className={s.cardTitle}>Acerto por posição</div>
          {stats.posStats.length === 0
            ? <div className={s.empty}>Sem dados</div>
            : stats.posStats.map((p) => (
                <StatBar key={p.position} label={p.position} pct={p.pct} total={p.total} />
              ))}
        </div>

        <div className={s.mdaCard}>
          <div className={s.cardTitle}>Acerto por fase</div>
          {stats.phaseStats.length === 0
            ? <div className={s.empty}>Sem dados</div>
            : stats.phaseStats.map((p) => (
                <StatBar key={p.phase} label={PHASE_LABELS[p.phase] || p.phase} pct={p.pct} total={p.total} />
              ))}
        </div>

        <div className={s.mdaCard}>
          <div className={s.cardTitle}>Erros mais frequentes</div>
          {stats.topErrors.length === 0
            ? <div className={s.empty}>Sem erros registrados</div>
            : stats.topErrors.map((e, i) => (
                <div key={i} className={s.errorItem}>
                  • Jogou <strong>{e.played}</strong> deveria: <strong>{e.correct}</strong> — {e.count}x
                </div>
              ))}
        </div>

        <div className={s.mdaCard}>
          <div className={s.cardTitle}>Tendências detectadas</div>
          {stats.trends.totalHands === 0
            ? <div className={s.empty}>Sem dados suficientes</div>
            : (
              <div className={s.trends}>
                <div>Fold rate: <strong>{stats.trends.foldRate}%</strong> {stats.trends.foldRate > 60 ? '⚠️ Muito tight' : stats.trends.foldRate < 30 ? '⚠️ Muito loose' : '✓'}</div>
                <div>Push rate: <strong>{stats.trends.pushRate}%</strong></div>
                <div>Precisão geral: <strong>{stats.trends.accuracy}%</strong></div>
                <div>Total mãos: <strong>{stats.trends.totalHands}</strong></div>
              </div>
            )}
        </div>
      </div>

      <button className={s.aiBtn} onClick={onAIAnalyze}>
        ✦ IA: Análise profunda de padrões (MDA)
      </button>

      <AIPanel
        title="✦ IA Coach — Análise de Padrões (MDA)"
        loading={aiLoading}
        result={aiResult}
        error={aiError}
      />
    </div>
  )
})

const ImportTab = memo(function ImportTab({ onImport, aiLoading, aiResult, aiError }) {
  const textRef = useRef(null)

  return (
    <div>
      <div className={s.sectionHeader}>Importar histórico de mãos</div>
      <p className={s.importDesc}>
        Cole mãos no formato de texto (PokerStars, 888, ou formato livre). A IA irá extrair as
        informações e analisar seus padrões de jogo.
      </p>
      <textarea
        ref={textRef}
        className={s.textarea}
        placeholder={`Cole suas mãos aqui...\nExemplo:\nPokerStars Hand #123456: Tournament #99, $10+$1 USD Hold'em No Limit\nSeat 1: Hero (1500 in chips)\n...`}
      />
      <div className={s.importActions}>
        <button className={s.primaryBtn} onClick={() => onImport(textRef.current?.value || '')}>
          Importar e analisar
        </button>
        <button className={s.defaultBtn} onClick={() => { if (textRef.current) textRef.current.value = '' }}>
          Limpar
        </button>
      </div>

      <AIPanel
        title="✦ IA — Análise das mãos importadas"
        loading={aiLoading}
        result={aiResult}
        error={aiError}
      />
    </div>
  )
})

const INNER_TABS = [
  { id: 'history', label: 'Histórico de mãos' },
  { id: 'mda-stats', label: 'MDA — Análise de padrões' },
  { id: 'import', label: 'Importar mãos' },
]

const MDATab = memo(function MDATab({
  history, activeInnerTab, onSetInnerTab,
  onMDAAnalyze, mdaLoading, mdaResult, mdaError,
  onImport, importLoading, importResult, importError,
}) {
  return (
    <div>
      <div className={s.innerTabs}>
        {INNER_TABS.map((t) => (
          <button
            key={t.id}
            className={`${s.innerTab} ${activeInnerTab === t.id ? s.activeInner : ''}`}
            onClick={() => onSetInnerTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeInnerTab === 'history' && <HistoryTab history={history} />}
      {activeInnerTab === 'mda-stats' && (
        <StatsTab
          history={history}
          onAIAnalyze={onMDAAnalyze}
          aiLoading={mdaLoading}
          aiResult={mdaResult}
          aiError={mdaError}
        />
      )}
      {activeInnerTab === 'import' && (
        <ImportTab
          onImport={onImport}
          aiLoading={importLoading}
          aiResult={importResult}
          aiError={importError}
        />
      )}
    </div>
  )
})

export default MDATab
