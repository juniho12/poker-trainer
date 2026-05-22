import { memo, useState, useEffect } from 'react'
import s from './Landing.module.css'

// ── Dados estáticos ─────────────────────────────────────────────────────────
const FEATURES = [
  {
    icon: '🎯',
    title: 'Open Range + 3-Bet + C-Bet',
    desc: 'Trainers separados pra cada decisão. Posições configuráveis, stack ajustável, fase do torneio. GTO calibrado pra MTT low buy-in.',
  },
  {
    icon: '🔍',
    title: 'Análise de Leaks com IA',
    desc: 'Sobe seu histórico do PokerStars (.txt ou .zip). Recebe relatório por posição mostrando ranges desviados, c-bet vazando, sugestões concretas de drills.',
  },
  {
    icon: '📚',
    title: 'Guia de Estudos personalizado',
    desc: '5 módulos sequenciais (Fundamentos → ICM). Acurácia ao vivo, módulo mais fraco em destaque, plano diário de 45min.',
  },
  {
    icon: '🤖',
    title: 'IA Coach 24/7',
    desc: 'Chat com Claude treinado em fundamentos de poker. Tire dúvida de qualquer mão, peça revisão de spot, entenda por que GTO recomenda X.',
  },
  {
    icon: '⚡',
    title: 'Treino Completo',
    desc: 'Mão completa pré→flop→turn→river num cenário só. Integra tudo que você aprendeu nos trainers separados.',
  },
  {
    icon: '🎮',
    title: 'Blind War (SB vs BB)',
    desc: 'Cenário dedicado pro spot mais frequente em MTT short-stack: limp/raise/push da SB, fold/call/3bet da BB.',
  },
]

const PERSONAS = [
  {
    icon: '🌱',
    title: 'Casual',
    sessions: '1-3 sessões/semana',
    fit: 'Quer subir de level sem virar pro. Treina ranges quando dá tempo, usa o IA Coach pra duvidas pontuais.',
  },
  {
    icon: '🚀',
    title: 'Sério',
    sessions: '4-10 sessões/semana',
    fit: 'Estudo virou parte da rotina. Usa o plano diário de 45min, treina o leak da semana, revisa sessões importantes.',
  },
  {
    icon: '💼',
    title: 'Profissional',
    sessions: '10+ sessões/semana',
    fit: 'Vive disso. Quer feedback rápido entre sessões, treina spots específicos antes de tournaments, ajusta exploits.',
  },
]

const PLANS = [
  {
    id: 'monthly',
    title: 'Mensal',
    price: 70,
    period: '/mês',
    per_month: 70,
    badge: null,
    highlight: false,
    perks: [
      '7 dias grátis',
      '150k tokens IA/mês',
      'Todos os trainers',
      'Análise de Leaks',
      'Cancela quando quiser',
    ],
  },
  {
    id: 'quarterly',
    title: 'Trimestral',
    price: 180,
    period: '/trim',
    per_month: 60,
    badge: '14% off',
    highlight: false,
    perks: [
      '7 dias grátis',
      '500k tokens IA/mês',
      'Todos os trainers',
      'Análise de Leaks',
      'Equivale a R$60/mês',
    ],
  },
  {
    id: 'annual',
    title: 'Anual',
    price: 600,
    period: '/ano',
    per_month: 50,
    badge: 'MAIS POPULAR · 29% off',
    highlight: true,
    perks: [
      '7 dias grátis',
      '2M tokens IA/mês',
      'Todos os trainers',
      'Análise de Leaks ilimitada',
      'Equivale a R$50/mês',
      'Suporte prioritário',
    ],
  },
]

