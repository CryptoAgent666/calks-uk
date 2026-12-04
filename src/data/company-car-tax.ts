/**
 * Company car benefit maths, shared by CompanyCarTaxCalculator.tsx and the company-car-tax page
 * copy, so every worked figure on the page is the calculator's own output.
 *
 * Appropriate percentages: ITEPA 2003 s.139 as in force for 2026-27 (legislation.gov.uk, checked
 * 3 December 2026) and Budget 2026 OOTLAR Annex A for 2027-28 to 2030-31 (2030-31 is announced for
 * Finance Bill 2026-27). Method: ITEPA s.121 (price + accessories, less capital contributions up to
 * £5,000 (s.132), times the percentage, less unavailable days (s.143), less payments for private
 * use (s.144)). Car fuel benefit: s.150 multiplier £29,200 for 2026-27 (SI 2025/1254), £30,200
 * announced for 2027-28 (Budget 2026 OOTLAR 2.6); nil if all private fuel is repaid by 6 July
 * (s.151); reduced for unavailable days (s.152). Employer Class 1A NI 15% (gov.uk rates and
 * thresholds for employers 2026 to 2027). Salary sacrifice: the taxable value is the higher of the
 * normal benefit and the relevant amount (salary given up, less s.132A capital contributions x the
 * percentage x the available share, less s.144 private-use payments: s.121A), except for cars at
 * 75 g/km or less (gov.uk salary sacrifice for employers).
 */
import { incomeTax, employeeNI, type TaxRegion } from './uk-paye'

export const TAX_YEARS = [
  { id: '2026-27', label: '2026/27 (current)', status: 'law' },
  { id: '2027-28', label: '2027/28', status: 'law' },
  { id: '2028-29', label: '2028/29', status: 'law' },
  { id: '2029-30', label: '2029/30', status: 'law' },
  { id: '2030-31', label: '2030/31', status: 'announced' },
] as const
export type TaxYearId = (typeof TAX_YEARS)[number]['id']
const yearIndex = (y: TaxYearId) => TAX_YEARS.findIndex((t) => t.id === y)

/** Zero-emission cars (0 g/km), by tax year. */
export const ZERO_EMISSION = [4, 5, 7, 9, 10]
/** 1 to 50 g/km: banded by electric range, by tax year. */
export const RANGE_BANDS = [
  { key: '130+', label: '130 miles or more', rates: [4, 5, 18, 19, 20] },
  { key: '70-129', label: '70 to 129 miles', rates: [7, 8, 18, 19, 20] },
  { key: '40-69', label: '40 to 69 miles', rates: [10, 11, 18, 19, 20] },
  { key: '30-39', label: '30 to 39 miles', rates: [14, 15, 18, 19, 20] },
  { key: 'under30', label: 'Under 30 miles', rates: [16, 17, 18, 19, 20] },
] as const
export type RangeKey = (typeof RANGE_BANDS)[number]['key']
/** 51 to 74 g/km, by tax year. */
export const LOW_CO2_ROWS = [
  { from: 51, to: 54, rates: [17, 18, 19, 20, 21] },
  { from: 55, to: 59, rates: [18, 19, 20, 21, 22] },
  { from: 60, to: 64, rates: [19, 20, 21, 22, 23] },
  { from: 65, to: 69, rates: [20, 21, 22, 23, 24] },
  { from: 70, to: 74, rates: [21, 21, 22, 23, 24] },
]
/** From 75 g/km: 21% plus 1 point per full 5 g/km above 75, plus this offset, up to the cap. */
export const ABOVE_75_OFFSET = [0, 0, 1, 2, 3]
export const MAX_PERCENT = [37, 37, 38, 39, 40]
export const DIESEL_SUPPLEMENT = 4

export const FUEL_MULTIPLIER: Partial<Record<TaxYearId, number>> = { '2026-27': 29_200, '2027-28': 30_200 }
export const CLASS_1A_RATE = 0.15
export const CAPITAL_CONTRIBUTION_CAP = 5_000
export const OPRA_EXEMPT_MAX_CO2 = 75

export type FuelType = 'petrol' | 'diesel' | 'diesel-nonrde2' | 'hybrid' | 'electric'

export function appropriatePercentage(co2In: number, fuel: FuelType, range: RangeKey, year: TaxYearId = '2026-27'): number {
  const y = Math.max(0, yearIndex(year))
  const co2 = Math.max(0, Math.floor(co2In))
  const cap = MAX_PERCENT[y]
  if (fuel === 'electric' || co2 === 0) return ZERO_EMISSION[y]
  if (co2 <= 50) {
    const band = RANGE_BANDS.find((b) => b.key === range) ?? RANGE_BANDS[RANGE_BANDS.length - 1]
    return band.rates[y]
  }
  // Diesel supplement for a car propelled solely by diesel that does not meet RDE2 (s.141)
  const supplement = fuel === 'diesel-nonrde2' ? DIESEL_SUPPLEMENT : 0
  const row = LOW_CO2_ROWS.find((r) => co2 >= r.from && co2 <= r.to)
  const base = row ? row.rates[y] : 21 + Math.floor((co2 - 75) / 5) + ABOVE_75_OFFSET[y]
  return Math.min(cap, base + supplement)
}

