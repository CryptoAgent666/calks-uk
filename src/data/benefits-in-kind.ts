/**
 * Benefits in kind maths for 2026/27, shared by BenefitsInKindCalculator.tsx and the
 * benefits-in-kind page copy (calculator-content.ts, faqs.ts), so every worked figure on the page is
 * the calculator's own output.
 *
 * Income tax on the benefits is marginal: tax on salary plus benefits less tax on salary alone,
 * with the Personal Allowance tapered on the total (uk-paye.ts). That catches benefits that cross
 * the higher-rate threshold or land in the £100,000 to £125,140 taper, and Scottish bands.
 *
 * Values (all checked 4 December 2026):
 * - Company car and car fuel: company-car-tax.ts (ITEPA s.121, s.139, s.150; fuel £29,200,
 *   SI 2025/1254).
 * - Van £4,170 and van fuel £798 from 2026-27 (SI 2025/1254); zero-emission van nil from 2021-22
 *   (ITEPA s.155(1B)(aa)) and no van fuel charge on it (s.160(1)(c)); nil if the restricted private
 *   use condition is met (s.155(1A)).
 * - Cheap loans: official rate 3.75% from 6 April 2026 (gov.uk "Beneficial loan arrangements: HMRC
 *   official rates", updated 6 March 2026); cash equivalent = interest at the official rate less
 *   interest paid (s.175(3)); no charge while all such loans stay at £10,000 or less (s.180).
 * - Living accommodation: rental value (annual value, or rent paid by the provider if higher) less
 *   rent paid by the employee (s.105); if it cost more than £75,000, plus (cost - £75,000) x the
 *   official rate on 6 April, less rent paid above the rental value (s.106). Market value on the day
 *   the employee moved in replaces the cost only if the actual cost with improvements is over £75,000
 *   and the employer had owned the property for 6 years by then (s.107(1)); the page tells people to
 *   enter that value, so accommodationBenefit() takes the figure as given.
 * - Medical insurance and other benefits: cost to the employer (gov.uk expenses and benefits:
 *   medical treatment, work out the value).
 * - Trivial benefits £50 (£300 a year for directors of close companies), annual events £150 a head,
 *   long service awards £50 per year of service after 20 years (gov.uk expenses and benefits guides).
 * - Employer Class 1A NI 15% (gov.uk rates and thresholds for employers 2026 to 2027).
 */
import {
  incomeTax,
  personalAllowance,
  PERSONAL_ALLOWANCE,
  TAPER_START,
  TAPER_END,
  RUK_BANDS,
  SCOTTISH_BANDS,
  type TaxRegion,
} from './uk-paye'
import { companyCarTax, CLASS_1A_RATE, FUEL_MULTIPLIER, type FuelType, type RangeKey } from './company-car-tax'

export { CLASS_1A_RATE }
/** Official rate of interest from 6 April 2026, in percent. */
export const OFFICIAL_RATE_PCT = 3.75
/** Official rate for 2023-24 and 2024-25 (2.25%), quoted as history. */
export const OFFICIAL_RATE_2024_PCT = 2.25
export const LOAN_THRESHOLD = 10_000
export const ACCOMMODATION_COST_THRESHOLD = 75_000
export const VAN_BENEFIT = 4_170
export const VAN_FUEL_BENEFIT = 798
export const CAR_FUEL_MULTIPLIER = FUEL_MULTIPLIER['2026-27']!
export const TRIVIAL_BENEFIT_LIMIT = 50
export const TRIVIAL_DIRECTOR_CAP = 300
export const STAFF_EVENT_LIMIT = 150
export const LONG_SERVICE_PER_YEAR = 50
export const LONG_SERVICE_MIN_YEARS = 20
export const HOMEWORKING_WEEKLY = 6

const pennies = (n: number) => Math.round(n * 100) / 100

export type VanType = 'none' | 'van' | 'zero'

export interface CarDetails {
  listPrice: number
  co2: number
  fuel: FuelType
  range?: RangeKey
  freeFuel?: boolean
}

