import { memo } from 'react'
import { formatAnalysis } from '../../utils/formatAnalysis'
import s from './AIPanel.module.css'

function DotPulse() {
  return (
    <div className={s.dotPulse}>
      <span /><span /><span />
    </div>
  )
}

const AIPanel = memo(function AIPanel({ title = '✦ IA Coach', loading, result, error }) {
  if (!loading && !result && !error) return null

  return (
    <div className={s.panel}>
      <div className={s.header}>{title}</div>
      <div className={s.text}>
        {loading && (
          <div className={s.loading}>
            <DotPulse />
            <span style={{ marginLeft: 6 }}>Analisando...</span>
          </div>
        )}
        {error && <div className={s.error}>{error}</div>}
        {result && (
          <div dangerouslySetInnerHTML={{ __html: formatAnalysis(result) }} />
        )}
      </div>
    </div>
  )
})

export default AIPanel
