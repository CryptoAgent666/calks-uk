/**
 * One ranking for all three search boxes: header, home page and /search/.
 *
 * The boxes used to look for the whole query as one substring, so "stamp duty uk",
 * "how much tax will I pay" or a typing slip found nothing. Here each word counts by how
 * rare it is in our own index ("stamp" says more than "tax"), and by where it is found:
 * title, then keywords, then description. Word beginnings, plurals, common short forms and
 * one wrong letter also match. A page that covers more of the query always comes first.
 */
export interface SearchItem {
  slug: string
  title: string
  description: string
  keywords?: string[]
  category: string
  priority?: number
}

/** Words that say nothing about which calculator is wanted. Used only if nothing else was typed. */
const STOP = new Set(
  ('a an and any are as at be been best by calc calculate calculated calculating calculation calculations calculator calculators can could do does ' +
    'england estimate estimator find for free from get gov gives give have hmrc how i if in into is it kingdom long many me money much my need of on online or our ' +
    'per please should simple so than that the their them there this to tool uk united up use using want was we what when which who will with work worth would you your')
    .split(' '),
)

/** What people type, and the words our pages use. Checked against Google queries, December 2026. */
const SYNONYMS: Record<string, string> = {
  ni: 'national insurance', nic: 'national insurance', paye: 'income tax take home', cgt: 'capital gains', iht: 'inheritance', sdlt: 'stamp duty',
  btl: 'buy to let', uc: 'universal credit', pip: 'disability', attendance: 'carer', ssp: 'sick pay', smp: 'maternity', spp: 'paternity', aer: 'savings interest',
  wage: 'pay salary', wages: 'pay salary', earnings: 'pay salary', salary: 'pay', net: 'take home', gross: 'salary', nmw: 'minimum wage', nlw: 'minimum wage',
  vehicle: 'car', van: 'car', road: 'car', ved: 'car tax', petrol: 'fuel', diesel: 'fuel', mileage: 'miles', electric: 'ev',
  house: 'home property', flat: 'property', rent: 'rental', landlord: 'rental property', deposit: 'house mortgage', borrow: 'mortgage loan affordability',
  retirement: 'pension', retire: 'pension', annuities: 'annuity', isas: 'isa', ernie: 'premium bonds', nsandi: 'nsi', shares: 'dividend stock',
  baby: 'maternity pregnancy', pregnant: 'pregnancy', holiday: 'leave', leave: 'holiday', redundant: 'redundancy', sacked: 'tribunal', fired: 'tribunal',
  gcses: 'gcse', alevel: 'a level', uni: 'university degree student', university: 'degree student', exam: 'grade', marks: 'grade', sats: 'ks2',
  kilos: 'kg', kilograms: 'kg', kilo: 'kg', kgs: 'kg', st: 'stone', lb: 'lbs pounds', pounds: 'lbs', cm: 'length', feet: 'length', inches: 'length', inch: 'length', metres: 'length',
  electricity: 'energy', heating: 'energy', invoice: 'late payment', ft: 'length feet', foot: 'length', mm: 'length', km: 'length miles', m: 'length', sqm: 'area', acre: 'area', hectare: 'area',
  sizing: 'clothing shoe size', xl: 'clothing size', xxl: 'clothing size', us: 'clothing shoe size', eu: 'clothing shoe size', bricks: 'brick', patio: 'paving', slabs: 'paving', cement: 'concrete',
  p60: 'tax summary take home', p45: 'tax code refund', visa: 'immigration', settlement: 'ilr', citizenship: 'naturalisation', passport: 'citizenship', euro: 'currency', dollar: 'currency', carpet: 'flooring', bmr: 'calorie', probate: 'estate', will: 'inheritance', care: 'care home', drink: 'alcohol', drinking: 'alcohol',
}

const plain = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/(\w)&(\w)/g, '$1$2') // NS&I, R&D
    .replace(/[^a-z0-9£%]+/g, ' ').replace(/(\d)(k|bn|pa|pcm|pw)\b/g, '$1') // "£300k" is a figure
    .replace(/(\d)([a-z]{1,3})\b/g, '$1 $2').trim() // "75kg" is "75 kg"

/** "taxes" and "tax", "benefits" and "benefit" are one word here. */
const stem = (w: string) => (w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : /(ses|xes|ches|shes)$/.test(w) && w.length > 4 ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)
const words = (s: string) => plain(s).split(' ').filter(Boolean).map(stem)

/** The page that a single broad word most likely means */
const MAIN_PAGE: Record<string, string> = {
  tax: 'income-tax-calculator', pay: 'take-home-pay-calculator', salary: 'take-home-pay-calculator', wage: 'take-home-pay-calculator', 'take home': 'take-home-pay-calculator',
  mortgage: 'mortgage-repayment-calculator', pension: 'pension-calculator', loan: 'personal-loan-calculator', ni: 'national-insurance-calculator',
  saving: 'ns-i-savings-calculator', p60: 'annual-tax-summary-calculator', 'death tax': 'inheritance-tax-calculator', p45: 'tax-refund-calculator', holiday: 'holiday-entitlement-calculator', grade: 'gcse-grade-calculator', weight: 'weight-converter', car: 'car-finance-calculator',
  energy: 'energy-bill-calculator', benefit: 'universal-credit-calculator', child: 'child-benefit-calculator', student: 'student-loan-repayment-calculator', share: 'cgt-on-shares-calculator',
  'retirement age': 'state-pension-age-calculator', 'petrol cost': 'fuel-cost-calculator', 'after tax': 'take-home-pay-calculator', off: 'discount-calculator', 'cash isa': 'isa-calculator', euro: 'currency-converter', 'euro pound': 'currency-converter', 'pound euro': 'currency-converter', 'dollar pound': 'currency-converter',
}

