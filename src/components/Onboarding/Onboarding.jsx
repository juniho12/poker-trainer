import { memo, useState, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import s from './Onboarding.module.css'

// ── Definição das perguntas ──────────────────────────────────────────────
const STEPS = [
  {
    field: 'avg_buyin',
    type: 'single',
    title: 'Qual seu buy-in médio?',
    subtitle: 'Em USD — o trainer ajusta exploits e ranges pra esse range.',
    options: [
      { value: '<1',     label: 'Freeroll / < $1',  desc: 'Comecei agora ou só freerolls' },
      { value: '1-5',    label: '$1 – $5',           desc: 'Micro stakes' },
      { value: '5-10',   label: '$5 – $10',          desc: 'Sweet spot pra grinder casual (Recommended)' },
      { value: '10-30',  label: '$10 – $30',         desc: 'Low-mid stakes' },
      { value: '30+',    label: '$30+',              desc: 'Mid stakes e acima' },
    ],
  },
  {
    field: 'formats',
    type: 'multi',
    title: 'Quais formatos você joga?',
    subtitle: 'Pode marcar mais de um — recomendo o foco principal.',
    options: [
      { value: 'mtt_regular', label: 'MTT Regular',       desc: 'Speed normal, 1h+ por torneio' },
      { value: 'turbo',       label: 'Turbo / Hyper',     desc: 'Blinds rápidos, decisões agressivas' },
      { value: 'pko',         label: 'PKO / Bounty',      desc: 'Bounty progressivo, ajuste de equity' },
      { value: 'spin',        label: 'Spin & Go',         desc: 'HU/3-max, alta variância' },
      { value: 'cash',        label: 'Cash Game',         desc: 'Mesa de cash sem blind escalation' },
    ],
  },
  {
    field: 'skill_level',
    type: 'single',
    title: 'Como você descreveria seu nível?',
    subtitle: 'Sem julgamento — só pra calibrar profundidade das dicas.',
    options: [
      { value: 'beginner',     label: 'Iniciante',     desc: 'Aprendendo ranges e termos básicos' },
      { value: 'intermediate', label: 'Intermediário', desc: 'Conheço GTO, ICM, c-bet sizing' },
      { value: 'advanced',     label: 'Avançado',      desc: 'Uso solvers, estudo regularmente' },
    ],
  },
  {
    field: 'weekly_volume',
    type: 'single',
    title: 'Quanto você joga por semana?',
    subtitle: 'Define o plano de treino diário sugerido.',
    options: [
      { value: 'casual',  label: 'Casual',        desc: '1-3 sessões/semana, hobby' },
      { value: 'serious', label: 'Sério',         desc: '4-10 sessões/semana, foco em evolução' },
      { value: 'pro',     label: 'Profissional',  desc: '10+ sessões/semana, vive disso' },
    ],
  },
  {
    field: 'primary_goals',
    type: 'multi',
    title: 'O que você mais quer melhorar?',
    subtitle: 'Marca 2-3. Vou priorizar esses módulos no Guia de Estudos.',
    options: [
      { value: 'open_range', label: 'Open ranges por posição', desc: 'UTG ~13% → BTN ~50%' },
      { value: 'bb_defense', label: 'Defender BB',             desc: 'MDF 76% vs steal, squeeze' },
      { value: 'threebet',   label: '3-bet / 4-bet',           desc: 'Polarized vs linear' },
      { value: 'cbet',       label: 'C-bet pós-flop',          desc: 'Texturas, sizing, range advantage' },
      { value: 'icm',        label: 'ICM / Bubble / FT',       desc: 'Pressão, payjumps' },
      { value: 'shortstack', label: 'Push/Fold short stack',   desc: 'Nash equilibrium 1-15bb' },
      { value: 'leaks',      label: 'Analisar meus leaks',     desc: 'Upload histórico → relatório' },
    ],
  },
]

// ── Componente ───────────────────────────────────────────────────────────
const Onboarding = memo(function Onboarding() {
  const { updateProfile, signOut } = useAuth()
  const [stepIdx, setStepIdx] = useState(0)
  const [answers, setAnswers] = useState({
    avg_buyin: null,
    formats: [],
    skill_level: null,
    weekly_volume: null,
    primary_goals: [],
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const step = STEPS[stepIdx]
  const currentValue = answers[step.field]
  const isValid = step.type === 'single'
    ? Boolean(currentValue)
    : Array.isArray(currentValue) && currentValue.length > 0
  const isLast = stepIdx === STEPS.length - 1

  const handleSelect = useCallback((value) => {
    setAnswers((prev) => {
      if (step.type === 'single') {
        return { ...prev, [step.field]: value }
      }
      const list = prev[step.field] || []
      const next = list.includes(value)
        ? list.filter((v) => v !== value)
        : [...list, value]
      return { ...prev, [step.field]: next }
    })
  }, [step])

  const handleNext = useCallback(async () => {
    setError(null)
    if (!isLast) {
      setStepIdx((i) => i + 1)
      return
    }
    // Última pergunta → salva tudo
    setSubmitting(true)
    try {
      await updateProfile({
        ...answers,
        onboarded_at: new Date().toISOString(),
      })
      // O AppShell vai aparecer automaticamente porque profile.onboarded_at agora existe
    } catch (err) {
      setError(err?.message || 'Erro ao salvar.')
      setSubmitting(false)
    }
  }, [isLast, answers, updateProfile])

  const handleBack = useCallback(() => {
    setError(null)
    setStepIdx((i) => Math.max(0, i - 1))
  }, [])

  return (
    <div className={s.root}>
      <div className={s.card}>

        {/* Header */}
        <div className={s.head}>
          <div className={s.brand}>POKER<span>_</span>TRAINER</div>
          <button className={s.escapeBtn} onClick={signOut} title="Sair">
            ↪ sair
          </button>
        </div>

        {/* Progress */}
        <div className={s.progress}>
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={`${s.progressDot} ${i <= stepIdx ? s.progressActive : ''} ${i === stepIdx ? s.progressCurrent : ''}`}
            />
          ))}
          <span className={s.progressText}>{stepIdx + 1} / {STEPS.length}</span>
        </div>

        {/* Pergunta */}
        <div className={s.question}>
          <h1 className={s.title}>{step.title}</h1>
          <p className={s.subtitle}>{step.subtitle}</p>
        </div>

        {/* Opções */}
        <div className={s.options}>
          {step.options.map((opt) => {
            const selected = step.type === 'single'
              ? currentValue === opt.value
              : Array.isArray(currentValue) && currentValue.includes(opt.value)
            return (
              <button
                key={opt.value}
                className={`${s.option} ${selected ? s.optionSelected : ''}`}
                onClick={() => handleSelect(opt.value)}
              >
                <div className={s.optionMark}>
                  {selected
                    ? (step.type === 'single' ? '●' : '✓')
                    : (step.type === 'single' ? '○' : '□')}
                </div>
                <div className={s.optionBody}>
                  <div className={s.optionLabel}>{opt.label}</div>
                  <div className={s.optionDesc}>{opt.desc}</div>
                </div>
              </button>
            )
          })}
        </div>

        {error && <div className={s.error}>{error}</div>}

        {/* Footer */}
        <div className={s.footer}>
          <button
            className={s.backBtn}
            onClick={handleBack}
            disabled={stepIdx === 0 || submitting}
          >
            ← Voltar
          </button>
          <button
            className={s.nextBtn}
            onClick={handleNext}
            disabled={!isValid || submitting}
          >
            {submitting ? 'Salvando...' : isLast ? 'Concluir →' : 'Próximo →'}
          </button>
        </div>

      </div>
    </div>
  )
})

export default Onboarding
