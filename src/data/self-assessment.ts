/**
 * Self Assessment figures shared by the Self Assessment tax, late penalty and payments on
 * account calculators and by their page prose, so the three pages cannot disagree.
 * Change values here and nowhere else.
 *
 * Verified 3 December 2026:
 *  - gov.uk/self-assessment-tax-returns/penalties (guide updated 2 Dec 2026): an initial £100
 *    penalty; after 3 months £10 a day up to £900; after 6 months 5% of the tax due or £300,
 *    whichever is greater; after 12 months another 5% or £300. Late payment: 5% of the tax
 *    unpaid at 30 days, 6 months and 12 months, plus interest.
 *  - Finance Act 2009 Sch 55 (legislation.gov.uk): para 1(4) penalty date is the day after the
 *    filing date; para 4 daily penalty once the failure continues after the 3 months beginning
 *    with the penalty date, £10 a day for up to 90 days; paras 5 and 6 the 6- and 12-month
 *    penalties, and at 12 months 70% (deliberate) or 100% (deliberate and concealed) of the tax
 *    where information is withheld on purpose.
 *  - FA 2009 Sch 56: table item 1 covers the balancing payment under TMA s59B, with the penalty
 *    incurred after "the date falling 30 days after" 31 January, the penalty date being the day
 *    after (para 1(4)); para 3: 5%, then 5% more if unpaid after the 5 months and again after the
 *    11 months beginning with the penalty date. Payments on account (TMA s59A) are not in the
 *    table, so they attract interest but no late payment penalty. Para 10: penalties falling due
 *    after a request for time to pay, while HMRC's agreement is kept, are not charged.
 *  - HMRC interest rates (gov.uk/government/publications/rates-and-allowances-hmrc-interest-rates-
 *    for-late-and-early-payments, updated 6 Nov 2026): late payment interest is Bank Rate plus 4%
 *    from 6 April 2025 (plus 2.5% before); 8.00% from 24 November 2026. Table below copied from it.
 *  - gov.uk smart answer "Estimate your penalty for late Self Assessment tax returns and payments"
 *    (alphagov/smart-answers, self_assessment_penalties.rb): same amounts and interest table, used as
 *    a cross-check. It counts days rather than calendar months, so in a leap year its daily
 *    penalties start a day earlier than the statute's 3 months.
 *  - gov.uk/understand-self-assessment-bill/payments-on-account (updated 26 Nov 2026) and HMRC manual
 *    SALF303 (TMA s59A, SI 1996/1654 as amended): no payments on account if the relevant amount
 *    (income tax and Class 4 NI for the year less tax deducted at source) is under £1,000, or is
 *    under one fifth of the tax assessed, that is when more than 80% was deducted at source. Each
 *    payment is 50% of the relevant amount, due 31 January in the tax year and 31 July after it.
 *    Capital Gains Tax and student loan repayments are left out and paid with the balancing payment.
 *  - gov.uk/guidance/penalties-for-making-tax-digital-for-income-tax (updated 19 Nov 2026): the
 *    current penalties still apply to the 2025/26 return due 31 January 2027, even for people who
 *    joined Making Tax Digital on 6 April 2026. Points-based penalties start with the 2026/27 return
 *    for them, and from April 2027 for everyone who files a personal return.
 *  - HM Treasury "Timely payments in Income Tax Self Assessment" factsheet (28 Oct 2026): from April
 *    2029 payments on account become smaller, more regular in-year payments.
 *  - gov.uk/scottish-income-tax/2025-to-2026-tax-year; rates-and-allowances-national-insurance-
 *    contributions (Class 2 Small Profits Threshold £6,845 / £7,105, Class 2 £3.50 / £3.65 a week,
 *    Class 4 6% and 2% with limits £12,570 and £50,270 in both years).
 *  - SA110 Notes 2026 (HMRC tax calculation notes for 2025/26): the High Income Child Benefit Charge is
 *    part of the income tax used for payments on account (boxes A277, A328, A356); student loan
 *    repayments are not (A333, A334). Unearned income counts for a student loan only when it is over
 *    £2,000 in all (boxes K30 to K32, and CSLM16035).
 */
import { CHILD_BENEFIT_ELDEST, CHILD_BENEFIT_LAST_YEAR, CHILD_BENEFIT_OTHER, CHILD_BENEFIT_WEEKS, childBenefitChargePercent } from './child-benefit'
import { STUDENT_LOAN_PLANS, type PlanId } from './second-job'

// ---------------------------------------------------------------------------------------------
// Income tax and Class 4 NI (rUK bands frozen to April 2031, so 2025/26 and 2026/27 match)
// ---------------------------------------------------------------------------------------------