export interface BikInputs {
  /** Salary and other taxable pay, before the benefits. */
  salary: number
  region?: TaxRegion
  /** Work the car out from its price and CO2. */
  car?: CarDetails | null
  /** Or take the car and car fuel benefit from a P11D or payslip. */
  carValue?: number
  carFuelValue?: number
  van?: VanType
  vanFuel?: boolean
  medical?: number
  /** Cheap or interest-free loans: balance outstanding (average over the year) and the rate you pay, in percent. */
  loanBalance?: number
  loanRatePaid?: number
  /** Annual value, or the rent your employer pays if higher. */
  accommodationValue?: number
  /** What the property cost your employer, with improvements (only if it owns it). */
  accommodationCost?: number
  /** Rent you pay for it in the year. */
  accommodationRent?: number
  gym?: number
  phone?: number
  other?: number
}

/** Taxable value of a cheap or interest-free loan for a full tax year. */
export function loanBenefit(balance: number, ratePaidPct = 0): number {
  const b = Math.max(0, balance)
  if (b <= LOAN_THRESHOLD) return 0
  const gap = Math.max(0, OFFICIAL_RATE_PCT - Math.max(0, ratePaidPct))
  return pennies((b * gap) / 100)
}

/** Taxable value of living accommodation for a full tax year. */
export function accommodationBenefit(annualValue: number, cost = 0, rentPaid = 0) {
  const rental = Math.max(0, annualValue)
  const additional = cost > ACCOMMODATION_COST_THRESHOLD ? pennies(((cost - ACCOMMODATION_COST_THRESHOLD) * OFFICIAL_RATE_PCT) / 100) : 0
  // Rent paid comes off the basic charge first, then any excess off the additional charge
  const total = Math.max(0, rental + additional - Math.max(0, rentPaid))
  return { rental, additional, total: pennies(total) }
}

export interface TaxSlice {
  amount: number
  rate: number
  tax: number
  /** The slice sits in the £100,000 to £125,140 Personal Allowance taper. */
  taper: boolean
}

/**
 * How `extra` income on top of `salary` is taxed, cut where the marginal rate changes: band edges
 * (which move down as the allowance tapers), £100,000 and £125,140. Each slice's tax is the
 * difference in incomeTax(), so the slices add up to the exact total.
 */
export function taxSlices(salary: number, extra: number, region: TaxRegion = 'ruk'): TaxSlice[] {
  const from = Math.max(0, salary)
  const to = from + Math.max(0, extra)
  if (to <= from) return []
  const edges = [0]
  for (const b of region === 'scotland' ? SCOTTISH_BANDS : RUK_BANDS) if (b.width !== Infinity) edges.push(edges[edges.length - 1] + b.width)
  const points = new Set<number>([TAPER_START, TAPER_END])
  for (const e of edges) {
    if (PERSONAL_ALLOWANCE + e <= TAPER_START) points.add(PERSONAL_ALLOWANCE + e)
    // In the taper, taxable income = 1.5 x income - (allowance + £50,000)
    const inTaper = (e + PERSONAL_ALLOWANCE + TAPER_START / 2) / 1.5
    if (inTaper > TAPER_START && inTaper < TAPER_END) points.add(inTaper)
    if (e >= TAPER_END) points.add(e)
  }
  const cuts = [from, ...[...points].filter((p) => p > from && p < to).sort((a, b) => a - b), to]
  const slices: TaxSlice[] = []
  for (let k = 0; k < cuts.length - 1; k++) {
    const a = cuts[k]
    const b = cuts[k + 1]
    const tax = incomeTax(b, region) - incomeTax(a, region)
    const rate = tax / (b - a)
    const taper = (a + b) / 2 > TAPER_START && (a + b) / 2 < TAPER_END
    const prev = slices[slices.length - 1]
    if (prev && Math.abs(prev.rate - rate) < 0.001 && prev.taper === taper) {
      prev.amount += b - a
      prev.tax += tax
      prev.rate = prev.tax / prev.amount
    } else slices.push({ amount: b - a, rate, tax, taper })
  }
  return slices
}

export interface BikItem {
  id: string
  label: string
  value: number
}

