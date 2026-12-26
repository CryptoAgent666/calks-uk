/**
 * Statutory Paternity Pay maths and dates, shared by PaternityPayCalculator.tsx and the
 * paternity-pay page copy. SMP, SAP and Statutory Shared Parental Pay use the same weekly rate and
 * earnings threshold, so SharedParentalPayCalculator.tsx and SharedParentalLeaveCalculator.tsx take
 * their rate-by-date rules from here too.
 *
 * Sources checked 3 December 2026:
 * - gov.uk rates and thresholds for employers 2026 to 2027: SPP £194.32 or 90% of average weekly
 *   earnings (AWE) if lower; recovery 92%, or 109% where last year's total Class 1 NI was £45,000
 *   or less (Small Employers' Relief). The Social Security Benefits Up-rating Order 2026 (SI 2026/148)
 *   art. 10 brought £194.32 in from 6 April 2026.
 * - gov.uk/paternity-pay-leave and the employer guide: 1 or 2 weeks, together or as separate weeks,
 *   from the birth to 52 weeks after it; leave is a day-one right (6 April 2026); pay needs 26 weeks'
 *   continuous employment into the qualifying week (the 15th week before the week the baby is due),
 *   AWE of at least £129 in the 8-week relevant period, and employment up to the birth; notice of the
 *   due date at least 15 weeks before it, and 28 days' notice of the leave dates.
 * - gov.uk proposed benefit and pension rates 2027 to 2028 (11 Nov 2026): SPP £201.11, earnings
 *   threshold £133. The threshold that counts is the one in force at the end of the qualifying week
 *   (Social Security Contributions and Benefits Act 1992 s.171ZA(2)(c)), so £133 would apply where
 *   the week the baby is due starts on or after Sunday 18 July 2027.
 * - Checked 4 December 2026: the uprating statement of 28 October 2026 (HCWS427) says the 2027-28
 *   rates "will mainly come into effect from 12 April 2027"; the Social Security Benefits Up-rating
 *   Order 2027, which fixes the day for each statutory payment, has not been laid. In 2026 the order
 *   (SI 2026/148 art. 1(3)(c) and (e)) moved SMP on Sunday 5 April and SPP, SAP and ShPP on Monday
 *   6 April, so no single April 2027 date can be assumed. ShPP uses the same threshold rule as SPP:
 *   the earnings limit in force at the end of the relevant week (SI 2014/3051 reg. 30(1)(b)).
 * - HMRC "Statutory Paternity Pay: manually calculate": AWE for a monthly-paid employee is the
 *   relevant period's earnings / 2 x 12 / 52; weeks run Sunday to Saturday; the week baby due starts
 *   on the Sunday on or before the due date.
 */

export const SPP_RATE = 194.32
export const LOWER_EARNINGS_LIMIT = 129
/** 2025/26: still the test where the qualifying week ended before 6 April 2026 (due week before 19 July 2026). */
export const LOWER_EARNINGS_LIMIT_2025 = 125
export const LEL_YEAR_2026_FROM = '2026-04-06'
export const AWE_SHARE = 0.9
export const MAX_WEEKS = 2
export const SPP_RATE_2027 = 201.11 // proposed, weeks after the April 2027 uprating
export const LOWER_EARNINGS_LIMIT_2027 = 133
/** Leave on or after this date falls in 2027/28 (the exact day SPP changes in April 2027 is not yet set). */
export const RATE_YEAR_2027_FROM = '2027-04-06'
/** SSCBA s.171ZA(2)(c): the earnings limit is the one in force at the end of the qualifying week. */
export const LEL_YEAR_2027_FROM = '2027-04-06'
export const RECOVERY_STANDARD = 0.92
export const RECOVERY_SMALL = 1.09
export const SMALL_EMPLOYER_NI_LIMIT = 45_000

export type PayBasis = 'week' | 'month' | 'year'

/** Average weekly earnings from a regular gross amount. Monthly: x 12 / 52 (HMRC method). */
export function averageWeeklyEarnings(amount: number, basis: PayBasis): number {
  const a = Math.max(0, amount)
  if (basis === 'month') return (a * 12) / 52
  if (basis === 'year') return a / 52
  return a
}