export const PERSONAL_ALLOWANCE = 12_570
export const PA_TAPER_START = 100_000
/** Basic rate band, on taxable income */
export const BASIC_BAND = 37_700
/** Taxable income above which the 45% additional rate (48% top rate in Scotland) applies */
export const ADDITIONAL_THRESHOLD = 125_140
export const CLASS4_LOWER = 12_570
export const CLASS4_UPPER = 50_270
export const CLASS4_MAIN_RATE = 0.06
export const CLASS4_ADDITIONAL_RATE = 0.02
/** Dividend allowance, both years: taxed at 0% but still uses band space */
export const DIVIDEND_ALLOWANCE = 500

const SCOTTISH_RATES = [0.19, 0.20, 0.21, 0.42, 0.45, 0.48]

export type SaYearId = '2025-26' | '2026-27'

export interface SaYear {
  id: SaYearId
  label: string
  nextLabel: string
  /** Online return and balancing payment deadline, which is also the first payment on account for next year */
  deadline: string
  deadlineIso: string
  paperDeadline: string
  /** Second payment on account towards next year */
  julyPayment: string
  /** The deadline a year later: next year's balancing payment */
  nextDeadline: string
  /** Scottish band widths on taxable income: starter, basic, intermediate, higher, advanced (top rate above) */
  scottishWidths: number[]
  smallProfitsThreshold: number
  class2Weekly: number
  /** Basic, higher, additional rate on dividends (gov.uk/tax-on-dividends), the same across the UK */
  dividendRates: [number, number, number]
  /** Student loan thresholds for the year; Infinity where a plan collects nothing yet */
  loanThresholds: Record<PlanId, number>
  /** Child Benefit for the whole year: the first child, and each other child */
  childBenefit: { first: number; other: number }
}

export const SA_YEARS: Record<SaYearId, SaYear> = {
  '2025-26': {
    id: '2025-26',
    label: '2025/26',
    nextLabel: '2026/27',
    deadline: '31 January 2027',
    deadlineIso: '2027-01-31',
    paperDeadline: '31 October 2026',
    julyPayment: '31 July 2027',
    nextDeadline: '31 January 2028',
    // £12,571 to £15,397 starter, to £27,491 basic, to £43,662 intermediate, to £75,000 higher
    scottishWidths: [2_827, 12_094, 16_171, 31_338, 62_710],
    smallProfitsThreshold: 6_845,
    class2Weekly: 3.50,
    dividendRates: [0.0875, 0.3375, 0.3935],
    // gov.uk/guidance/previous-annual-repayment-thresholds. Plan 5 repayments only began on 6 April 2026
    loanThresholds: { none: 0, plan1: 26_065, plan2: 28_470, plan4: 32_745, plan5: Infinity, postgrad: 21_000 },
    childBenefit: { first: CHILD_BENEFIT_LAST_YEAR.eldest * CHILD_BENEFIT_LAST_YEAR.weeks, other: CHILD_BENEFIT_LAST_YEAR.other * CHILD_BENEFIT_LAST_YEAR.weeks },
  },
  '2026-27': {
    id: '2026-27',
    label: '2026/27',
    nextLabel: '2027/28',
    deadline: '31 January 2028',
    deadlineIso: '2028-01-31',
    paperDeadline: '31 October 2027',
    julyPayment: '31 July 2028',
    nextDeadline: '31 January 2029',
    // £12,571 to £16,537 starter, to £29,526 basic, to £43,662 intermediate, to £75,000 higher
    scottishWidths: [3_967, 12_989, 14_136, 31_338, 62_710],
    smallProfitsThreshold: 7_105,
    class2Weekly: 3.65,
    dividendRates: [0.1075, 0.3575, 0.3935],
    loanThresholds: Object.fromEntries(Object.entries(STUDENT_LOAN_PLANS).map(([k, p]) => [k, p.threshold])) as Record<PlanId, number>,
    childBenefit: { first: CHILD_BENEFIT_ELDEST * CHILD_BENEFIT_WEEKS, other: CHILD_BENEFIT_OTHER * CHILD_BENEFIT_WEEKS },
  },
}

/** The return most people are filing this season (due 31 January 2027). */
export const DEFAULT_SA_YEAR: SaYearId = '2025-26'
export const SA_YEAR_IDS: SaYearId[] = ['2025-26', '2026-27']

export function personalAllowance(income: number): number {
  if (income <= PA_TAPER_START) return PERSONAL_ALLOWANCE
  return Math.max(0, PERSONAL_ALLOWANCE - Math.floor((income - PA_TAPER_START) / 2))
}

