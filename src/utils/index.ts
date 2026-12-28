import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('en-GB', {
    maximumFractionDigits: 2,
  }).format(num)
}

/** Whole pounds without pence (£1,500), anything else with two decimals (£1,500.50), as in the GOV.UK style guide. */
export function formatCurrency(amount: number): string {
  const pence = Math.round(amount * 100)
  const wholePounds = pence % 100 === 0
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: wholePounds ? 0 : 2,
    maximumFractionDigits: wholePounds ? 0 : 2,
  }).format(pence === 0 ? 0 : amount) // no "-£0"
}

export function formatCurrencyCompact(amount: number): string {
  if (amount >= 1_000_000) {
    return `\u00a3${(amount / 1_000_000).toFixed(1)}M`
  }
  if (amount >= 1_000) {
    return `\u00a3${(amount / 1_000).toFixed(0)}K`
  }
  return formatCurrency(amount)
}

export function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`
}

export function parseNumericInput(value: string): number {
  const cleaned = value.replace(/[^\d.,]/g, '').replace(',', '.')
  return parseFloat(cleaned) || 0
}

/** A converted value as people write it: "0.0024", "7.874", "1,609.34", and "1 × 10⁻¹⁰" only where the zeros could not be counted. */
export function formatConverted(n: number): string {
  if (!Number.isFinite(n)) return '-'
  const a = Math.abs(n)
  if (a > 0 && a < 1e-6) {
    const [mantissa, exponent] = n.toExponential(3).split('e')
    return `${Number(mantissa)} × 10${[...String(Number(exponent))].map((c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)])).join('')}`
  }
  if (a < 1) return n.toLocaleString('en-GB', { maximumSignificantDigits: 4 })
  return n.toLocaleString('en-GB', { maximumFractionDigits: a < 100 ? 4 : 2 })
}

/**
 * Reads a number the way people write it in maths: "1,000", "1 000", "-5", "1/2", "1 1/2", "√2", "√3/2", "pi/2", "2π", "3e-4".
 * Returns null for anything else, so a mistyped entry gets a message and never a wrong answer.
 */
export function parseMath(text: string): number | null {
  if (text.length > 200) return null // a long run of brackets would overflow the stack
  let s = text.trim().toLowerCase().replace(/[\u2212\u2013]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi').replace(/√/g, 'sqrt')
  // "1 1/2" is one and a half
  const mixed = /^(-?)(\d+)\s+(\d{1,2})\s*\/\s*(\d{1,2})$/.exec(s)
  if (mixed && Number(mixed[4]) > 0) return (mixed[1] ? -1 : 1) * (Number(mixed[2]) + Number(mixed[3]) / Number(mixed[4]))
  // Thousands separators, only where the groups of three are complete. No such number starts with 0: "0,125" is a decimal
  s = s.replace(/(^|[^\d.,])([1-9]\d{0,2}(?:[, ]\d{3})+)(?![\d,])/g, (_, before: string, n: string) => before + n.replace(/[, ]/g, ''))
  if (s === '' || s.includes(',') || /[\d.]\s+[\d.]/.test(s)) return null
  s = s.replace(/\s+/g, '')
  let i = 0
  const take = (t: string) => s.startsWith(t, i) && ((i += t.length), true)
  const primary = (): number => {
    const n = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/.exec(s.slice(i))
    if (n) { i += n[0].length; return Number(n[0]) }
    if (take('pi')) return Math.PI
    if (take('sqrt')) return Math.sqrt(primary())
    if (take('e')) return Math.E
    if (take('(')) { const v = sum(); if (take(')')) return v }
    i = s.length + 1 // not a number: skip to the end, so every loop stops and the check below fails
    return NaN
  }
  const power = (): number => { const b = primary(); return take('^') ? Math.pow(b, signed()) : b }
  const signed = (): number => (take('-') ? -signed() : take('+') ? signed() : power())
  const fail = () => { i = s.length + 1; return NaN }
  const implied = () => /^[(a-z]/.test(s.slice(i)) // 2pi, 2√3, 3(4)
  const product = (): number => {
    let v = signed()
    for (;;) {
      if (take('*')) v *= signed()
      else if (take('/')) {
        const by = signed()
        // "1/2√3" is half of √3 to one reader and 1/(2√3) on a school calculator, so it needs brackets or a *
        if (by === 0 || implied()) return fail()
        v /= by
      } else if (implied()) v *= power()
      else return v
    }
  }
  const sum = (): number => {
    let v = product()
    for (;;) {
      if (take('+')) v += product()
      else if (take('-')) v -= product()
      else return v
    }
  }
  const value = sum()
  return i === s.length && Number.isFinite(value) ? value : null
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

/**
 * UK financial year runs 6 April to 5 April.
 * Returns e.g. "2026-27" for dates between 6 April 2026 and 5 April 2026.
 */
export function getFinancialYear(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = date.getMonth() // 0-indexed
  const day = date.getDate()
  // UK FY starts 6 April
  if (month > 3 || (month === 3 && day >= 6)) {
    return `${year}-${(year + 1).toString().slice(-2)}`
  }
  return `${year - 1}-${year.toString().slice(-2)}`
}

/**
 * Personal Allowance for 2026/27, tapered by £1 for every £2 of income over
 * £100,000 (so it reaches zero at £125,140).
 */
/** Width of the 20% band, measured in TAXABLE income (income after allowances). */
export const UK_BASIC_BAND = 37_700
/**
 * Taxable income at which the 45% additional rate starts. This equals the
 * £125,140 gross threshold because the allowance is already fully tapered to
 * zero by that point, so gross and taxable coincide there.
 */
export const UK_ADDITIONAL_THRESHOLD = 125_140

export function ukPersonalAllowance(gross: number, base = 12_570): number {
  if (gross <= 100_000) return base
  return Math.max(0, base - Math.floor((gross - 100_000) / 2))
}

/**
 * UK income tax (England, Wales, NI) for 2026/27.
 *
 * The basic-rate band is a fixed WIDTH of taxable income (£37,700), not a fixed
 * upper limit of £50,270. When the Personal Allowance tapers away above
 * £100,000 the band moves down with it, so the 40% rate starts earlier in gross
 * terms. Computing the band as (£50,270 − reduced allowance) widens it and
 * understates the tax for every income over £100,000 — by up to £2,514 — and
 * hides the 60% effective marginal rate in the taper zone.
 *
 * Pass `pa` explicitly when the caller has already adjusted the allowance
 * (salary sacrifice, blind person's allowance, and so on).
 */
export function ukIncomeTax(gross: number, pa: number = ukPersonalAllowance(gross)): number {
  const taxable = Math.max(0, gross - pa)
  return (
    Math.min(taxable, UK_BASIC_BAND) * 0.20 +
    Math.max(0, Math.min(taxable, UK_ADDITIONAL_THRESHOLD) - UK_BASIC_BAND) * 0.40 +
    Math.max(0, taxable - UK_ADDITIONAL_THRESHOLD) * 0.45
  )
}

/**
 * Corporation Tax for FY2026 with marginal relief.
 *
 * 19% up to £50,000 and 25% from £250,000, with marginal relief tapering
 * between the two (standard fraction 3/200). Charging a flat 25% across the
 * whole £50k–£250k range overstates the bill by up to £3,000 — the range most
 * owner-managed companies actually sit in.
 */
export function ukCorporationTax(profit: number): number {
  if (profit <= 0) return 0
  if (profit <= 50_000) return profit * 0.19
  if (profit >= 250_000) return profit * 0.25
  return profit * 0.25 - (250_000 - profit) * (3 / 200)
}

/**
 * Dividend tax for 2026/27 (8.75/33.75/39.35 became 10.75/35.75/39.35 after
 * Budget 2025 raised the basic and higher rates by 2pp).
 *
 * Dividends are treated as the TOP slice of income, so the rate depends on how
 * much band room the rest of the income has already used. Applying the basic
 * 10.75% to the whole dividend — a shortcut several calculators took — badly
 * understates the bill for anyone drawing a realistic owner-manager dividend.
 * Band positions are measured in taxable income so the £100k allowance taper is
 * handled correctly. The £500 dividend allowance is taxed at 0% but still uses
 * up band room, which is why it is added to `usedBefore` rather than ignored.
 */
export function ukDividendTax(dividends: number, otherIncome: number, allowance = 500, scottish = false): number {
  const plain = dividendTaxWith(dividends, otherIncome, allowance, 0)
  // Up to 2026/27 the Personal Allowance is set against income in the way that cuts the whole bill most (ITA 2007
  // s25(2); s25(3A) ends this in 2027/28). Moving just enough of it to dividends to fill the basic band with other
  // income, at 20%, can win up to £78.75. It never wins for a Scottish taxpayer, who pays 42% on that income.
  const pa = ukPersonalAllowance(otherIncome + dividends)
  const taxed = dividends - Math.max(0, pa - otherIncome) - allowance
  const moved = Math.min(UK_BASIC_BAND - Math.max(0, otherIncome - pa), taxed, pa, otherIncome)
  if (scottish || moved <= 0) return plain
  return Math.min(plain, dividendTaxWith(dividends, otherIncome, allowance, moved) + moved * 0.2)
}

// Tax on the dividends alone, with `moved` of the Personal Allowance taken from other income and used on them
function dividendTaxWith(dividends: number, otherIncome: number, allowance: number, moved: number): number {
  if (dividends <= 0) return 0
  const pa = ukPersonalAllowance(otherIncome + dividends)
  const taxableOther = Math.max(0, otherIncome - pa) + moved
  const paLeftForDividends = Math.max(0, pa - otherIncome) + moved
  const dividendsAfterPA = Math.max(0, dividends - paLeftForDividends)
  const taxableDividends = Math.max(0, dividendsAfterPA - allowance)
  if (taxableDividends <= 0) return 0

  const usedBefore = taxableOther + Math.min(allowance, dividendsAfterPA)
  const basicRoom = Math.max(0, UK_BASIC_BAND - usedBefore)
  const higherRoom = Math.max(0, UK_ADDITIONAL_THRESHOLD - Math.max(usedBefore, UK_BASIC_BAND))

  const inBasic = Math.min(taxableDividends, basicRoom)
  const inHigher = Math.min(taxableDividends - inBasic, higherRoom)
  const inAdditional = Math.max(0, taxableDividends - inBasic - inHigher)
  return inBasic * 0.1075 + inHigher * 0.3575 + inAdditional * 0.3935
}

// Reads a typed amount: "£13,000", "13k" and, for money only, "1.2m". Not for lengths or runs, where "m" and "5k" mean something else.
export function typedNumber(value: string, money = true): number {
  const text = value.replace(/[£,\s]/g, '').toLowerCase()
  const n = parseFloat(text) || 0
  return /^[\d.]+k$/.test(text) ? n * 1_000 : money && /^[\d.]+m$/.test(text) ? n * 1_000_000 : n
}

/**
 * Years typed into a field, to the nearest month, so "2.5" is 30 months and not 2 years.
 * Text that is not a number gives NaN, like parseInt.
 */
export const yearsInput = (value: string): number => Math.round(parseFloat(value) * 12) / 12
