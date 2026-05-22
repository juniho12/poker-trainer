import { memo, useMemo } from 'react'
import { CBET_RECS, SPR_NOTES, BOARD_LABELS, SPR_LABELS } from '../../data/cbet'
import AIPanel from '../../components/AIPanel/AIPanel'
import s from './CBetTab.module.css'

const CBetTab = memo(function CBetTab({
  cbetPos, cbetBoard, cbetSPR,
  onSetPos, onSetBoard, onSetSPR,
  onAIAnalyze, aiLoading, aiResult, aiError,
}) {
  const rec = useMemo(
    () => CBET_RECS[cbetBoard]?.[cbetPos] || { freq: '—', size: '—', note: '—' },
    [cbetBoard, cbetPos]
  )
  const sprNote = SPR_NOTES[cbetSPR] || ''

  return (
    <div>
      <div className={s.sectionHeader}>Módulo C-Bet — Continuation Bet Flop</div>
      <div className={s.grid}>
        <div className={s.card}>
          <div className={s.cardTitle}>Configurar spot</div>
          <div className={s.controls}>
            <div>
              <div className={s.label}>Posição flop</div>
              <div className={s.pills}>
                {['IP', 'OOP'].map((p) => (
                  <button
                    key={p}
                    className={`${s.pill} ${cbetPos === p ? s.active : ''}`}
                    onClick={() => onSetPos(p)}
                  >
                    {p === 'IP' ? 'IP (In Position)' : 'OOP'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className={s.label}>Textura do board</div>
              <select className={s.select} value={cbetBoard} onChange={(e) => onSetBoard(e.target.value)}>
                <option value="dry">Seco (A-7-2 rainbow)</option>
                <option value="wet">Molhado (J-T-9 two-tone)</option>
                <option value="paired">Pareado (K-K-5)</option>
                <option value="monotone">Monotone (Q-8-3 flush)</option>
                <option value="connected">Conectado (8-7-6)</option>
              </select>
            </div>

            <div>
              <div className={s.label}>SPR (Stack-to-Pot)</div>
              <select className={s.select} value={cbetSPR} onChange={(e) => onSetSPR(e.target.value)}>
                <option value="low">Baixo (&lt;3)</option>
                <option value="mid">Médio (3-6)</option>
                <option value="high">Alto (&gt;6)</option>
              </select>
            </div>
          </div>
        </div>

        <div className={s.card}>
          <div className={s.cardTitle}>Recomendação GTO</div>
          <div className={s.freq}>{rec.freq}</div>
          <div className={s.freqLabel}>Frequência de C-Bet</div>
          <div className={s.size}>{rec.size}</div>
          <div className={s.sizeLabel}>Tamanho da bet</div>
          <div
            className={s.note}
            dangerouslySetInnerHTML={{ __html: rec.note + sprNote }}
          />
        </div>
      </div>

      <AIPanel
        title="✦ IA Coach — C-Bet Analysis"
        loading={aiLoading}
        result={aiResult}
        error={aiError}
      />

      <button className={s.aiBtn} onClick={onAIAnalyze}>
        ✦ Analisar spot com IA
      </button>
    </div>
  )
})

export default CBetTab