export function incomeTaxOnTaxable(taxable: number, scottish: boolean, year: SaYearId): number {
  const t = Math.max(0, taxable)
  if (!scottish) {
    return (
      Math.min(t, BASIC_BAND) * 0.20 +
      Math.min(Math.max(t - BASIC_BAND, 0), ADDITIONAL_THRESHOLD - BASIC_BAND) * 0.40 +
      Math.max(t - ADDITIONAL_THRESHOLD, 0) * 0.45
    )
  }
  let remaining = t
  let tax = 0
  const widths = SA_YEARS[year].scottishWidths
  SCOTTISH_RATES.forEach((rate, i) => {
    const inBand = i < widths.length ? Math.min(remaining, widths[i]) : remaining
    tax += inBand * rate
    remaining -= inBand
  })
  return tax
}

/**
 * Tax on taxable dividends (after any unused Personal Allowance) stacked on `taxableOther`. UK bands
 * apply to dividends for Scottish taxpayers too (gov.uk/scottish-income-tax).
 */
export function dividendTax(taxableOther: number, taxableDividends: number, year: SaYearId): number {
  const [basic, higher, additional] = SA_YEARS[year].dividendRates
  const used = taxableOther + Math.min(DIVIDEND_ALLOWANCE, taxableDividends)
  const charged = Math.max(0, taxableDividends - DIVIDEND_ALLOWANCE)
  const inBasic = Math.min(charged, Math.max(0, BASIC_BAND - used))
  const inHigher = Math.min(charged - inBasic, Math.max(0, ADDITIONAL_THRESHOLD - Math.max(used, BASIC_BAND)))
  return inBasic * basic + inHigher * higher + (charged - inBasic - inHigher) * additional
}

/** Rent, savings and dividends count for a student loan only when together they are over this (CSLM16035). Pensions always count (SI 2009/470 reg 29(5)) */
export const LOAN_UNEARNED_LIMIT = 2_000

/** Student loan repayment for the year on the income that counts, rounded down to whole pounds */
export const studentLoanDue = (income: number, plan: PlanId, year: SaYearId): number =>
  Math.floor(Math.max(0, income - SA_YEARS[year].loanThresholds[plan]) * STUDENT_LOAN_PLANS[plan].rate)

export function class4(profit: number): number {
  const p = Math.max(0, profit)
  return (
    Math.min(Math.max(p - CLASS4_LOWER, 0), CLASS4_UPPER - CLASS4_LOWER) * CLASS4_MAIN_RATE +
    Math.max(p - CLASS4_UPPER, 0) * CLASS4_ADDITIONAL_RATE
  )
}

// ---------------------------------------------------------------------------------------------
// Payments on account
// ---------------------------------------------------------------------------------------------

/** No payments on account if the relevant amount is below this */
export const POA_THRESHOLD = 1_000
/** ... or if more than this share of the tax was deducted at source */
export const POA_DEDUCTED_SHARE = 0.8

export interface PoaResult {
  /** Income tax and Class 4 NI for the year */
  assessed: number
  deducted: number
  /** assessed less tax deducted at source: what Self Assessment collects */
  relevant: number
  deductedShare: number
  belowThreshold: boolean
  mostlyDeducted: boolean
  required: boolean
  /** Each of the two payments */
  each: number
}

export function paymentsOnAccount(assessed: number, deducted: number): PoaResult {
  const a = Math.max(0, assessed)
  const d = Math.max(0, deducted)
  const relevant = Math.max(0, a - d)
  // compare in pence so 80% exactly is not lost to floating point; s59A: relevant/assessed "not less than" 1/5
  const relP = Math.round(relevant * 100)
  const assP = Math.round(a * 100)
  const belowThreshold = relP < POA_THRESHOLD * 100
  const mostlyDeducted = assP > 0 && relP * 5 < assP
  const required = assP > 0 && !belowThreshold && !mostlyDeducted
  return {
    assessed: a,
    deducted: d,
    relevant,
    deductedShare: a > 0 ? Math.min(d / a, 1) : 0,
    belowThreshold,
    mostlyDeducted,
    required,
    each: required ? relevant / 2 : 0,
  }
}

// ---------------------------------------------------------------------------------------------
// The whole Self Assessment bill for one year
// ---------------------------------------------------------------------------------------------

export interface SaBillInput {
  year: SaYearId
  /** Self-employed net profit */
  profit: number
  /** Salary or pension taxed through PAYE */
  otherIncome?: number
  /** Dividends outside an ISA or pension, before the £500 allowance */
  dividends?: number
  /** Income tax already deducted through PAYE */
  taxDeducted?: number
  /** Payments on account already made towards this year */
  poaPaid?: number
  scottish?: boolean
  /** Over State Pension age on 6 April of the year: no Class 4 (gov.uk/tax-national-insurance-after-state-pension-age) */
  overPensionAge?: boolean
  loanPlan?: PlanId
  /** Student loan already taken from pay by an employer */
  loanDeducted?: number
  /** Child Benefit received in the year, if this person has the higher income of a couple */
  childBenefit?: number
}

