import { useState } from 'react'

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
const GROUP_NAMES = ['', ' thousand', ' million', ' billion', ' trillion', ' quadrillion', ' quintillion']
const MAX_WHOLE_DIGITS = 21 // seven groups of three, up to 999 quintillion
const MAX_WHOLE = 999_999_999_999_999 // words to figures adds in a double, exact up to here

// Works on the digits themselves, three at a time, so a long number is never rounded.
function toWords(whole: string): string {
  const groups: number[] = []
  for (let end = whole.length; end > 0; end -= 3) groups.unshift(Number(whole.slice(Math.max(0, end - 3), end)))
  const remainder = groups.pop() ?? 0
  const parts = groups.map((g, i) => (g ? chunk(g) + GROUP_NAMES[groups.length - i] : '')).filter(Boolean).join(', ')
  if (!remainder) return parts || 'zero'
  if (!parts) return chunk(remainder)
  return parts + (remainder < 100 ? ' and ' : ', ') + chunk(remainder)
}

function chunk(n: number): string {
  if (n === 0) return ''
  if (n < 20) return ONES[n]
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '')
  const h = ONES[Math.floor(n / 100)] + ' hundred'
  const rem = n % 100
  return rem ? h + ' and ' + chunk(rem) : h
}

interface Amount {
  negative: boolean
  whole: string
  fraction: string
}

// Accepts 1234.5, 1,234.5, 137 500, £1,234.50 and -£5. Commas and spaces must group thousands, so 1,2 and 0,125 are rejected.
function parseAmount(raw: string): Amount | null {
  const text = raw.trim().replace(/[−–]/g, '-').replace(/^-\s+/, '-')
  const m = text.match(/^(-?)(?:£\s*)?(-?)([1-9]\d{0,2}(?:,\d{3})+|[1-9]\d{0,2}(?:\s\d{3})+|\d*)(?:\.(\d*))?$/)
  if (!m || (m[1] && m[2]) || (!m[3] && !m[4])) return null
  const whole = m[3].replace(/[,\s]/g, '').replace(/^0+(?=\d)/, '') || '0'
  const fraction = m[4] || ''
  return { negative: Boolean(m[1] || m[2]) && /[1-9]/.test(whole + fraction), whole, fraction }
}

function numberInWords(negative: boolean, whole: string, fraction: string): string {
  const digits = fraction.split('').map((d) => ONES[Number(d)] || 'zero').join(' ')
  return (negative ? 'minus ' : '') + toWords(whole) + (digits ? ' point ' + digits : '')
}

function toCheque(whole: string, fraction: string): string | null {
  const digits = fraction + '000'
  let pounds = BigInt(whole)
  let pence = Number(digits.slice(0, 2)) + (digits[2] >= '5' ? 1 : 0)
  if (pence === 100) {
    pounds += BigInt(1)
    pence = 0
  }
  if (String(pounds).length > MAX_WHOLE_DIGITS) return null
  const poundsText = toWords(String(pounds)) + ' pound' + (pounds !== BigInt(1) ? 's' : '')
  const penceText = toWords(String(pence)) + (pence === 1 ? ' penny' : ' pence')
  if (pounds > BigInt(0) && pence > 0) return poundsText + ' and ' + penceText + ' only'
  return (pence > 0 ? penceText : poundsText) + ' only'
}

// ---------------------------------------------------------------- words to figures