export function benefitsInKind(i: BikInputs) {
  const salary = Math.max(0, i.salary)
  const region = i.region ?? 'ruk'
  const items: BikItem[] = []
  const add = (id: string, label: string, value: number | undefined) => {
    const v = pennies(Math.max(0, value ?? 0))
    if (v > 0) items.push({ id, label, value: v })
  }

  let carPercent: number | null = null
  if (i.car && i.car.listPrice > 0) {
    const c = companyCarTax({ ...i.car, salary: 0 })
    carPercent = c.percent
    add('car', `Company car (${c.percent}% of the list price)`, c.carBenefit)
    add('carFuel', `Car fuel (${c.percent}% of ${'£' + CAR_FUEL_MULTIPLIER.toLocaleString('en-GB')})`, c.fuelBenefit)
  } else {
    add('car', 'Company car', i.carValue)
    add('carFuel', 'Car fuel', i.carFuelValue)
  }
  if (i.van === 'van') {
    add('van', 'Company van', VAN_BENEFIT)
    if (i.vanFuel) add('vanFuel', 'Van fuel', VAN_FUEL_BENEFIT)
  }
  add('medical', 'Private medical insurance', i.medical)
  const loanBal = Math.max(0, i.loanBalance ?? 0)
  const loan = loanBenefit(loanBal, i.loanRatePaid ?? 0)
  add('loan', `Cheap or interest-free loan (${OFFICIAL_RATE_PCT}% official rate)`, loan)
  const accom = accommodationBenefit(i.accommodationValue ?? 0, i.accommodationCost ?? 0, i.accommodationRent ?? 0)
  add('accommodation', 'Living accommodation', accom.total)
  add('gym', 'Gym membership', i.gym)
  add('phone', 'Second mobile phone', i.phone)
  add('other', 'Other benefits', i.other)

  const total = pennies(items.reduce((s, x) => s + x.value, 0))
  const income = salary + total
  const taxBefore = incomeTax(salary, region)
  const taxAfter = incomeTax(income, region)
  const tax = taxAfter - taxBefore
  const allowanceBefore = personalAllowance(salary)
  const allowanceAfter = personalAllowance(income)
  const slices = taxSlices(salary, total, region)

  return {
    salary,
    region,
    items,
    total,
    income,
    tax,
    taxBefore,
    taxAfter,
    monthlyTax: tax / 12,
    employerNI: total * CLASS_1A_RATE,
    averageRate: total > 0 ? tax / total : 0,
    slices,
    allowanceBefore,
    allowanceAfter,
    allowanceLost: allowanceBefore - allowanceAfter,
    carPercent,
    loanBalance: loanBal,
    loanExempt: loanBal > 0 && loanBal <= LOAN_THRESHOLD,
    accommodation: accom,
  }
}

export type BikResult = ReturnType<typeof benefitsInKind>

/** Rate as a percentage for display: 40%, 60%, 67.5%. */
export const ratePct = (r: number) => `${(Math.round(r * 1000) / 10).toString()}%`

// ---------------------------------------------------------------- page examples
/** £34,000 petrol car at 95 g/km (25%, £8,500) plus £1,500 of medical cover: £10,000 of benefits. */
export const EX_CAR: CarDetails = { listPrice: 34_000, co2: 95, fuel: 'petrol' }
export const EX_MEDICAL = 1_500
/** Lands in the taper: £95,000 salary. */
export const BIK_TAPER = benefitsInKind({ salary: 95_000, car: EX_CAR, medical: EX_MEDICAL })
/** Crosses the higher-rate threshold: £48,000 salary. */
export const BIK_CROSS = benefitsInKind({ salary: 48_000, car: EX_CAR, medical: EX_MEDICAL })
export const BIK_CROSS_SCOT = benefitsInKind({ salary: 48_000, car: EX_CAR, medical: EX_MEDICAL, region: 'scotland' })
export const BIK_TAPER_SCOT = benefitsInKind({ salary: 95_000, car: EX_CAR, medical: EX_MEDICAL, region: 'scotland' })
/** £10,000 of benefits wholly inside the taper. */
export const BIK_110K = benefitsInKind({ salary: 110_000, other: 10_000 })
export const BIK_150K = benefitsInKind({ salary: 150_000, other: 10_000 })
/** Basic-rate medical cover. */
export const BIK_MEDICAL_30K = benefitsInKind({ salary: 30_000, medical: 1_200 })
/** £20,000 interest-free loan, and £9,000 (exempt). */
export const BIK_LOAN = benefitsInKind({ salary: 45_000, loanBalance: 20_000 })
export const BIK_LOAN_HIGHER = benefitsInKind({ salary: 60_000, loanBalance: 20_000 })
export const BIK_LOAN_SMALL = benefitsInKind({ salary: 45_000, loanBalance: 9_000 })
/** A flat owned by the employer: annual value £1,500, cost £275,000, salary £60,000. */
export const BIK_ACCOM = benefitsInKind({ salary: 60_000, accommodationValue: 1_500, accommodationCost: 275_000 })
/** Van with free fuel, £35,000 salary. */
export const BIK_VAN = benefitsInKind({ salary: 35_000, van: 'van', vanFuel: true })