const FAQ = [
  {
    q: 'Como funciona o trial de 7 dias?',
    a: 'Você cria conta sem cartão de crédito. Por 7 dias tem acesso a tudo (trainers, análise de leaks, IA Coach) com cota de 50k tokens. Se gostar, escolhe um plano e continua. Se não, simplesmente para de usar — não cobra nada.',
  },
  {
    q: 'Posso cancelar a assinatura?',
    a: 'Sim, a qualquer momento. Cancela em "Minha Conta" e seu acesso continua até o fim do período pago. Sem letra miúda.',
  },
  {
    q: 'Quais formatos de torneio são cobertos?',
    a: 'MTT Regular, Turbo/Hyper, PKO/Bounty, Spin & Go e Cash Game. Cada trainer ajusta ranges e ICM conforme a fase (early, middle, bubble, ITM, final table).',
  },
  {
    q: 'Funciona pra qual nível de buy-in?',
    a: 'Qualquer nível — freeroll, micro ($1-$10), low-mid ($10-$30), mid ($30-$100) e high stakes ($100+). No onboarding você diz seu buy-in médio e o sistema calibra os exploits, ranges de pool e dicas de ICM pra sua faixa. Quem joga $1 vê padrões diferentes de quem joga $50.',
  },
  {
    q: 'Os tokens da IA acabam?',
    a: 'Cada plano tem uma cota mensal de tokens (150k mensal / 500k trimestral / 2M anual). Análises de leaks consomem ~5-10k tokens, perguntas no IA Coach ~1-3k. Mesmo no plano mensal dá pra usar bastante.',
  },
  {
    q: 'Como funciona o IA Coach?',
    a: 'É um chat com Claude (Anthropic) treinado em fundamentos de MTT. Pergunta o que quiser — análise de mão, dúvida de range, conceito de ICM — e ele responde no contexto do seu jogo (já que sabe seu perfil + histórico recente).',
  },
  {
    q: 'Posso usar em mobile?',
    a: 'Sim, o site é responsivo. A experiência em desktop é melhor por causa do grid de cartas, mas todos os trainers funcionam no celular.',
  },
]