const WORD_VALUE: Record<string, number> = { zero: 0 }
ONES.forEach((w, i) => { if (w) WORD_VALUE[w] = i })
TENS.forEach((w, i) => { if (w) WORD_VALUE[w] = i * 10 })
const SCALE: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 }
const SCALE_ALIAS: Record<string, string> = { k: 'thousand', m: 'million', mn: 'million', bn: 'billion', tn: 'trillion' }
const NUMERIC = /^\d+(?:\.\d+)?$/
// Common misspellings and other names for the same word
const SPELLING: Record<string, string> = {
  fourty: 'forty', ninty: 'ninety', eigth: 'eight', eigthy: 'eighty', fiveteen: 'fifteen', forteen: 'fourteen', nineth: 'nine',
  hundered: 'hundred', hundread: 'hundred', hundreds: 'hundred', thousands: 'thousand', thousend: 'thousand', millions: 'million', billions: 'billion', trillions: 'trillion',
  nil: 'zero', nought: 'zero', naught: 'zero', grand: 'thousand',
}
// Skipped when looking for the word that counts: "a quarter of a million", "hundred and five"
const SMALL_WORDS = new Set(['and', 'a', 'an', 'of', 'the'])
// A word like these next to the number changes its value ("half a million", "ten lakh", "twenty-first") or is a
// number word we could not read. Dropping it would give a wrong figure, so the whole reading is refused.
const CHANGES_VALUE = /^(half|halves|quarters?|thirds?|fifths?|tenths?|dozen|score|gross|double|treble|triple|couple|few|several|point|lakhs?|lacs?|crores?|percent|st|nd|rd|th|first|second|fourth|sixth|seventh|eighth|ninth|eleventh|twelfth|[a-z]+(?:teenth|tieth|pence|penny)|(?:quadr|quint|hund|hunr|thous|thaus|tous)[a-z]*|[a-z]*(?:hundred|thousand|million|billion|trillion)[a-z]*|th?[ou]+[a-z]*s?[a-z]*nd|(?:m|b|tr)il+[a-z]{0,2}[aeio]n+s?|and(?:one|two|thr|fou|fiv|six|sev|eig|nin|ten|ele|twe|thi|fif|for)[a-z]*|(?:twen|thir|thre|for|fou|fiv|fif|six|sev|eig|nin)[a-z]*(?:ty|teen)[a-z]*)$/
const POUND_WORDS = new Set(['pound', 'pounds', 'quid'])
const PENCE_WORDS = new Set(['pence', 'penny', 'p'])
const OTHER_WORDS = new Set(['hundred', 'and', 'a', 'point', 'oh', 'only', 'minus', 'negative'])

const has = (obj: Record<string, number>, t: string) => Object.prototype.hasOwnProperty.call(obj, t)
const isAmountWord = (t: string) =>
  has(WORD_VALUE, t) || has(SCALE, t) || NUMERIC.test(t) || POUND_WORDS.has(t) || PENCE_WORDS.has(t) || OTHER_WORDS.has(t)

/** Whole number from words such as "two hundred and five thousand and sixty" or "1.5 million". */
function parseWholeWords(tokens: string[]): number | null {
  let total = 0
  let group = 0
  let groupHasHundred = false
  let last: 'start' | 'unit' | 'teen' | 'tens' | 'hundred' | 'scale' | 'numeric' = 'start'
  let lastScale = Infinity
  let decimal: string | null = null // a figure such as 1.5, which needs a scale after it

  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k]
    if (t === 'and') {
      if (last === 'start') return null
      continue
    }
    if (has(SCALE, t)) {
      const scale = SCALE[t]
      if (last === 'start' || last === 'scale' || scale >= lastScale) return null
      if (decimal !== null) {
        if (10 ** decimal.split('.')[1].length > scale) return null // 1.2345 thousand is not whole
        total += Math.round(Number(decimal) * scale)
        decimal = null
      } else {
        total += group * scale
      }
      group = 0
      groupHasHundred = false
      lastScale = scale
      last = 'scale'
      continue
    }
    if (decimal !== null) return null
    if (t === 'a') {
      const next = tokens[k + 1]
      if ((last !== 'start' && last !== 'scale') || (next !== 'hundred' && !has(SCALE, next))) return null
      group = 1
      last = 'unit'
      continue
    }
    if (t === 'hundred') {
      if (groupHasHundred || last === 'scale') return null
      group = (last === 'start' ? 1 : group) * 100
      groupHasHundred = true
      last = 'hundred'
      continue
    }
    if (NUMERIC.test(t)) {
      if (last !== 'start' && last !== 'scale') return null
      if (t.includes('.')) decimal = t
      else group = Number(t)
      last = 'numeric'
      continue
    }
    if (has(WORD_VALUE, t)) {
      const v = WORD_VALUE[t]
      if (v === 0) return tokens.length === 1 ? 0 : null
      const allowed = v < 10 ? ['start', 'scale', 'hundred', 'tens'] : ['start', 'scale', 'hundred']
      if (!allowed.includes(last)) return null
      group += v
      last = v < 10 ? 'unit' : v < 20 ? 'teen' : 'tens'
      continue
    }
    return null
  }
  if (last === 'start' || decimal !== null) return null
  total += group
  return total <= MAX_WHOLE ? total : null
}

type WordsReading = (Amount & { money: boolean }) | { figures: string } | null

/**
 * Reads a number written in words, as on a cheque or in a maths question. Words before and
 * after the number are ignored, so "there were two hundred and seven people" gives 207.
 * A lone figure among words ("50705 in words") comes back as `figures`, to be written out.
 */