export interface SaBill {
  year: SaYear
  profit: number
  otherIncome: number
  dividends: number
  totalIncome: number
  personalAllowance: number
  taxable: number
  /** Income tax on everything except dividends */
  incomeTax: number
  dividendTax: number
  /** Personal Allowance taken from other income and set against dividends, because the whole bill is smaller that way */
  allowanceMoved: number
  class4: number
  /** High Income Child Benefit Charge: income tax, so it counts towards payments on account */
  childBenefitCharge: number
  /** Student loan repayment left after what the employer took. Not in totalTax or payments on account */
  studentLoan: number
  /** Income tax, dividend tax, Class 4 NI and any Child Benefit charge */
  totalTax: number
  taxDeducted: number
  /** Tax and student loan for the year collected through Self Assessment */
  bill: number
  poaPaid: number
  /** What is left for 31 January (negative: overpaid) */
  balancing: number
  poa: PoaResult
  /** Balancing payment plus first payment on account; an overpayment is used against the latter first */
  dueJanuary: number
  /** Overpayment left to refund after the January payment on account (gov.uk/self-assessment-tax-returns/getting-tax-refund) */
  refundLeft: number
  dueJuly: number
  /** Profit less all tax and student loan, only meaningful when profit is the only income */
  takeHome: number
  effectiveRate: number
  class2Voluntary: boolean
}

export function saBill(input: SaBillInput): SaBill {
  const year = SA_YEARS[input.year]
  const profit = Math.max(0, input.profit)
  const otherIncome = Math.max(0, input.otherIncome ?? 0)
  const taxDeducted = Math.max(0, input.taxDeducted ?? 0)
  const poaPaid = Math.max(0, input.poaPaid ?? 0)
  const dividends = Math.max(0, input.dividends ?? 0)
  const totalIncome = profit + otherIncome + dividends
  const pa = personalAllowance(totalIncome)
  const taxable = Math.max(0, totalIncome - pa)
  // Only up to 2026/27: from 2027/28 the allowance must go to profit and pay first (s25(3A), Finance Act 2026 s6(6)).
  // The allowance covers profit and pay first; dividends sit on top. It must be used in the way that cuts the whole bill
  // most (ITA 2007 s25(2)), so part of it moves to dividends when filling the basic-rate band with other income is cheaper
  const taxableOther = Math.max(0, profit + otherIncome - pa)
  const taxWith = (other: number) => [incomeTaxOnTaxable(other, !!input.scottish, input.year), dividendTax(other, taxable - other, input.year)]
  const filled = Math.min(BASIC_BAND, taxable - DIVIDEND_ALLOWANCE, profit + otherIncome)
  const canFill = filled > taxableOther
  const [incomeTax, divTax] = [taxWith(taxableOther), ...(canFill ? [taxWith(filled)] : [])].reduce((a, b) => (b[0] + b[1] < a[0] + a[1] ? b : a))
  const allowanceMoved = incomeTax > taxWith(taxableOther)[0] ? filled - taxableOther : 0
  const c4 = input.overPensionAge ? 0 : class4(profit)
  // 1% for every whole £200 over £60,000, on the benefit in whole pounds (ITEPA 2003 s681C)
  const childBenefitCharge = Math.floor((Math.floor(Math.max(0, input.childBenefit ?? 0)) * childBenefitChargePercent(totalIncome)) / 100)
  const loanIncome = profit + otherIncome + (dividends > LOAN_UNEARNED_LIMIT ? dividends : 0)
  const studentLoan = Math.max(0, studentLoanDue(loanIncome, input.loanPlan ?? 'none', input.year) - Math.max(0, input.loanDeducted ?? 0))
  const totalTax = incomeTax + divTax + c4 + childBenefitCharge
  const poa = paymentsOnAccount(totalTax, taxDeducted)
  const bill = Math.max(0, totalTax + studentLoan - taxDeducted)
  // PAYE above the year's tax is repaid through the return too, so it is not floored at zero here
  const balancing = totalTax + studentLoan - taxDeducted - poaPaid
  // to the penny, so an overpayment that exactly covers the payment on account leaves 0
  const january = Math.round((balancing + poa.each) * 100) / 100
  return {
    year,
    profit,
    otherIncome,
    dividends,
    totalIncome,
    personalAllowance: pa,
    taxable,
    incomeTax,
    dividendTax: divTax,
    allowanceMoved,
    class4: c4,
    childBenefitCharge,
    studentLoan,
    totalTax,
    taxDeducted,
    bill,
    poaPaid,
    balancing,
    poa,
    dueJanuary: Math.max(0, january),
    refundLeft: Math.max(0, -january),
    dueJuly: poa.each,
    takeHome: profit - totalTax - studentLoan,
    effectiveRate: totalIncome > 0 ? (totalTax / totalIncome) * 100 : 0,
    class2Voluntary: profit > 0 && profit < year.smallProfitsThreshold,
  }
}

