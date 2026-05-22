import { memo, useState, useRef, useCallback, useEffect } from 'react'
import { useAIAgent } from '../../hooks/useAICoach'
import useGameStore from '../../store/gameStore'
import s from './AITab.module.css'

function DotPulse() {
  return (
    <div className={s.dotPulse}>
      <span /><span /><span />
    </div>
  )
}

function MessageBubble({ msg }) {
  if (msg.type === 'question') {
    return <div className={s.question}>{msg.text}</div>
  }
  if (msg.type === 'error') {
    return (
      <div className={s.error}>
        <span className={s.errorText}>{msg.text}</span>
      </div>
    )
  }
  return (
    <div className={s.answer}>
      <div className={s.answerHeader}>✦ Agente Poker</div>
      <div
        dangerouslySetInnerHTML={{
          __html: msg.text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n\n/g, '<br><br>')
            .replace(/\n/g, '<br>'),
        }}
      />
    </div>
  )
}

const AITab = memo(function AITab() {
  const history = useGameStore((s) => s.history)
  const { loading, error, sendMessage, clearConversation, turnCount } = useAIAgent(history, { endpoint: 'free_chat' })

  const [messages, setMessages] = useState([])
  const inputRef = useRef(null)
  const convRef = useRef(null)

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      convRef.current?.scrollTo({ top: convRef.current.scrollHeight, behavior: 'smooth' })
    }, 50)
  }, [])

  useEffect(() => {
    if (messages.length > 0) scrollToBottom()
  }, [messages, scrollToBottom])

  const handleSend = useCallback(async () => {
    const query = inputRef.current?.value.trim()
    if (!query || loading) return

    inputRef.current.value = ''
    const id = Date.now()
    setMessages((prev) => [...prev, { id, type: 'question', text: query }])

    try {
      const answer = await sendMessage(query)
      setMessages((prev) => [...prev, { id: id + 1, type: 'answer', text: answer }])
    } catch (e) {
      setMessages((prev) => [...prev, { id: id + 1, type: 'error', text: e.message }])
    }
  }, [loading, sendMessage])

  const handleKeyDown = useCallback(
    (e) => { if (e.key === 'Enter' && e.ctrlKey) handleSend() },
    [handleSend]
  )

  const handleClear = useCallback(() => {
    clearConversation()
    setMessages([])
  }, [clearConversation])

  const contextLabel = history.length > 0
    ? `${history.length} mãos da sessão ativas como contexto`
    : 'Jogue algumas mãos para enriquecer o contexto do agente'

  return (
    <div>
      <div className={s.sectionHeader}>Agente Especialista — Consulta Livre</div>

      <div className={s.contextBadge}>
        <span className={s.contextDot} style={{ background: history.length > 0 ? '#22c55e' : '#6b7280' }} />
        {contextLabel}
        {turnCount > 0 && (
          <span className={s.turnCount}>{turnCount} {turnCount === 1 ? 'turno' : 'turnos'} nesta conversa</span>
        )}
      </div>

      <p className={s.desc}>
        Pergunte qualquer coisa sobre estratégia, ranges, ICM, bounty, C-bet, push/fold, MDA ou analise spots específicos.
        O agente lembra do contexto da conversa e do seu histórico de jogo.
      </p>

      <textarea
        ref={inputRef}
        className={s.textarea}
        placeholder="Ex: No BTN com ATo, 18bb, bolha com 3 jogadores para a caixa. Devo push ou fold? Qual seria diferente em PKO?"
        onKeyDown={handleKeyDown}
        rows={3}
      />

      <div className={s.sendRow}>
        <button className={s.sendBtn} onClick={handleSend} disabled={loading}>
          ✦ Perguntar ao Agente
        </button>
        {messages.length > 0 && (
          <button className={s.clearBtn} onClick={handleClear} disabled={loading}>
            Limpar conversa
          </button>
        )}
        <span className={s.hint}>Ctrl+Enter para enviar</span>
      </div>

      {error && messages.length === 0 && (
        <div className={s.error} style={{ marginBottom: 12 }}>
          <span className={s.errorText}>{error}</span>
        </div>
      )}

      <div className={s.conversation} ref={convRef}>
        {messages.map((msg) => (
          <MessageBubble key={msg.id} msg={msg} />
        ))}

        {loading && (
          <div className={s.answer}>
            <div className={s.answerHeader}>✦ Agente Poker</div>
            <div className={s.loading}>
              <DotPulse />
              <span style={{ marginLeft: 8 }}>Analisando...</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
})

export default AITab