function readWords(raw: string): WordsReading {
  if (/\d[a-z]+\d/i.test(raw)) return null // 1e6, 5x3
  let tokens = raw
    .toLowerCase()
    .replace(/^\s*[-−–]\s*(?=[£\d])/, 'minus ')
    .replace(/£/g, ' ')
    .replace(/\bno (?=pence\b|pennies\b)/g, 'zero ') // "and no pence"
    .replace(/\b0,(?=\d)/g, '0 ') // 0,125 is not 125
    .replace(/(^|[^\d.,])([1-9]\d{0,2}(?:\s\d{3})+)(?!\d)/g, (_, before, n) => before + n.replace(/\s/g, '')) // 137 500
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/[-‐‑–—]/g, ' ')
    .replace(/[^a-z0-9.\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/\.+$/, ''))
    .filter(Boolean)
    .map((t) => SCALE_ALIAS[t] ?? SPELLING[t] ?? t)

  const starts = (k: number) =>
    has(WORD_VALUE, tokens[k]) || NUMERIC.test(tokens[k]) || (tokens[k] === 'a' && (tokens[k + 1] === 'hundred' || has(SCALE, tokens[k + 1])))
  const ends = (t: string) =>
    has(WORD_VALUE, t) || NUMERIC.test(t) || t === 'hundred' || has(SCALE, t) || POUND_WORDS.has(t) || PENCE_WORDS.has(t) || t === 'only'
  let first = tokens.findIndex((_, k) => starts(k))
  if (first < 0) return null
  if (first > 0 && (tokens[first - 1] === 'minus' || tokens[first - 1] === 'negative')) first -= 1
  let lastIdx = tokens.length - 1
  while (lastIdx > first && !ends(tokens[lastIdx])) lastIdx--
  const before = tokens.slice(0, first).reverse().find((t) => !SMALL_WORDS.has(t))
  const [after, afterThat] = tokens.slice(lastIdx + 1)
  if ([before, after].some((t) => t && CHANGES_VALUE.test(t)) || (after === 'and' && afterThat)) return null // "five and a half"
  tokens = tokens.slice(first, lastIdx + 1)
  if (!tokens.every(isAmountWord)) return null

  let negative = false
  if (tokens[0] === 'minus' || tokens[0] === 'negative') {
    negative = true
    tokens = tokens.slice(1)
  }
  if (tokens[tokens.length - 1] === 'only') tokens = tokens.slice(0, -1)
  if (tokens.length === 2 && NUMERIC.test(tokens[0]) && POUND_WORDS.has(tokens[1])) tokens = tokens.slice(0, 1)
  if (tokens.length === 1 && NUMERIC.test(tokens[0])) return { figures: (negative ? '-' : '') + tokens[0] }

  const poundAt = tokens.findIndex((t) => POUND_WORDS.has(t))
  if (poundAt >= 0) {
    const pounds = parseWholeWords(tokens.slice(0, poundAt))
    let rest = tokens.slice(poundAt + 1)
    if (rest[0] === 'and') rest = rest.slice(1)
    if (rest.length && PENCE_WORDS.has(rest[rest.length - 1])) rest = rest.slice(0, -1)
    const pence = rest.length ? parseWholeWords(rest) : 0
    if (pounds === null || pence === null || pence > 99) return null
    return { negative, whole: String(pounds), fraction: String(pence).padStart(2, '0'), money: true }
  }
  if (PENCE_WORDS.has(tokens[tokens.length - 1])) {
    const pence = parseWholeWords(tokens.slice(0, -1))
    if (pence === null) return null
    return { negative, whole: String(Math.floor(pence / 100)), fraction: String(pence % 100).padStart(2, '0'), money: true }
  }

  const pointAt = tokens.indexOf('point')
  const wholeTokens = pointAt >= 0 ? tokens.slice(0, pointAt) : tokens
  const whole = wholeTokens.length ? parseWholeWords(wholeTokens) : pointAt >= 0 ? 0 : null
  if (whole === null) return null
  let fraction = ''
  if (pointAt >= 0) {
    for (const t of tokens.slice(pointAt + 1)) {
      if (/^\d+$/.test(t)) fraction += t
      else if (t === 'oh') fraction += '0'
      else if (has(WORD_VALUE, t) && WORD_VALUE[t] < 10) fraction += String(WORD_VALUE[t])
      else return null
    }
    if (!fraction || fraction.length > 20) return null
  }
  return { negative: negative && (whole > 0 || /[1-9]/.test(fraction)), whole: String(whole), fraction, money: !fraction && raw.includes('£') }
}

// ---------------------------------------------------------------- page

type Mode = 'to-words' | 'to-figures'

const DEFAULT_NUMBER = '2,547.83'
const DEFAULT_WORDS = 'two hundred and seven thousand and seventy-two'
const WORDS_ERROR = 'Could not read that as a number. Write it as on a cheque, for example two hundred and five thousand and sixty, or use figures such as 1,234.56.'