// ---------------------------------------------------------------------------------------------
// Dates (UTC, plain ISO strings, no locale: the same output on the server and in the browser)
// ---------------------------------------------------------------------------------------------

const DAY_MS = 86_400_000
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const isoToUtc = (iso: string): number => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
export const utcToIso = (t: number): string => new Date(t).toISOString().slice(0, 10)
export const addDays = (iso: string, n: number): string => utcToIso(isoToUtc(iso) + n * DAY_MS)
/** Same day of the month n months on; the 1st of the month after if that month has no such day */
export const addMonths = (iso: string, n: number): string => {
  const [y, m, d] = iso.split('-').map(Number)
  const lastDay = new Date(Date.UTC(y, m + n, 0)).getUTCDate()
  return utcToIso(d > lastDay ? Date.UTC(y, m + n, 1) : Date.UTC(y, m - 1 + n, d))
}
export const daysBetween = (fromIso: string, toIso: string): number => Math.round((isoToUtc(toIso) - isoToUtc(fromIso)) / DAY_MS)
export const isValidIso = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(isoToUtc(s))
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

// ---------------------------------------------------------------------------------------------
// HMRC late payment interest
// ---------------------------------------------------------------------------------------------

/** Late payment interest on Income Tax, NICs and CGT: each rate runs from its date until the next. */
export const HMRC_LATE_INTEREST: { from: string; rate: number }[] = [
  { from: '2020-04-07', rate: 2.60 },
  { from: '2022-01-07', rate: 2.75 },
  { from: '2022-02-21', rate: 3.00 },
  { from: '2022-04-05', rate: 3.25 },
  { from: '2022-05-24', rate: 3.50 },
  { from: '2022-07-05', rate: 3.75 },
  { from: '2022-08-23', rate: 4.25 },
  { from: '2022-10-11', rate: 4.75 },
  { from: '2022-11-22', rate: 5.50 },
  { from: '2023-01-06', rate: 6.00 },
  { from: '2023-02-21', rate: 6.50 },
  { from: '2023-04-13', rate: 6.75 },
  { from: '2023-05-31', rate: 7.00 },
  { from: '2023-07-11', rate: 7.50 },
  { from: '2023-08-22', rate: 7.75 },
  { from: '2024-08-20', rate: 7.50 },
  { from: '2024-11-26', rate: 7.25 },
  { from: '2025-02-25', rate: 7.00 },
  { from: '2025-04-06', rate: 8.50 },
  { from: '2025-05-28', rate: 8.25 },
  { from: '2025-08-27', rate: 8.00 },
  { from: '2026-01-09', rate: 7.75 },
  { from: '2026-11-24', rate: 8.00 },
]
export const BANK_RATE = 4.0
export const LATE_INTEREST_MARGIN = 4
export const CURRENT_LATE_INTEREST = HMRC_LATE_INTEREST[HMRC_LATE_INTEREST.length - 1]

export interface InterestSegment { from: string; to: string; days: number; rate: number; interest: number }

/**
 * Simple daily interest on `amount` for each day from the due date up to the day before payment,
 * at the rate in force on that day (rate / 365). Dates after the last table entry use the current rate.
 */
export function lateInterest(amount: number, dueIso: string, paidIso: string): { total: number; days: number; segments: InterestSegment[] } {
  const total = { total: 0, days: 0, segments: [] as InterestSegment[] }
  if (!(amount > 0) || daysBetween(dueIso, paidIso) <= 0) return total
  HMRC_LATE_INTEREST.forEach((r, i) => {
    const next = HMRC_LATE_INTEREST[i + 1]?.from
    const start = isoToUtc(r.from) > isoToUtc(dueIso) ? r.from : dueIso
    const end = next && isoToUtc(next) < isoToUtc(paidIso) ? next : paidIso
    const days = daysBetween(start, end)
    if (days <= 0) return
    const interest = (amount * r.rate) / 100 * (days / 365)
    total.segments.push({ from: start, to: addDays(end, -1), days, rate: r.rate, interest })
    total.total += interest
    total.days += days
  })
  total.total = Math.round(total.total * 100) / 100
  return total
}

