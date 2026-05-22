const SUIT_SYMBOL = { s: '♠', h: '♥', d: '♦', c: '♣' }
const RED_SUITS_LETTER = new Set(['h', 'd'])
const RED_SUITS_SYMBOL = new Set(['♥', '♦'])
const SUIT_LETTERS = new Set(['s', 'h', 'd', 'c'])
const SUIT_SYMBOLS = new Set(['♠', '♥', '♦', '♣'])
const RANK_CHARS = new Set(['2','3','4','5','6','7','8','9','T','J','Q','K','A'])

function cardToHtml(rank, suit) {
  const isRed = RED_SUITS_LETTER.has(suit) || RED_SUITS_SYMBOL.has(suit)
  const color = isRed ? 'card-r' : 'card-b'
  const symbol = SUIT_SYMBOL[suit] || suit
  const displayRank = rank === '10' ? 'T' : rank
  return `<span class="card ${color}">${displayRank}${symbol}</span>`
}

// Parses a run of card glyphs ("9s10h", "A♣K♠", "Ah", "Ks7h2") into mini cards
function parseCardSequence(str) {
  const cards = []
  let i = 0
  while (i < str.length) {
    let rank
    if (str[i] === '1' && str[i + 1] === '0') {
      rank = '10'
      i += 2
    } else if (RANK_CHARS.has(str[i])) {
      rank = str[i]
      i += 1
    } else {
      i += 1
      continue
    }
    const suit = str[i]
    if (SUIT_LETTERS.has(suit) || SUIT_SYMBOLS.has(suit)) {
      cards.push(cardToHtml(rank, suit))
      i += 1
    }
  }
  return cards.join('')
}

// Single-pass replacement so we never re-match already-rendered card spans
function renderCards(text) {
  return text.replace(
    /\[((?:(?:10|[2-9TJQKA])[shdc♠♥♦♣]){1,5})\]|(?<![A-Za-z0-9])((?:(?:10|[2-9TJQKA])[shdc]){2,5})|(?<![A-Za-z0-9])(10|[2-9TJQKA])([♠♥♦♣])/g,
    (match, bracketed, runOn, symbolRank, symbolSuit) => {
      if (bracketed !== undefined) return parseCardSequence(bracketed)
      if (runOn !== undefined) return parseCardSequence(runOn)
      if (symbolRank && symbolSuit) return cardToHtml(symbolRank, symbolSuit)
      return match
    }
  )
}

// Markdown básico → HTML
function renderMarkdown(text) {
  return text
    .replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^## (.+)$/gm, '<h3 style="margin:10px 0 4px;font-size:1em;color:var(--accent)">$1</h3>')
    .replace(/^### (.+)$/gm, '<h4 style="margin:8px 0 2px;font-size:0.92em;color:var(--text2)">$1</h4>')
    .replace(/^- (.+)$/gm, '<li style="margin-left:16px;list-style:disc">$1</li>')
    .replace(/\n\n/g, '<br><br>')
    .replace(/\n/g, '<br>')
}

export function formatAnalysis(text) {
  if (!text) return ''
  return renderCards(renderMarkdown(text))
}