type Reading =
  | { kind: 'empty' }
  | { kind: 'error'; message: string }
  | { kind: 'figures'; amount: Amount }
  | { kind: 'words'; amount: Amount; money: boolean }

function readInput(raw: string): Reading {
  let text = raw.trim()
  if (!text) return { kind: 'empty' }
  if (/[a-z]/i.test(text)) {
    const w = readWords(text)
    if (!w) return { kind: 'error', message: WORDS_ERROR }
    if (!('figures' in w)) return { kind: 'words', amount: w, money: w.money }
    text = w.figures
  }
  const parsed = parseAmount(text)
  if (!parsed) return { kind: 'error', message: 'Enter digits only, with commas or spaces between thousands, for example 1,234.56 or £2,547.83.' }
  if (parsed.whole.length > MAX_WHOLE_DIGITS) return { kind: 'error', message: `Enter a number of up to ${MAX_WHOLE_DIGITS} digits (999 quintillion).` }
  return { kind: 'figures', amount: parsed }
}

const grouped = (a: Amount, money = false) =>
  (a.negative ? '-' : '') + (money ? '£' : '') + BigInt(a.whole).toLocaleString('en-GB') + (a.fraction ? '.' + a.fraction : '')

export default function NumberToWordsCalculator() {
  const [mode, setMode] = useState<Mode>('to-words')
  const [numberText, setNumberText] = useState(DEFAULT_NUMBER)
  const [wordsText, setWordsText] = useState(DEFAULT_WORDS)
  const toFigures = mode === 'to-figures'
  const text = toFigures ? wordsText : numberText
  const reading = readInput(text)
  const amount = reading.kind === 'figures' || reading.kind === 'words' ? reading.amount : null
  const cheque = amount && !amount.negative ? toCheque(amount.whole, amount.fraction) : null
  const modeButton = (m: Mode, label: string) => (
    <button
      type="button"
      onClick={() => setMode(m)}
      aria-pressed={mode === m}
      className={`px-3 py-3 rounded-xl text-sm font-medium border ${mode === m ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}
    >
      {label}
    </button>
  )

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        {modeButton('to-words', 'Number to words')}
        {modeButton('to-figures', 'Words to number')}
      </div>

      <div>
        <label htmlFor="ntw-input" className="block text-sm font-medium mb-2">
          {toFigures ? 'Enter a number in words' : 'Enter a number'}
        </label>
        <input
          id="ntw-input"
          type="text"
          inputMode={toFigures ? 'text' : 'decimal'}
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(e) => (toFigures ? setWordsText : setNumberText)(e.target.value)}
          placeholder={toFigures ? 'two hundred and five thousand and sixty' : '1,234,567'}
          className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"
        />
        {reading.kind === 'error' && <p className="mt-2 text-sm text-destructive" role="alert">{reading.message}</p>}
        {toFigures && reading.kind !== 'error' && (
          <p className="mt-2 text-xs text-muted-foreground">Words around the number are ignored, so you can paste a whole sentence. Pounds and pence work too.</p>
        )}
      </div>

      {reading.kind === 'words' && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-xl bg-primary/10 p-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">In Figures</p>
            <p className="text-2xl font-bold text-primary break-all">{grouped(reading.amount, reading.money)}</p>
          </div>
          <div className="rounded-xl border border-border p-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Reads As</p>
            <p className="text-lg font-semibold capitalize">
              {reading.money && cheque ? cheque : numberInWords(reading.amount.negative, reading.amount.whole, reading.amount.fraction)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Check this matches what you typed.</p>
          </div>
        </div>
      )}

      {reading.kind === 'figures' && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-xl bg-primary/10 p-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">In Words</p>
            <p className="text-xl font-bold text-primary capitalize">{numberInWords(reading.amount.negative, reading.amount.whole, reading.amount.fraction)}</p>
          </div>
          <div className="rounded-xl border border-border p-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Cheque Format (GBP)</p>
            {reading.amount.negative ? (
              <p className="text-sm text-muted-foreground">A cheque cannot be written for a negative amount.</p>
            ) : cheque ? (
              <>
                <p className="text-lg font-semibold capitalize">{cheque}</p>
                {reading.amount.fraction.length > 2 && <p className="mt-1 text-xs text-muted-foreground">Rounded to the nearest penny.</p>}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">This amount is too large to convert.</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Digits Before the Point</p><p className="text-lg font-bold">{reading.amount.whole.length}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Formatted</p><p className="text-lg font-bold break-all">{grouped(reading.amount)}</p></div>
          </div>
        </div>
      )}
    </div>
  )
}

export { readWords, parseWholeWords, readInput }