/** The keys above are written the way people type them, so they are stemmed like any other word. */
const MEANS = new Map(Object.entries(SYNONYMS).map(([typed, ours]) => [stem(typed), words(ours)]))

interface Entry { item: SearchItem; title: string; fields: [Set<string>, number][] }
interface Index { entries: Entry[]; df: Map<string, number>; vocabulary: string[] }

const cache = new WeakMap<object, Index>()
function indexOf(items: readonly SearchItem[]): Index {
  const known = cache.get(items)
  if (known) return known
  const df = new Map<string, number>()
  const entries = items.map((item) => {
    const fields: [Set<string>, number][] = [
      [new Set(words(item.title)), 10],
      [new Set(words(item.slug)), 8],
      [new Set((item.keywords ?? []).flatMap(words)), 7],
      [new Set(words(item.description)), 3],
      [new Set(words(item.category)), 2],
    ]
    for (const w of new Set(fields.flatMap(([f]) => [...f]))) df.set(w, (df.get(w) ?? 0) + 1)
    return { item, title: words(item.title).filter((w) => !STOP.has(w)).join(' '), fields }
  })
  const built = { entries, df, vocabulary: [...df.keys()] }
  cache.set(items, built)
  return built
}

/** True if b is a with one letter wrong, missing, added or swapped with its neighbour. */
function oneSlip(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const rest = (x: string, n: number) => x.slice(i + n)
  return rest(a, 1) === rest(b, 1) || rest(a, 1) === rest(b, 0) || rest(a, 0) === rest(b, 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a, 2) === rest(b, 2))
}

/** The index words that a typed word stands for, each with how sure we are (0 to 1). */
function readWord(word: string, idx: Index, isLast: boolean): Map<string, number> {
  const out = new Map<string, number>()
  const add = (w: string, sure: number) => { if (sure > (out.get(w) ?? 0)) out.set(w, sure) }
  if (idx.df.has(word)) add(word, 1)
  for (const s of MEANS.get(word) ?? []) if (!STOP.has(s) && idx.df.has(s)) add(s, out.size ? 0.45 : 0.75)
  for (const v of idx.vocabulary) {
    if (v !== word && v.startsWith(word) && (isLast || word.length > 3)) add(v, 0.7)
    else if (word.length > 4 && v.length > 3 && word.length - v.length < 4 && word.startsWith(v)) add(v, 0.5) // not "passport" for "pass"
  }
  if (out.size === 0 && word.length > 3) for (const v of idx.vocabulary) if (v.length > 3 && oneSlip(word, v)) add(v, 0.6)
  return out
}

export function searchCalculators<T extends SearchItem>(items: readonly T[], query: string, limit = 8): T[] {
  const typed = words(query)
  if (typed.length === 0) return []
  const idx = indexOf(items)
  const useful = typed.filter((w) => !STOP.has(w) && !/^£?\d+%?$/.test(w))
  const terms = [...new Set(useful.length ? useful : typed)].filter((w) => !/^£?\d+%?$/.test(w))
  if (terms.length === 0) return [] // a bare number could be anything
  const n = idx.entries.length
  const readings = terms.map((w, i) => ({ map: readWord(w, idx, i === terms.length - 1), exact: idx.df.get(w) }))
  // A word we cannot read at all still counts as missing, but little: it may be a place or a brand
  const rarity = readings.map((r) => (r.map.size === 0 ? 0.8 : Math.log(1 + n / Math.max(1, r.exact ?? Math.min(...[...r.map.keys()].map((k) => idx.df.get(k) ?? n))))))
  const total = rarity.reduce((a, b) => a + b, 0)
  const phrase = terms.join(' ')

  const scored: { item: T; score: number; main: boolean }[] = []
  for (const e of idx.entries) {
    let covered = 0
    let score = 0
    readings.forEach((r, i) => {
      let best = 0
      let sureBest = 0
      for (const [w, sure] of r.map) for (const [field, weight] of e.fields) if (field.has(w)) {
        if (weight * sure > best) best = weight * sure
        if (sure > sureBest) sureBest = sure
      }
      score += best * rarity[i]
      covered += (sureBest > 0 ? 0.4 + 0.6 * sureBest : 0) * rarity[i]
    })
    const share = covered / total
    if (share < 0.34) continue
    score *= share * share
    // The page named exactly like the query comes before pages about a part of it
    if (e.title === phrase) score *= 2.5
    else if (e.title.startsWith(phrase)) score *= 1.5
    else if (e.title.includes(phrase)) score *= 1.25
    // Between equals, a shorter title is the more general page and priority 1 is the main one
    score *= 1 + 0.06 * (3 - (e.item.priority ?? 2)) - 0.012 * Math.min(8, e.title.split(' ').length)
    // One broad word ("tax", "pay") fits dozens of pages: the page people use most comes first
    scored.push({ item: e.item as T, score, main: MAIN_PAGE[phrase] === e.item.slug })
  }
  const top = Math.max(0, ...scored.map((s) => s.score))
  return scored.filter((s) => s.main || s.score >= top * 0.25).sort((a, b) => Number(b.main) - Number(a.main) || b.score - a.score || a.item.title.localeCompare(b.item.title)).slice(0, limit).map((s) => s.item)
}