// ---------------------------------------------------------------------------------------------
// Statutory interest on late business payments. Not a Self Assessment figure: it sits here to share
// Bank Rate and the date helpers. Used by LatePenaltyCalculator.tsx and that page's tables.
// ---------------------------------------------------------------------------------------------

/**
 * Bank Rate on each 30 June and 31 December. The Late Payment of Commercial Debts (Rate of Interest)
 * (No. 3) Order 2002 (SI 2002/1675) art. 4 sets the rate at 8% over the Bank Rate on 30 June for
 * interest that starts to run from 1 July to 31 December, and on 31 December for interest that starts
 * from 1 January to 30 June. Rates from the Bank of England's Bank Rate history (checked 25 December
 * 2026: held at 4% on 17 December 2026). ADD A ROW EACH HALF-YEAR and move STATUTORY_LAST_START.
 */
export const STATUTORY_REFERENCE_RATES: { from: string; refDate: string; bankRate: number }[] = [
  { from: '2027-01-01', refDate: '2026-12-31', bankRate: 4.0 },
  { from: '2026-07-01', refDate: '2026-06-30', bankRate: 3.75 },
  { from: '2026-01-01', refDate: '2025-12-31', bankRate: 3.75 },
  { from: '2025-07-01', refDate: '2025-06-30', bankRate: 4.25 },
  { from: '2025-01-01', refDate: '2024-12-31', bankRate: 4.75 },
  { from: '2024-07-01', refDate: '2024-06-30', bankRate: 5.25 },
  { from: '2024-01-01', refDate: '2023-12-31', bankRate: 5.25 },
  { from: '2023-07-01', refDate: '2023-06-30', bankRate: 5.0 },
  { from: '2023-01-01', refDate: '2022-12-31', bankRate: 3.5 },
  { from: '2022-07-01', refDate: '2022-06-30', bankRate: 1.25 },
  { from: '2022-01-01', refDate: '2021-12-31', bankRate: 0.25 },
  { from: '2021-07-01', refDate: '2021-06-30', bankRate: 0.1 },
  { from: '2021-01-01', refDate: '2020-12-31', bankRate: 0.1 },
  { from: '2020-07-01', refDate: '2020-06-30', bankRate: 0.1 },
]
export const STATUTORY_UPLIFT = 8
/** Last interest start date the table covers; the next rate is fixed on this day. */
export const STATUTORY_LAST_START = '2027-06-30'

/** The reference rate for interest that starts to run on `startIso` (the day after payment was due). */
export const statutoryReference = (startIso: string) =>
  STATUTORY_REFERENCE_RATES.find((r) => isoToUtc(r.from) <= isoToUtc(startIso)) ?? STATUTORY_REFERENCE_RATES[STATUTORY_REFERENCE_RATES.length - 1]

/** Late Payment of Commercial Debts (Interest) Act 1998 s.5A(2) */
export const fixedCompensation = (debt: number): number => (debt < 1_000 ? 40 : debt < 10_000 ? 70 : 100)

/** Statutory rates by the date interest starts, newest first. */
export function statutoryRatesTableHtml(rows: number): string {
  return `<table><thead><tr><th>Interest starts from</th><th>Bank Rate used</th><th>Statutory rate</th></tr></thead><tbody>${STATUTORY_REFERENCE_RATES.slice(0, rows)
    .map((r) => `<tr><td>${fmtDate(r.from)}</td><td>${r.bankRate}% on ${fmtDate(r.refDate)}</td><td><strong>${r.bankRate + STATUTORY_UPLIFT}%</strong></td></tr>`)
    .join('')}</tbody></table>`
}

// ---------------------------------------------------------------------------------------------
// Late filing and late payment penalties (the regime for returns up to 2025/26)
// ---------------------------------------------------------------------------------------------

export const LATE_FILING_INITIAL = 100
export const LATE_FILING_DAILY = 10
export const LATE_FILING_DAILY_DAYS = 90
export const LATE_FILING_DAILY_MAX = LATE_FILING_DAILY * LATE_FILING_DAILY_DAYS
export const TAX_GEARED_RATE = 0.05
export const TAX_GEARED_MIN = 300
export const LATE_PAYMENT_RATE = 0.05

export interface ReturnYear { id: string; label: string; onlineDeadline: string; paperDeadline: string }

/** Returns the penalty calculator covers. All use the Finance Act 2009 penalties described above. */
export const PENALTY_RETURN_YEARS: ReturnYear[] = [
  { id: '2025-26', label: '2025/26', onlineDeadline: '2027-01-31', paperDeadline: '2026-10-31' },
  { id: '2024-25', label: '2024/25', onlineDeadline: '2026-01-31', paperDeadline: '2025-10-31' },
  { id: '2023-24', label: '2023/24', onlineDeadline: '2025-01-31', paperDeadline: '2024-10-31' },
  { id: '2022-23', label: '2022/23', onlineDeadline: '2024-01-31', paperDeadline: '2023-10-31' },
]

