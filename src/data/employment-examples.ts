/**
 * Worked examples and tables for the holiday entitlement, bonus tax, company car tax and paternity
 * pay pages. Every figure is the output of the same functions the calculators run, so the copy in
 * calculator-content.ts and faqs.ts cannot drift from the tools. Change an input here and the prose
 * that quotes it changes with it.
 */
import { fmtGBP } from './tax-trap'
import { bonusTax } from './bonus-tax'
import { companyCarTax, percentageTableRows, TAX_YEARS as CAR_YEARS } from './company-car-tax'
import {
  regularEntitlement,
  leaveYearShare,
  starterEntitlement,
  leaverBalance,
  irregularAccrual,
  rolledUpHolidayPay,
  entitlementTableRows,
} from './holiday-entitlement'
import {
  paternityPay,
  averageWeeklyEarnings,
  paternityDates,
  SPP_RATE,
  LOWER_EARNINGS_LIMIT,
  SPP_RATE_2027,
  LOWER_EARNINGS_LIMIT_2027,
  RECOVERY_STANDARD,
  RECOVERY_SMALL,
  SMALL_EMPLOYER_NI_LIMIT,
  AWE_SHARE,
} from './paternity-pay'
import { NMW_RATES } from './minimum-wage'

export { fmtGBP }