export interface CarInputs {
  listPrice: number
  accessories?: number
  capitalContribution?: number
  co2: number
  fuel: FuelType
  range?: RangeKey
  year?: TaxYearId
  /** Days the car is unavailable (only spells of 30 days or more, or before/after it is provided). */
  unavailableDays?: number
  /** Paid for private use as a condition of having the car, by 6 July after the tax year. */
  privateUsePayment?: number
  freeFuel?: boolean
  salary?: number
  region?: TaxRegion
  /** Annual salary given up for the car under salary sacrifice. */
  sacrifice?: number
}

export function companyCarTax(i: CarInputs) {
  const year = i.year ?? '2026-27'
  const daysInYear = year === '2027-28' ? 366 : 365 // 6 Apr 2027 to 5 Apr 2028 includes 29 Feb 2028
  const unavailable = Math.min(Math.max(0, i.unavailableDays ?? 0), daysInYear)
  const availableShare = (daysInYear - unavailable) / daysInYear
  const percent = appropriatePercentage(i.co2, i.fuel, i.range ?? 'under30', year)

  const capital = Math.min(Math.max(0, i.capitalContribution ?? 0), CAPITAL_CONTRIBUTION_CAP)
  const price = Math.max(0, i.listPrice + Math.max(0, i.accessories ?? 0) - capital)
  const beforeDays = price * (percent / 100)
  const provisional = beforeDays * availableShare
  const carBenefit = Math.max(0, provisional - Math.max(0, i.privateUsePayment ?? 0))

  const multiplier = FUEL_MULTIPLIER[year]
  const fuelAvailable = i.freeFuel && multiplier !== undefined && i.fuel !== 'electric' && i.co2 > 0
  const fuelBenefit = fuelAvailable ? multiplier! * (percent / 100) * availableShare : 0

  // Salary sacrifice (optional remuneration, ITEPA s.120A): higher of the normal benefit and the
  // relevant amount, unless <= 75 g/km. Relevant amount (s.121A): salary given up, less capital
  // contributions (s.132A: the capped contribution x the percentage x the available share) and less
  // payments for private use (s.144).
  const sacrifice = Math.max(0, i.sacrifice ?? 0)
  const opra = sacrifice > 0 && Math.floor(i.co2) > OPRA_EXEMPT_MAX_CO2 && i.fuel !== 'electric'
  const relevantAmount = Math.max(0, sacrifice - capital * (percent / 100) * availableShare - Math.max(0, i.privateUsePayment ?? 0))
  const taxableCar = opra ? Math.max(carBenefit, relevantAmount) : carBenefit
  const taxable = taxableCar + fuelBenefit

  const salary = Math.max(0, i.salary ?? 0)
  const region = i.region ?? 'ruk'
  const payAfterSacrifice = Math.max(0, salary - sacrifice)
  const taxOnCar = incomeTax(payAfterSacrifice + taxableCar, region) - incomeTax(payAfterSacrifice, region)
  const taxOnFuel = incomeTax(payAfterSacrifice + taxable, region) - incomeTax(payAfterSacrifice + taxableCar, region)
  const employeeTax = taxOnCar + taxOnFuel
  const employerNI = taxable * CLASS_1A_RATE

  // With a sacrifice: what the car costs in take-home pay (salary given up less tax and NI saved, plus tax on the benefit)
  let sacrificeNet = 0
  let taxSaved = 0
  let niSaved = 0
  if (sacrifice > 0) {
    taxSaved = incomeTax(salary, region) - incomeTax(payAfterSacrifice, region)
    niSaved = employeeNI(salary, 'annual') - employeeNI(payAfterSacrifice, 'annual')
    sacrificeNet = sacrifice - taxSaved - niSaved + employeeTax
  }

  return {
    year,
    percent,
    price,
    capital,
    beforeDays,
    carBenefit,
    fuelBenefit,
    fuelMultiplier: multiplier,
    opra,
    relevantAmount,
    taxableCar,
    taxable,
    taxOnCar,
    taxOnFuel,
    employeeTax,
    monthlyTax: employeeTax / 12,
    employerNI,
    taxSaved,
    niSaved,
    sacrificeNet,
    marginalOnCar: taxableCar > 0 ? taxOnCar / taxableCar : 0,
  }
}

/** Rows for the appropriate-percentage table on the page (2026/27 and the next years). */
export function percentageTableRows() {
  const rows: { label: string; rates: number[] }[] = [{ label: '0 g/km (fully electric)', rates: ZERO_EMISSION }]
  for (const b of RANGE_BANDS) rows.push({ label: `1-50 g/km, electric range ${b.label.toLowerCase()}`, rates: [...b.rates] })
  for (const r of LOW_CO2_ROWS) rows.push({ label: `${r.from}-${r.to} g/km`, rates: r.rates })
  for (let co2 = 75; co2 <= 160; co2 += 5) {
    const rates = TAX_YEARS.map((t) => appropriatePercentage(co2, 'petrol', 'under30', t.id))
    rows.push({ label: co2 === 160 ? '160 g/km and above' : `${co2}-${co2 + 4} g/km`, rates })
  }
  return rows
}