export const taxGeared = (tax: number): number => Math.max(TAX_GEARED_RATE * Math.max(0, tax), TAX_GEARED_MIN)

/** Dates on which each late filing penalty starts, for a return due on `deadlineIso`. */
export function filingMilestones(deadlineIso: string) {
  const penaltyDate = addDays(deadlineIso, 1)
  const dailyFrom = addMonths(penaltyDate, 3)
  return {
    initial: penaltyDate,
    dailyFrom,
    dailyLast: addDays(dailyFrom, LATE_FILING_DAILY_DAYS - 1),
    sixMonths: addMonths(penaltyDate, 6),
    twelveMonths: addMonths(penaltyDate, 12),
  }
}

/** Dates from which each 5% late payment penalty applies to a balancing payment due on `dueIso`. */
export function paymentMilestones(dueIso: string) {
  const penaltyDate = addDays(dueIso, 31)
  return { first: penaltyDate, second: addMonths(penaltyDate, 5), third: addMonths(penaltyDate, 11) }
}

export interface PenaltyInput {
  yearId: string
  paper: boolean
  /** Date the return was (or will be) sent */
  filedIso: string
  /** Date the tax was (or will be) paid in full */
  paidIso: string
  /** Tax for the year after tax deducted at source (PAYE), before payments on account */
  taxDue: number
  /** Payments on account already made towards the year */
  poaPaid?: number
  /** Deadline in HMRC's letter when the notice to file came late: 3 months from its date (TMA s8(1F), (1G)) */
  laterDeadline?: string
  /** Registered by 5 October but notice given after 31 October: the tax is due on that later date too (TMA s59B(3)) */
  laterPayment?: boolean
}

export function estimatePenalties(input: PenaltyInput) {
  const y = PENALTY_RETURN_YEARS.find((r) => r.id === input.yearId) ?? PENALTY_RETURN_YEARS[0]
  // CH62140: the 6- and 12-month filing penalties are 5% of the net liability for the year after tax
  // deducted at source, "not reduced by any amount that has been paid towards that liability", so
  // payments on account do not reduce them. Late payment penalties and interest fall on the balancing
  // payment, which is what is left after payments on account.
  const tax = Math.max(0, input.taxDue)
  const poaPaid = Math.max(0, input.poaPaid ?? 0)
  const balancing = Math.max(0, tax - poaPaid)
  const usual = input.paper ? y.paperDeadline : y.onlineDeadline
  const later = input.laterDeadline && isValidIso(input.laterDeadline) && isoToUtc(input.laterDeadline) > isoToUtc(usual) ? input.laterDeadline : null
  const filingDeadline = later ?? usual
  const paymentDue = later && input.laterPayment && isoToUtc(later) > isoToUtc(y.onlineDeadline) ? later : y.onlineDeadline
  const fm = filingMilestones(filingDeadline)
  const pm = paymentMilestones(paymentDue)
  const after = (date: string, milestone: string) => isoToUtc(date) >= isoToUtc(milestone)

  const initial = after(input.filedIso, fm.initial) ? LATE_FILING_INITIAL : 0
  const dailyDays = after(input.filedIso, fm.dailyFrom) ? Math.min(LATE_FILING_DAILY_DAYS, daysBetween(fm.dailyFrom, input.filedIso) + 1) : 0
  const daily = dailyDays * LATE_FILING_DAILY
  const sixMonths = after(input.filedIso, fm.sixMonths) ? taxGeared(tax) : 0
  const twelveMonths = after(input.filedIso, fm.twelveMonths) ? taxGeared(tax) : 0
  const filingTotal = initial + daily + sixMonths + twelveMonths

  const owes = balancing > 0
  const pay1 = owes && after(input.paidIso, pm.first) ? balancing * LATE_PAYMENT_RATE : 0
  const pay2 = owes && after(input.paidIso, pm.second) ? balancing * LATE_PAYMENT_RATE : 0
  const pay3 = owes && after(input.paidIso, pm.third) ? balancing * LATE_PAYMENT_RATE : 0
  const paymentTotal = pay1 + pay2 + pay3
  const interest = lateInterest(balancing, paymentDue, input.paidIso)

  const extra = filingTotal + paymentTotal + interest.total
  return {
    year: y,
    filingDeadline,
    paymentDue,
    filingMilestones: fm,
    paymentMilestones: pm,
    filingDaysLate: Math.max(0, daysBetween(filingDeadline, input.filedIso)),
    paymentDaysLate: Math.max(0, daysBetween(paymentDue, input.paidIso)),
    tax, poaPaid, balancing,
    initial, dailyDays, daily, sixMonths, twelveMonths, filingTotal,
    pay1, pay2, pay3, paymentTotal,
    interest,
    extra,
    totalToPay: balancing + extra,
  }
}