// ── Componente ─────────────────────────────────────────────────────────────
const Landing = memo(function Landing({ onSignup, onSignin }) {
  const [openFaq, setOpenFaq] = useState(null)
  const [refCode, setRefCode] = useState(null)

  // Captura ?ref=CODIGO da URL e persiste no localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const ref = params.get('ref')?.trim()
    if (ref) {
      window.localStorage.setItem('referral_code', ref.toUpperCase())
      setRefCode(ref.toUpperCase())
      // Remove o ?ref= da URL pra ficar limpo (sem recarregar)
      const url = new URL(window.location.href)
      url.searchParams.delete('ref')
      window.history.replaceState({}, '', url.toString())
    } else {
      const saved = window.localStorage.getItem('referral_code')
      if (saved) setRefCode(saved)
    }
  }, [])

  return (
    <div className={s.root}>

      {/* ── NAV ── */}
      <header className={s.nav}>
        <div className={s.logo}>
          POKER<span>_</span>TRAINER <span className={s.tagline}>// AI COACH</span>
        </div>
        <button className={s.navBtnGhost} onClick={onSignin}>Entrar</button>
      </header>

      {/* ── REFERRAL BANNER ── */}
      {refCode && (
        <div className={s.refBanner}>
          🎉 Você foi indicado por <strong>{refCode}</strong> — seu desconto será aplicado no checkout.
        </div>
      )}

      {/* ── HERO ── */}
      <section className={s.hero}>
        <div className={s.heroBadge}>🎰 MTT online · do micro ao high stakes</div>
        <h1 className={s.heroTitle}>
          Treine <span className={s.heroAccent}>GTO</span>. Analise leaks.
          <br />Domine <span className={s.heroAccent}>ICM</span>.
        </h1>
        <p className={s.heroSub}>
          Plataforma completa de treino pra MTT online. Trainers separados pra cada decisão,
          análise automática de histórico, IA Coach 24/7. Calibrado dinamicamente pelo seu buy-in e perfil de jogo.
        </p>
        <div className={s.heroCtas}>
          <button className={s.ctaPrimary} onClick={onSignup}>
            Começar 7 dias grátis →
          </button>
          <button className={s.ctaGhost} onClick={onSignin}>
            Já tenho conta
          </button>
        </div>
        <div className={s.heroProof}>
          <span>✓ Sem cartão de crédito</span>
          <span>✓ Cancele quando quiser</span>
          <span>✓ R$70/mês depois do trial</span>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section className={s.section} id="features">
        <div className={s.sectionHead}>
          <div className={s.sectionEyebrow}>O que você ganha</div>
          <h2 className={s.sectionTitle}>6 ferramentas, um app só</h2>
          <p className={s.sectionDesc}>
            Cada uma resolve um leak específico. Você não precisa pular entre 5 sites
            ou planilhas pra estudar diferentes pedaços do jogo.
          </p>
        </div>
        <div className={s.featuresGrid}>
          {FEATURES.map((f, i) => (
            <div key={i} className={s.featureCard}>
              <div className={s.featureIcon}>{f.icon}</div>
              <div className={s.featureTitle}>{f.title}</div>
              <div className={s.featureDesc}>{f.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── PERSONAS ── */}
      <section className={s.section}>
        <div className={s.sectionHead}>
          <div className={s.sectionEyebrow}>Pra quem é</div>
          <h2 className={s.sectionTitle}>3 perfis de jogador, mesma plataforma</h2>
          <p className={s.sectionDesc}>
            O Guia de Estudos se adapta ao seu volume e nível — o plano diário pra um casual é
            diferente do plano pra quem joga 10h/dia.
          </p>
        </div>
        <div className={s.personasGrid}>
          {PERSONAS.map((p, i) => (
            <div key={i} className={s.personaCard}>
              <div className={s.personaIcon}>{p.icon}</div>
              <div className={s.personaTitle}>{p.title}</div>
              <div className={s.personaMeta}>{p.sessions}</div>
              <div className={s.personaFit}>{p.fit}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── PRICING ── */}
      <section className={s.section} id="pricing">
        <div className={s.sectionHead}>
          <div className={s.sectionEyebrow}>Preços</div>
          <h2 className={s.sectionTitle}>Comece grátis. Pague depois se gostar.</h2>
          <p className={s.sectionDesc}>
            <strong>7 dias de trial</strong> em todos os planos · sem cartão · cancele quando quiser.
            Quanto mais longo o ciclo, menor o preço por mês.
          </p>
        </div>
        <div className={s.pricingGrid}>
          {PLANS.map((plan) => (
            <div key={plan.id} className={`${s.priceCard} ${plan.highlight ? s.priceCardHighlight : ''}`}>
              {plan.badge && <div className={s.priceBadge}>{plan.badge}</div>}
              <div className={s.priceTitle}>{plan.title}</div>
              <div className={s.priceMain}>
                <span className={s.priceCurrency}>R$</span>
                <span className={s.priceValue}>{plan.price}</span>
                <span className={s.pricePeriod}>{plan.period}</span>
              </div>
              <div className={s.pricePerMonth}>
                {plan.id === 'monthly'
                  ? 'cobrado mensalmente'
                  : `equivale a R$${plan.per_month}/mês`}
              </div>
              <ul className={s.perksList}>
                {plan.perks.map((perk, i) => <li key={i}>{perk}</li>)}
              </ul>
              <button
                className={plan.highlight ? s.priceBtnPrimary : s.priceBtnGhost}
                onClick={onSignup}
              >
                Começar trial de 7 dias
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className={s.section} id="faq">
        <div className={s.sectionHead}>
          <div className={s.sectionEyebrow}>Dúvidas frequentes</div>
          <h2 className={s.sectionTitle}>FAQ</h2>
        </div>
        <div className={s.faqList}>
          {FAQ.map((item, i) => {
            const isOpen = openFaq === i
            return (
              <button
                key={i}
                className={`${s.faqItem} ${isOpen ? s.faqOpen : ''}`}
                onClick={() => setOpenFaq(isOpen ? null : i)}
              >
                <div className={s.faqQ}>
                  <span>{item.q}</span>
                  <span className={s.faqChevron}>{isOpen ? '−' : '+'}</span>
                </div>
                {isOpen && <div className={s.faqA}>{item.a}</div>}
              </button>
            )
          })}
        </div>
      </section>

      {/* ── FINAL CTA ── */}
      <section className={s.finalCta}>
        <h2 className={s.finalCtaTitle}>Comece agora — 7 dias grátis</h2>
        <p className={s.finalCtaSub}>
          Sem cartão, sem fricção. Se gostar, escolhe um plano. Se não, simplesmente para de usar.
        </p>
        <button className={s.ctaPrimary} onClick={onSignup}>
          Criar conta gratuita →
        </button>
      </section>

      {/* ── FOOTER ── */}
      <footer className={s.footer}>
        <div className={s.footerLogo}>
          POKER<span>_</span>TRAINER
        </div>
        <div className={s.footerLinks}>
          <button className={s.footerLink} onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}>Features</button>
          <button className={s.footerLink} onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}>Preços</button>
          <button className={s.footerLink} onClick={() => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' })}>FAQ</button>
          <button className={s.footerLink} onClick={onSignin}>Entrar</button>
        </div>
        <div className={s.footerLegal}>
          © 2026 Poker Trainer. Treine responsavelmente — jogue só com dinheiro que pode perder.
        </div>
      </footer>

    </div>
  )
})

export default Landing