/** Days or hours to at most `dp` decimal places, trailing zeros dropped (16.8, 8.47, 28). */
export const fmtN = (n: number, dp = 2) => (Math.round(n * 10 ** dp) / 10 ** dp).toLocaleString('en-GB', { maximumFractionDigits: dp })
/** '2026-11-29' -> '29 November 2026' */
export const longDate = (iso: string) =>
  new Date(Date.parse(iso)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const pct1 = (x: number) => `${(x * 100).toFixed(1).replace(/\.0$/, '')}%`

// ---------------------------------------------------------------- holiday entitlement
export const HOL_FULL = regularEntitlement(5, 37.5)
export const HOL_3DAY = regularEntitlement(3, 22.5)
export const HOL_4DAY = regularEntitlement(4, 30)
export const HOL_6DAY = regularEntitlement(6, 45)

/** 3 days a week, leave year from 1 January, started 1 July 2026. */
export const HOL_STARTER_SHARE = leaveYearShare('2026-01-01', '2026-07-01', 'start')
export const HOL_STARTER = starterEntitlement(HOL_3DAY.days, HOL_STARTER_SHARE.share)
/** Same start date with an April leave year. */
export const HOL_STARTER_APR_SHARE = leaveYearShare('2026-04-01', '2026-07-01', 'start')
export const HOL_STARTER_APR = starterEntitlement(HOL_3DAY.days, HOL_STARTER_APR_SHARE.share)

/** 5 days a week, leave year from 1 April, leaving 30 September 2026 with 10 days taken, £120 a day. */
export const HOL_LEAVER_TAKEN = 10
export const HOL_LEAVER_DAY_PAY = 120
export const HOL_LEAVER_SHARE = leaveYearShare('2026-04-01', '2026-09-30', 'leave')
export const HOL_LEAVER = leaverBalance(HOL_FULL.days, HOL_LEAVER_SHARE.share, HOL_LEAVER_TAKEN)

/** Weekly-paid irregular worker on 30 hours at the National Living Wage, 7.5-hour days. */
export const HOL_NLW = NMW_RATES['21plus'].rate
export const HOL_IRR_HOURS = 30
export const HOL_IRR = irregularAccrual(HOL_IRR_HOURS, 52, 7.5)
export const HOL_IRR_PAY = HOL_IRR_HOURS * HOL_NLW
export const HOL_IRR_ROLLED = rolledUpHolidayPay(HOL_IRR_PAY)
/** Term-time worker: 37.5 hours a week for 39 weeks, weekly paid. */
export const HOL_TERM = irregularAccrual(37.5, 39, 7.5)

export function holidayTableHtml(): string {
  const rows = entitlementTableRows(7.5)
    .map(
      (r) =>
        `<tr><td>${fmtN(r.daysPerWeek)}</td><td><strong>${fmtN(r.days)} days</strong>${r.capped ? ' (capped)' : ''}</td><td>${fmtN(r.hours, 1)} hours</td></tr>`,
    )
    .join('')
  return `<table><thead><tr><th>Days worked a week</th><th>Statutory leave a year</th><th>In hours (7.5-hour day)</th></tr></thead><tbody>${rows}<tr><td>Irregular hours or part of the year (Great Britain)</td><td><strong>12.07% of hours worked</strong>, rounded each pay period</td><td>Up to 28 days</td></tr></tbody></table>`
}

// ---------------------------------------------------------------- bonus tax
export const BONUS_100K = bonusTax({ salary: 100_000, bonus: 10_000 })
export const BONUS_100K_SAC = bonusTax({ salary: 100_000, bonus: 10_000, sacrifice: 10_000 })
export const BONUS_100K_SCOT = bonusTax({ salary: 100_000, bonus: 10_000, region: 'scotland' })
export const BONUS_95K_20K = bonusTax({ salary: 95_000, bonus: 20_000 })
export const BONUS_40K = bonusTax({ salary: 40_000, bonus: 5_000 })
export const BONUS_40K_DIRECTOR = bonusTax({ salary: 40_000, bonus: 5_000, director: true })
export const BONUS_48K_P2 = bonusTax({ salary: 48_000, bonus: 5_000, plan: 'plan2' })
export const BONUS_SCOT = bonusTax({ salary: 50_000, bonus: 10_000, region: 'scotland' })
export const BONUS_RUK_50K = bonusTax({ salary: 50_000, bonus: 10_000 })

export const BONUS_TABLE_SALARIES = [30_000, 45_000, 60_000, 95_000, 110_000, 150_000]
export function bonusTableHtml(bonus = 10_000): string {
  const rows = BONUS_TABLE_SALARIES.map((salary) => {
    const r = bonusTax({ salary, bonus })
    return `<tr><td>${fmtGBP(salary)}</td><td>${fmtGBP(r.taxOnBonus)}</td><td>${fmtGBP(r.niOnBonus)}</td><td><strong>${fmtGBP(r.netBonus)}</strong></td><td>${pct1(r.netBonus / bonus)}</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Salary</th><th>Income tax</th><th>Employee NI</th><th>You keep</th><th>Share kept</th></tr></thead><tbody>${rows}</tbody></table>`
}

// ---------------------------------------------------------------- company car tax
export const CAR_PETROL_45K = companyCarTax({ listPrice: 35_000, co2: 120, fuel: 'petrol', salary: 45_000 })
export const CAR_PETROL_60K = companyCarTax({ listPrice: 35_000, co2: 120, fuel: 'petrol', salary: 60_000 })
export const CAR_PETROL_95K = companyCarTax({ listPrice: 35_000, co2: 120, fuel: 'petrol', salary: 95_000 })
export const CAR_PETROL_SCOT = companyCarTax({ listPrice: 35_000, co2: 120, fuel: 'petrol', salary: 45_000, region: 'scotland' })
export const CAR_FUEL_60K = companyCarTax({ listPrice: 35_000, co2: 120, fuel: 'petrol', salary: 60_000, freeFuel: true })
export const CAR_FUEL_2027 = companyCarTax({ listPrice: 35_000, co2: 120, fuel: 'petrol', salary: 60_000, freeFuel: true, year: '2027-28' })
export const CAR_EV = companyCarTax({ listPrice: 50_000, co2: 0, fuel: 'electric', salary: 60_000 })
export const CAR_EV_SAC = companyCarTax({ listPrice: 50_000, co2: 0, fuel: 'electric', salary: 60_000, sacrifice: 6_000 })
export const CAR_EV_YEARS = CAR_YEARS.map((t) => ({ ...t, r: companyCarTax({ listPrice: 50_000, co2: 0, fuel: 'electric', salary: 60_000, year: t.id }) }))
export const CAR_PHEV_YEARS = CAR_YEARS.map((t) => ({ ...t, r: companyCarTax({ listPrice: 45_000, co2: 30, fuel: 'hybrid', range: '70-129', salary: 45_000, year: t.id }) }))
export const CAR_PHEV = CAR_PHEV_YEARS[0].r
export const CAR_PHEV_2028 = CAR_PHEV_YEARS[2].r
/** £30,000 list, 100 g/km, £6,000 contribution (only £5,000 counts), 73 days without it, £600 paid for private use. */
export const CAR_ADJUSTED = companyCarTax({ listPrice: 30_000, co2: 100, fuel: 'petrol', capitalContribution: 6_000, unavailableDays: 73, privateUsePayment: 600, salary: 30_000 })
/** £20,000 petrol car at 90 g/km (24%, a £4,800 benefit) taken for £6,000 of salary sacrifice: the higher £6,000 is taxed. */
export const CAR_OPRA = companyCarTax({ listPrice: 20_000, co2: 90, fuel: 'petrol', salary: 50_000, sacrifice: 6_000 })

export function carTableHtml(): string {
  const head = CAR_YEARS.map((t) => `<th>${t.label.replace(' (current)', '')}${t.status === 'announced' ? '*' : ''}</th>`).join('')
  const rows = percentageTableRows()
    .map((r) => `<tr><td>${r.label}</td>${r.rates.map((x, i) => (i === 0 ? `<td><strong>${x}%</strong></td>` : `<td>${x}%</td>`)).join('')}</tr>`)
    .join('')
  return `<table><thead><tr><th>CO2 emissions</th>${head}</tr></thead><tbody>${rows}</tbody></table><p>Petrol, and diesel meeting RDE2. Diesel that does not meet RDE2 adds 4 points up to the same cap. *2030/31 rates announced at Budget 2026 for Finance Bill 2026-27.</p>`
}

// ---------------------------------------------------------------- paternity pay
export { SPP_RATE, LOWER_EARNINGS_LIMIT, SPP_RATE_2027, LOWER_EARNINGS_LIMIT_2027, RECOVERY_STANDARD, RECOVERY_SMALL, SMALL_EMPLOYER_NI_LIMIT }
export const SPP_MONTHLY_PAY = 2_500
export const SPP_AWE = averageWeeklyEarnings(SPP_MONTHLY_PAY, 'month')
export const SPP_MAIN = paternityPay(SPP_AWE)
export const SPP_LOW_PAY = 600
export const SPP_LOW_AWE = averageWeeklyEarnings(SPP_LOW_PAY, 'month')
export const SPP_LOW = paternityPay(SPP_LOW_AWE)
/** Earnings above which the flat rate applies rather than 90%. */
export const SPP_FLAT_FROM_WEEK = SPP_RATE / AWE_SHARE
export const SPP_FLAT_FROM_MONTH = (SPP_FLAT_FROM_WEEK * 52) / 12
export const SPP_DUE = '2027-03-15'
export const SPP_DATES = paternityDates(SPP_DUE)!
export const SPP_MAX = paternityPay(10_000)
export const SPP_MAX_2027 = paternityPay(10_000, 2, SPP_RATE_2027, LOWER_EARNINGS_LIMIT_2027)

export function paternityTableHtml(): string {
  return `<table><thead><tr><th></th><th>2026/27</th><th>2027/28 (proposed)</th></tr></thead><tbody>
<tr><td>Weekly rate</td><td><strong>${fmtGBP(SPP_RATE)}</strong> or 90% of average weekly earnings if lower</td><td>${fmtGBP(SPP_RATE_2027)} or 90% if lower</td></tr>
<tr><td>Most for 2 weeks</td><td>${fmtGBP(SPP_MAX.total)}</td><td>${fmtGBP(SPP_MAX_2027.total)}</td></tr>
<tr><td>Earnings needed (average a week)</td><td>${fmtGBP(LOWER_EARNINGS_LIMIT)}</td><td>${fmtGBP(LOWER_EARNINGS_LIMIT_2027)}</td></tr>
<tr><td>Flat rate paid once earnings reach</td><td>${fmtGBP(SPP_FLAT_FROM_WEEK)} a week</td><td>${fmtGBP(SPP_RATE_2027 / AWE_SHARE)} a week</td></tr>
<tr><td>Employer recovers from HMRC</td><td colspan="2">92%, or 109% with Small Employers' Relief (Class 1 NI of ${fmtGBP(SMALL_EMPLOYER_NI_LIMIT)} or less in the last complete tax year)</td></tr>
</tbody></table>`.replace(/\n/g, '')
}