// Making Tax Digital for Income Tax penalties (from the 2026/27 return for people in MTD from 6 April 2026)
export const MTD_POINTS_THRESHOLD = 4
export const MTD_POINTS_THRESHOLD_OUTSIDE_MTD = 2
export const MTD_SUBMISSION_PENALTY = 200
export const MTD_LATE_PAYMENT = { '2026/27': 3, '2027/28': 4 }
export const MTD_LATE_PAYMENT_ANNUAL = 10

export const gbp = (n: number, dp = 2): string =>
  `£${n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp })}`
export const gbp0 = (n: number): string => `£${Math.round(n).toLocaleString('en-GB')}`

// ---------------------------------------------------------------------------------------------
// Page tables, generated from the same rules as the calculators
// ---------------------------------------------------------------------------------------------

/** Penalty dates for a return and balancing payment due on 31 January (`deadlineIso`). */
export function penaltyTimelineTableHtml(deadlineIso: string): string {
  const fm = filingMilestones(deadlineIso)
  const pm = paymentMilestones(deadlineIso)
  const rows: [string, string, string][] = [
    [fm.initial, `£${LATE_FILING_INITIAL}, even if no tax is owed`, ''],
    [pm.first, '', '5% of the tax still unpaid'],
    [fm.dailyFrom, `£${LATE_FILING_DAILY} a day for up to ${LATE_FILING_DAILY_DAYS} days (£${LATE_FILING_DAILY_MAX} by ${fmtDate(fm.dailyLast)})`, ''],
    [fm.sixMonths, `5% of the tax due or £${TAX_GEARED_MIN}, whichever is more`, ''],
    [pm.second, '', 'A further 5% of the tax still unpaid'],
    [fm.twelveMonths, `Another 5% or £${TAX_GEARED_MIN} (70% or 100% of the tax if information is withheld deliberately)`, ''],
    [pm.third, '', 'A further 5% of the tax still unpaid'],
  ]
  return `<table><thead><tr><th>From</th><th>Return not yet sent</th><th>Tax not yet paid</th></tr></thead><tbody>${rows
    .map(([d, f, p]) => `<tr><td>${fmtDate(d)}</td><td>${f || '–'}</td><td>${p || '–'}</td></tr>`)
    .join('')}<tr><td>${fmtDate(addDays(deadlineIso, 1))} onwards</td><td>–</td><td>Late payment interest every day, now ${CURRENT_LATE_INTEREST.rate.toFixed(2)}% a year</td></tr></tbody></table>`
}

/** HMRC late payment interest changes from `fromIso` onwards, newest first. */
export function interestHistoryTableHtml(fromIso: string): string {
  const rows = HMRC_LATE_INTEREST.filter((r) => isoToUtc(r.from) >= isoToUtc(fromIso)).reverse()
  return `<table><thead><tr><th>From</th><th>Late payment interest</th></tr></thead><tbody>${rows
    .map((r) => `<tr><td>${fmtDate(r.from)}</td><td>${r.rate.toFixed(2)}%</td></tr>`)
    .join('')}</tbody></table>`
}

/** What falls due on each date for a Self Assessment year with payments on account. */
export function poaDatesTableHtml(yearId: SaYearId): string {
  const y = SA_YEARS[yearId]
  return `<table><thead><tr><th>Date</th><th>What you pay</th></tr></thead><tbody>` +
    `<tr><td>${y.deadline}</td><td>Balancing payment for ${y.label} (its tax less any payments on account already made), plus the first payment on account for ${y.nextLabel}</td></tr>` +
    `<tr><td>${y.julyPayment}</td><td>Second payment on account for ${y.nextLabel}</td></tr>` +
    `<tr><td>${y.nextDeadline}</td><td>Balancing payment for ${y.nextLabel}, plus the first payment on account for the year after</td></tr>` +
    `<tr><td colspan="2">No payments on account if the Self Assessment tax for the year is under £${POA_THRESHOLD.toLocaleString('en-GB')}, or more than ${POA_DEDUCTED_SHARE * 100}% of the tax was deducted at source. Each one is half of the year's income tax and Class 4 NI after tax deducted at source; Capital Gains Tax and student loan repayments are left out.</td></tr>` +
    `</tbody></table>`
}
