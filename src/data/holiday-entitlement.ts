/**
 * Statutory holiday maths, shared by HolidayEntitlementCalculator.tsx and the
 * holiday-entitlement page copy.
 *
 * Working Time Regulations 1998 (Great Britain), checked on legislation.gov.uk 3 December 2026:
 * - reg 13 + 13A: 4 + 1.6 = 5.6 weeks a leave year, capped at 28 days; a mid-year starter gets the
 *   proportion of the leave year remaining on the start date (13(5), 13A(5)).
 * - reg 14: a leaver is owed (entitlement x proportion of the leave year expired) less leave taken.
 * - reg 15A: in the first year leave builds up at 1/12 on the first day of each month; a fraction
 *   other than a half day counts as a half day if under a half and a whole day if over.
 * - reg 15B: irregular-hours and part-year workers, leave years from 1 April 2024, accrue 12.07% of
 *   the hours worked in each pay period, at most 28 days a leave year; a fraction of an hour under 30
 *   minutes counts as zero, 30 minutes or more as an hour. gov.uk/holiday-entitlement-rights applies
 *   the rounding to each pay period ("30 hours ... 4 hours leave").
 * - reg 16A: rolled-up holiday pay for those workers, a 12.07% uplift paid with each pay packet and
 *   shown separately on the payslip.
 * Northern Ireland has its own Working Time Regulations without the 12.07% rules.
 * Bank holiday counts: gov.uk/bank-holidays.json (England and Wales 8 in 2026 and 2027; Scotland 10
 * in 2026, including the 15 June World Cup holiday, and 9 in 2027; Northern Ireland 10 in both).
 */

export const STATUTORY_WEEKS = 5.6
export const MAX_DAYS = 28
export const ACCRUAL_RATE = 0.1207 // 5.6 / 46.4, for leave years beginning on or after 1 April 2024
export const FULL_YEAR_WEEKS_WORKED = 52 - STATUTORY_WEEKS // 46.4

export const BANK_HOLIDAYS = {
  'england-wales': { label: 'England and Wales', y2026: 8, y2027: 8 },
  scotland: { label: 'Scotland', y2026: 10, y2027: 9 },
  'northern-ireland': { label: 'Northern Ireland', y2026: 10, y2027: 10 },
} as const

const DAY_MS = 86_400_000
const parseIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, (m || 1) - 1, d || 1)
}

/** Full-year statutory entitlement for a regular pattern. */
export function regularEntitlement(daysPerWeek: number, hoursPerWeek: number) {
  const d = Math.max(0, daysPerWeek)
  const days = Math.min(d * STATUTORY_WEEKS, MAX_DAYS)
  const hoursPerDay = d > 0 ? Math.max(0, hoursPerWeek) / d : 0
  return { days, hours: days * hoursPerDay, hoursPerDay, weeks: d > 0 ? days / d : 0, capped: d * STATUTORY_WEEKS > MAX_DAYS }
}

/** Reg 15A(3): a fraction other than a half day becomes a half day (under a half) or a whole day (over). */
export function roundToHalfDayUp(days: number): number {
  return Math.ceil(days * 2 - 1e-9) / 2
}

/** Leave year containing `dateIso` that starts on the month/day of `leaveYearStartIso`. */
function leaveYearAround(leaveYearStartIso: string, dateIso: string) {
  const start = new Date(parseIso(leaveYearStartIso))
  const date = parseIso(dateIso)
  let y = new Date(date).getUTCFullYear()
  let from = Date.UTC(y, start.getUTCMonth(), start.getUTCDate())
  if (from > date) from = Date.UTC(--y, start.getUTCMonth(), start.getUTCDate())
  const to = Date.UTC(y + 1, start.getUTCMonth(), start.getUTCDate()) // first day of the next leave year
  return { from, to, days: Math.round((to - from) / DAY_MS) }
}

/**
 * Part-year proportion by days. 'start': share of the leave year remaining on the start date (the
 * start date counts). 'leave': share of the leave year that has passed by the leaving date (the
 * leaving date counts).
 */
export function leaveYearShare(leaveYearStartIso: string, dateIso: string, mode: 'start' | 'leave', startedIso = '') {
  const ly = leaveYearAround(leaveYearStartIso, dateIso)
  const date = parseIso(dateIso)
  const dayIndex = Math.round((date - ly.from) / DAY_MS) // 0 on the first day of the leave year
  // A leaver who joined during this same leave year only counts from the day they started (gov.uk
  // calculator, "starting and leaving part way through a leave year": leaving date - start date + 1).
  const startIndex = startedIso ? Math.max(0, Math.round((parseIso(startedIso) - ly.from) / DAY_MS)) : 0
  const counted = mode === 'start' ? ly.days - dayIndex : Math.max(0, dayIndex + 1 - startIndex)
  return { share: counted / ly.days, counted, yearDays: ly.days, from: new Date(ly.from), to: new Date(ly.to - DAY_MS) }
}