export function paternityPay(awe: number, weeks = MAX_WEEKS, rate = SPP_RATE, lel = LOWER_EARNINGS_LIMIT) {
  const w = Math.min(Math.max(0, Math.round(weeks)), MAX_WEEKS)
  const eligible = awe >= lel
  const ninety = awe * AWE_SHARE
  const weekly = eligible ? Math.min(ninety, rate) : 0
  const total = weekly * w
  return {
    eligible,
    weekly,
    total,
    weeks: w,
    ninetyPercentApplies: eligible && ninety < rate,
    weeklyDrop: Math.max(0, awe - weekly),
    totalDrop: Math.max(0, awe - weekly) * w,
    employerReclaim: total * RECOVERY_STANDARD,
    employerReclaimSmall: total * RECOVERY_SMALL,
  }
}

const DAY_MS = 86_400_000
const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, (m || 1) - 1, d || 1)
}
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)

/** Key dates for a birth from the due date (all Sunday-to-Saturday weeks). */
export function paternityDates(dueIso: string) {
  const due = parse(dueIso)
  if (Number.isNaN(due)) return null
  const dow = new Date(due).getUTCDay() // 0 = Sunday
  const ewcStart = due - dow * DAY_MS // week baby due starts on the Sunday on or before the due date
  const qwStart = ewcStart - 15 * 7 * DAY_MS
  const qwEnd = qwStart + 6 * DAY_MS
  // 26 weeks of employment ending with the qualifying week: the qualifying week and the 25 before it
  const latestStart = qwStart - 25 * 7 * DAY_MS + 6 * DAY_MS
  const leaveEnd = due + 52 * 7 * DAY_MS // reg 5(2): the period ends 52 weeks after the birth (or due date if early)
  return {
    ewcStart: iso(ewcStart),
    qualifyingWeekStart: iso(qwStart),
    qualifyingWeekEnd: iso(qwEnd),
    noticeBy: iso(qwEnd),
    latestStartForPay: iso(latestStart),
    leaveEndsBy: iso(leaveEnd),
    leaveEndsByNI: iso(due + 56 * DAY_MS - DAY_MS), // Northern Ireland: within 56 days of the birth (nidirect)
  }
}

/**
 * Rates for a birth due on `dueIso`: the weekly rate for leave taken around the due date and the
 * earnings limit in force at the end of the qualifying week. 2027/28 figures are proposals.
 */
export function ratesForDue(dueIso: string) {
  const dates = paternityDates(dueIso)
  const lateRate = !!dates && dueIso >= RATE_YEAR_2027_FROM
  const lateLel = !!dates && dates.qualifyingWeekEnd >= LEL_YEAR_2027_FROM
  return {
    rate: lateRate ? SPP_RATE_2027 : SPP_RATE,
    lel: lateLel ? LOWER_EARNINGS_LIMIT_2027 : dates && dates.qualifyingWeekEnd < LEL_YEAR_2026_FROM ? LOWER_EARNINGS_LIMIT_2025 : LOWER_EARNINGS_LIMIT,
    proposedRate: lateRate,
    proposedLel: lateLel,
  }
}

/** The date `weeks` whole weeks after `startIso` (ISO yyyy-mm-dd). */
export function addWeeksIso(startIso: string, weeks: number): string {
  return iso(parse(startIso) + weeks * 7 * DAY_MS)
}

/**
 * Weekly statutory rate for a pay week that starts on `weekStartIso`: the 2026/27 rate, or the
 * proposed 2027/28 rate for weeks starting on or after RATE_YEAR_2027_FROM, the same rule
 * ratesForDue applies to paternity leave around the due date.
 */
export function statutoryRateForWeek(weekStartIso: string) {
  const proposed = weekStartIso >= RATE_YEAR_2027_FROM
  return { rate: proposed ? SPP_RATE_2027 : SPP_RATE, proposed }
}