export const BIK_TABLE_SALARIES = [30_000, 45_000, 48_000, 60_000, 95_000, 110_000, 150_000]
const gbp0 = (n: number) => '£' + Math.round(n).toLocaleString('en-GB')

/** Tax on £10,000 of benefits at a range of salaries, rest of the UK and Scotland. */
export function bikSalaryTableHtml(benefit = 10_000): string {
  const rows = BIK_TABLE_SALARIES.map((salary) => {
    const r = benefitsInKind({ salary, other: benefit })
    const s = benefitsInKind({ salary, other: benefit, region: 'scotland' })
    return `<tr><td>${gbp0(salary)}</td><td>${gbp0(r.tax)}</td><td>${ratePct(r.averageRate)}</td><td>${gbp0(s.tax)}</td><td>${ratePct(s.averageRate)}</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Salary</th><th>Tax on ${gbp0(benefit)} of benefits (England, Wales, NI)</th><th>Average rate</th><th>Tax in Scotland</th><th>Average rate</th></tr></thead><tbody>${rows}</tbody></table>`
}

/** What everyday benefits cost at common salaries: health insurance, a gym and a rented home. */
export function bikCommonTableHtml(): string {
  const benefits: [string, Omit<BikInputs, 'salary'>][] = [
    [`Health insurance, ${gbp0(1_200)} a year`, { medical: 1_200 }],
    [`Gym membership, ${gbp0(600)} a year`, { gym: 600 }],
    [`Home your employer rents for ${gbp0(1_000)} a month`, { accommodationValue: 12_000 }],
  ]
  const cols: [string, number, TaxRegion][] = [
    [`${gbp0(30_000)} salary`, 30_000, 'ruk'],
    [`${gbp0(60_000)} salary`, 60_000, 'ruk'],
    [`${gbp0(110_000)} salary`, 110_000, 'ruk'],
    [`${gbp0(30_000)}, Scotland`, 30_000, 'scotland'],
    [`${gbp0(60_000)}, Scotland`, 60_000, 'scotland'],
  ]
  const rows = benefits
    .map(([label, b]) => `<tr><td>${label}</td>${cols.map(([, salary, region]) => `<td>${gbp0(benefitsInKind({ ...b, salary, region }).tax)}</td>`).join('')}<td>${gbp0(benefitsInKind({ ...b, salary: 30_000 }).employerNI)}</td></tr>`)
    .join('')
  return `<table><thead><tr><th>Benefit</th>${cols.map(([h]) => `<th>${h}</th>`).join('')}<th>Employer NI</th></tr></thead><tbody>${rows}</tbody></table>`
}

/** The 2026/27 values and limits, for the page's rate table. */
export function bikRateTableHtml(): string {
  const rows: [string, string][] = [
    ['Company car', 'List price x 4% (electric) up to 37%, set by CO2 emissions'],
    ['Car fuel for private use', `${gbp0(CAR_FUEL_MULTIPLIER)} x the car's percentage`],
    ['Company van', `${gbp0(VAN_BENEFIT)} a year; ${gbp0(0)} for a zero-emission van`],
    ['Van fuel for private use', `${gbp0(VAN_FUEL_BENEFIT)} a year`],
    ['Private medical insurance', 'What it costs your employer'],
    ['Cheap or interest-free loan', `Interest at the ${OFFICIAL_RATE_PCT}% official rate, less interest you pay; nil while all such loans stay at ${gbp0(LOAN_THRESHOLD)} or less`],
    ['Living accommodation', `Annual value, or rent your employer pays if higher, plus ${OFFICIAL_RATE_PCT}% of the cost above ${gbp0(ACCOMMODATION_COST_THRESHOLD)}`],
    ['Trivial benefits', `Tax free up to ${gbp0(TRIVIAL_BENEFIT_LIMIT)} each; directors of close companies capped at ${gbp0(TRIVIAL_DIRECTOR_CAP)} a year`],
    ['Annual party or event', `Tax free up to ${gbp0(STAFF_EVENT_LIMIT)} a head a year`],
    ['Employer Class 1A NI', `${Math.round(CLASS_1A_RATE * 100)}% of the taxable value; employees pay no NI on it`],
  ]
  return `<table><thead><tr><th>Benefit</th><th>Taxable value 2026/27</th></tr></thead><tbody>${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>`
}