/** Starter: entitlement for the rest of the first leave year (reg 13(5)), and rounded as reg 15A(3). */
export function starterEntitlement(fullYearDays: number, share: number) {
  const days = fullYearDays * share
  return { days, rounded: roundToHalfDayUp(days) }
}

/**
 * Starter, the way the gov.uk calculator counts it: whole months left in the leave year, with the
 * month of starting as a full one, rounded up to the half day.
 */
export function starterByMonths(fullYearDays: number, leaveYearStartIso: string, startIso: string) {
  const ly = leaveYearAround(leaveYearStartIso, startIso)
  const end = new Date(ly.to - DAY_MS)
  const start = new Date(parseIso(startIso))
  const diff = 12 * (end.getUTCFullYear() - start.getUTCFullYear()) + end.getUTCMonth() - start.getUTCMonth()
  const months = Math.min(12, end.getUTCDate() >= start.getUTCDate() ? diff + 1 : diff)
  return { months, days: roundToHalfDayUp((fullYearDays * months) / 12) }
}

/** Leaver: reg 14(3) formula (A x B) - C, in days; negative means more leave was taken than built up. */
export function leaverBalance(fullYearDays: number, share: number, taken: number) {
  const accrued = fullYearDays * share
  return { accrued, balance: accrued - Math.max(0, taken) }
}

/** Reg 15B(5) rounding of an hour figure: under 30 minutes drops, 30 minutes or more rounds up. */
export function roundAccrualHours(hours: number): number {
  const whole = Math.floor(hours + 1e-9)
  return hours - whole >= 0.5 - 1e-9 ? whole + 1 : whole
}

/**
 * Irregular-hours or part-year worker: 12.07% of the hours worked in each pay period, rounded to the
 * hour each period (gov.uk: 30 hours in a weekly pay period earns 4 hours), capped at 28 days.
 * With the same hours every period the year is the rounded figure times the number of periods;
 * `exactYear` is 12.07% of the year's hours without rounding, for comparison.
 */
export function irregularAccrual(hoursPerPeriod: number, periods: number, dayHours: number) {
  const h = Math.max(0, hoursPerPeriod)
  const n = Math.max(0, Math.round(periods))
  const perPeriodExact = h * ACCRUAL_RATE
  const perPeriod = roundAccrualHours(perPeriodExact)
  const hoursWorked = h * n
  const exactYear = hoursWorked * ACCRUAL_RATE
  const roundedYear = perPeriod * n
  const capHours = MAX_DAYS * Math.max(0, dayHours)
  const year = dayHours > 0 ? Math.min(roundedYear, capHours) : roundedYear
  return {
    perPeriodExact,
    perPeriod,
    hoursWorked,
    exactYear,
    roundedYear,
    capHours,
    year,
    capped: dayHours > 0 && roundedYear > capHours,
    days: dayHours > 0 ? year / dayHours : 0,
  }
}

/**
 * Northern Ireland, irregular hours: 5.6 weeks a year (Working Time Regulations (NI) 2016 regs 15 and
 * 16, at most 28 days), in hours at the average working week. No 12.07% accrual, no rolled-up pay
 * (nidirect "Taking your holidays", read 27 December 2026).
 */
export function niIrregularEntitlement(hoursPerPeriod: number, weeksPerPeriod: number, dayHours: number) {
  const weekHours = weeksPerPeriod > 0 ? Math.max(0, hoursPerPeriod) / weeksPerPeriod : 0
  const uncapped = weekHours * STATUTORY_WEEKS
  const capHours = MAX_DAYS * Math.max(0, dayHours)
  const capped = dayHours > 0 && uncapped > capHours + 1e-9
  const hours = capped ? capHours : uncapped
  return { weekHours, hours, capped, days: dayHours > 0 ? hours / dayHours : 0 }
}

/** Reg 16A rolled-up holiday pay: 12.07% on top of the pay for work done in the period. */
export function rolledUpHolidayPay(payForWork: number): number {
  return Math.max(0, payForWork) * ACCRUAL_RATE
}

/** Days per week to statutory days, for the rate table. */
export function entitlementTableRows(hoursPerDay = 7.5) {
  return [1, 2, 2.5, 3, 4, 4.5, 5, 6].map((d) => {
    const e = regularEntitlement(d, d * hoursPerDay)
    return { daysPerWeek: d, days: e.days, hours: e.hours, capped: e.capped }
  })
}
