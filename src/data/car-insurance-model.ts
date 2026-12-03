/**
 * Car insurance premium model shared by the Car Insurance Estimate Calculator and the
 * page's tables, so the two can never disagree. Every calibration constant and every
 * market figure the page quotes lives here; change it here and nowhere else.
 *
 * Model: BASE_PREMIUM[age] x regionFactor(region) x COVER_FACTOR[cover]
 *        x (1 + (group - BASE_GROUP) x GROUP_STEP) x mileageFactor(miles) x (1 - NCB_DISCOUNT[years])
 */

export type CoverType = 'comprehensive' | 'tpft' | 'tpo'
export type AgeGroup = '17-20' | '21-29' | '30-39' | '40-49' | '50-59' | '60-69' | '70+'

// ── Market anchors the model is calibrated to ─────────────────────────────────────────────
// ABI Motor Insurance Premium Tracker: average comprehensive price paid, Q3 2026 (July to September),
// £562, down £4 from £566 in Q2 and £11 (2%) above Q3 2025. Published 9-10 November 2026 and read via
// Which? (9 Nov 2026) and Insurance Times (10 Nov 2026) because abi.org.uk blocks automated fetching.
export const ABI_AVERAGE_PAID = 562
export const ABI_AVERAGE_PAID_PERIOD = 'Q3 2026'
export const ABI_AVERAGE_PAID_PREVIOUS = 566 // Q2 2026
export const ABI_AVERAGE_PAID_YEAR_AGO = 551 // Q3 2025

// Confused.com / WTW Car Insurance Price Index, Q3 2026 (published 23 September 2026): the average of the
// five cheapest quotes for a new comprehensive policy, from more than 6 million quotes.
// https://www.confused.com/car-insurance/price-index
export const CONFUSED_AVERAGE_QUOTE = 713
export const CONFUSED_PERIOD = 'Q3 2026'

/** Confused.com average quote by age band: September 2025 and September 2026. */
export const CONFUSED_BY_AGE: { band: string; sep2025: number; sep2026: number }[] = [
  { band: '17-20', sep2025: 2031, sep2026: 1860 },
  { band: '20-29', sep2025: 1299, sep2026: 1254 },
  { band: '30-39', sep2025: 881, sep2026: 843 },
  { band: '40-49', sep2025: 714, sep2026: 689 },
  { band: '50-59', sep2025: 555, sep2026: 545 },
  { band: '60-69', sep2025: 458, sep2026: 457 },
  { band: '70+', sep2025: 464, sep2026: 480 },
]

/** Single ages the Q3 2026 report gives for young drivers (annual change where the report states it). */
export const CONFUSED_YOUNG_DRIVERS: { age: number; average: number; changeOnYear?: number }[] = [
  { age: 17, average: 1755, changeOnYear: -253 },
  { age: 18, average: 2083, changeOnYear: -259 },
  { age: 19, average: 1853 },
]

export type Region =
  | 'uk' | 'inner-london' | 'outer-london' | 'south-east' | 'south-west' | 'east' | 'east-midlands'
  | 'west-midlands' | 'north-east' | 'north-west' | 'yorkshire' | 'wales-south' | 'wales-north'
  | 'scotland-central' | 'scotland-east' | 'scotland-borders' | 'scotland-highlands' | 'northern-ireland'

/** Confused.com average quote by region, Q3 2026. The calculator prices each region against the UK average. */
export const REGIONS: { id: Exclude<Region, 'uk'>; label: string; average: number }[] = [
  { id: 'inner-london', label: 'Inner London', average: 1079 },
  { id: 'northern-ireland', label: 'Northern Ireland', average: 1059 },
  { id: 'outer-london', label: 'Outer London', average: 905 },
  { id: 'west-midlands', label: 'West Midlands', average: 781 },
  { id: 'north-west', label: 'North West England', average: 718 },
  { id: 'yorkshire', label: 'Yorkshire and the Humber', average: 717 },
  { id: 'scotland-central', label: 'Central Scotland', average: 688 },
  { id: 'east-midlands', label: 'East Midlands', average: 672 },
  { id: 'east', label: 'East of England', average: 652 },
  { id: 'south-east', label: 'South East England', average: 635 },
  { id: 'north-east', label: 'North East England', average: 625 },
  { id: 'scotland-east', label: 'East and North East Scotland', average: 599 },
  { id: 'wales-south', label: 'South Wales', average: 558 },
  { id: 'scotland-highlands', label: 'Highlands and Islands', average: 551 },
  { id: 'south-west', label: 'South West England', average: 550 },
  { id: 'scotland-borders', label: 'Scottish Borders', average: 536 },
  { id: 'wales-north', label: 'Central and North Wales', average: 517 },
]

export function regionFactor(region: Region) {
  if (region === 'uk') return 1
  const r = REGIONS.find((x) => x.id === region)
  return r ? r.average / CONFUSED_AVERAGE_QUOTE : 1
}

// MoneySuperMarket: median annual price of comprehensive policies sold through it, October 2026
// (one driver with a full licence for at least a year). https://www.moneysupermarket.com/car-insurance/groups/
export const MSM_GROUP_BAND_MEDIANS: { band: string; median: number }[] = [
  { band: '1-10', median: 418.16 },
  { band: '11-20', median: 483.32 },
  { band: '21-30', median: 537.81 },
  { band: '31-40', median: 644.34 },
  { band: '41-50', median: 789.61 },
]

// ── Calibration ───────────────────────────────────────────────────────────────────────────
// Annual comprehensive premium before no-claims discount, for a group 15 car doing 6,000-10,000
// miles, at the UK average for location, as a price paid (which includes 12% Insurance Premium Tax).
// Calibrated so that each age band, at a typical no-claims record for that age, lands near
// Confused.com's Q3 2026 average quote by age scaled to price paid (x0.79 = ABI £562 / Confused £713),
// and the default profile (30-39, 5 years NCB) matches the ABI average.
export const BASE_PREMIUM: Record<AgeGroup, number> = {
  '17-20': 1500, '21-29': 1450, '30-39': 1400, '40-49': 1350, '50-59': 1075, '60-69': 900, '70+': 950,
}

// For the same driver, cover levels price closely. Third party only is often dearer than
// comprehensive because riskier drivers choose it. These factors are the calculator's own assumption.
export const COVER_FACTOR: Record<CoverType, number> = { comprehensive: 1.0, tpft: 0.95, tpo: 1.05 }

// No-claims discount by claim-free years, capped at 60% from year five (a typical scale, not one insurer's).
export const NCB_DISCOUNT: Record<number, number> = { 0: 0, 1: 0.25, 2: 0.35, 3: 0.45, 4: 0.52, 5: 0.60 }
export const MAX_NCB_YEARS = 5

// Insurance group 1-50: each group above or below 15 moves the premium by 3% (the calculator's assumption)
export const BASE_GROUP = 15
export const GROUP_STEP = 0.03

export function mileageFactor(miles: number) {
  if (miles < 6000) return 0.92
  if (miles <= 10000) return 1.0
  if (miles <= 15000) return 1.08
  return 1.15
}

export function groupFactor(carGroup: number) {
  return 1 + (carGroup - BASE_GROUP) * GROUP_STEP
}

/** Pure premium estimate; the calculator and the page tables all call this. */
export function estimatePremium(ageGroup: AgeGroup, cover: CoverType, ncbYears: number, carGroup: number, miles: number, region: Region = 'uk') {
  const base = BASE_PREMIUM[ageGroup] * COVER_FACTOR[cover] * regionFactor(region)
  const milesFactor = mileageFactor(miles)
  const ncbDiscount = NCB_DISCOUNT[Math.min(Math.max(ncbYears, 0), MAX_NCB_YEARS)] || 0

  const grossPremium = base * groupFactor(carGroup) * milesFactor
  const discount = grossPremium * ncbDiscount
  const netPremium = grossPremium - discount
  const monthlyPremium = netPremium / 12

  return { grossPremium, discount, netPremium, monthlyPremium, ncbPct: ncbDiscount * 100 }
}

/** Profile behind the page's tables: the calculator's own defaults. */
export const GROUP_TABLE_PROFILE = { age: '30-39' as AgeGroup, cover: 'comprehensive' as CoverType, ncbYears: 5, miles: 8_000 }
// Groups 23 and 34 are included because people search for them by name
export const GROUP_TABLE_GROUPS = [1, 5, 10, 15, 20, 23, 25, 30, 34, 35, 40, 45, 50]

const gbp = (n: number) => '£' + Math.round(n).toLocaleString('en-GB')
const gbp10 = (n: number) => '£' + (Math.round(n / 10) * 10).toLocaleString('en-GB')
const gbp2 = (n: number) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const signedGbp = (n: number) => (n < 0 ? '-' : '+') + gbp(Math.abs(n))

/**
 * Static HTML for the "by insurance group" table (server-rendered, so search engines see it).
 * Every estimate comes from estimatePremium() for GROUP_TABLE_PROFILE, rounded to the nearest £10.
 */
export function carInsuranceGroupTableHtml() {
  const p = GROUP_TABLE_PROFILE
  const rows = GROUP_TABLE_GROUPS.map((g) => {
    const r = estimatePremium(p.age, p.cover, p.ncbYears, g, p.miles)
    const annual = Math.round(r.netPremium / 10) * 10
    return `<tr><td><strong>Group ${g}</strong></td><td>×${groupFactor(g).toFixed(2)}</td><td>${gbp10(r.grossPremium)}</td><td><strong>${gbp10(r.netPremium)}</strong></td><td>£${Math.round(annual / 12).toLocaleString('en-GB')}</td></tr>`
  }).join('')
  const ncbPct = Math.round(estimatePremium(p.age, p.cover, p.ncbYears, BASE_GROUP, p.miles).ncbPct)
  const topGroup = GROUP_TABLE_GROUPS[GROUP_TABLE_GROUPS.length - 1]
  const msmRows = MSM_GROUP_BAND_MEDIANS.map((b) => `<tr><td>Groups ${b.band}</td><td>${gbp2(b.median)}</td></tr>`).join('')
  const msmLow = MSM_GROUP_BAND_MEDIANS[0]
  const msmHigh = MSM_GROUP_BAND_MEDIANS[MSM_GROUP_BAND_MEDIANS.length - 1]
  return `<p>These are this calculator's own estimates, not quotes from any insurer, for one fixed profile: a driver aged ${p.age} at the UK average for location, comprehensive cover, ${p.ncbYears} years of no-claims bonus (a ${ncbPct}% discount) and ${p.miles.toLocaleString('en-GB')} miles a year. Each group above or below ${BASE_GROUP} moves the premium by ${Math.round(GROUP_STEP * 100)}%, so a group ${topGroup} car costs about ${groupFactor(topGroup).toFixed(2)} times as much as a group ${BASE_GROUP} car on the same record.</p><table><thead><tr><th>Insurance group</th><th>Cost factor against group ${BASE_GROUP}</th><th>Before no-claims discount</th><th>Estimated annual premium</th><th>Monthly equivalent</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs">Rounded to the nearest £10. The group ${BASE_GROUP} row is the calculator's default and sits close to the ABI average price paid of £${ABI_AVERAGE_PAID} (${ABI_AVERAGE_PAID_PERIOD}).</p><p>For comparison, MoneySuperMarket publishes the median price of the comprehensive policies it sold in October 2026 for each band of groups:</p><table><thead><tr><th>Insurance groups</th><th>Median annual price, October 2026</th></tr></thead><tbody>${msmRows}</tbody></table><p>Those medians rise more gently, from ${gbp2(msmLow.median)} to ${gbp2(msmHigh.median)}, but they compare different drivers as well as different cars. The calculator holds the driver constant and changes only the car, which is the question most people are asking when they look up a group.</p>`
}

/** Static HTML for the "average cost by age" table, from the Confused.com price index. */
export function carInsuranceAgeTableHtml() {
  const rows = CONFUSED_BY_AGE.map((r) => {
    const change = r.sep2026 - r.sep2025
    const pct = (change / r.sep2025) * 100
    return `<tr><td><strong>${r.band}</strong></td><td>${gbp(r.sep2025)}</td><td><strong>${gbp(r.sep2026)}</strong></td><td>${signedGbp(change)} (${pct > 0 ? '+' : ''}${pct.toFixed(0)}%)</td><td>${gbp(r.sep2026 / 12)}</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Driver age</th><th>Average quote, Sep 2025</th><th>Average quote, Sep 2026</th><th>Change on a year</th><th>Per month (÷12)</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs text-muted-foreground mt-2">Confused.com Car Insurance Price Index with WTW, ${CONFUSED_PERIOD}: the average of the five cheapest quotes for a new comprehensive policy, published 23 September 2026. Quotes for new policies run above what drivers pay on average, which the ABI puts at £${ABI_AVERAGE_PAID} (${ABI_AVERAGE_PAID_PERIOD}). The monthly column divides the annual price by 12; paying by instalments usually costs more.</p>`
}

/** Static HTML for the young-driver section: single ages from the same index. */
export function carInsuranceYoungDriverTableHtml() {
  const rows = CONFUSED_YOUNG_DRIVERS.map((r) => `<tr><td><strong>${r.age}</strong></td><td>${gbp(r.average)}</td><td>${gbp(r.average / 12)}</td><td>${r.changeOnYear === undefined ? 'not given' : signedGbp(r.changeOnYear)}</td></tr>`).join('')
  const band = CONFUSED_BY_AGE[0]
  return `<table><thead><tr><th>Age</th><th>Average quote, ${CONFUSED_PERIOD}</th><th>Per month (÷12)</th><th>Change on a year</th></tr></thead><tbody>${rows}<tr><td><strong>All ${band.band}</strong></td><td>${gbp(band.sep2026)}</td><td>${gbp(band.sep2026 / 12)}</td><td>${signedGbp(band.sep2026 - band.sep2025)}</td></tr></tbody></table>`
}

/** Static HTML for the region section: Confused.com averages and the factor the calculator applies. */
export function carInsuranceRegionTableHtml() {
  const p = GROUP_TABLE_PROFILE
  const rows = REGIONS.map((r) => {
    const est = estimatePremium(p.age, p.cover, p.ncbYears, BASE_GROUP, p.miles, r.id).netPremium
    return `<tr><td><strong>${r.label}</strong></td><td>${gbp(r.average)}</td><td>×${regionFactor(r.id).toFixed(2)}</td><td>${gbp10(est)}</td></tr>`
  }).join('')
  const ukEst = estimatePremium(p.age, p.cover, p.ncbYears, BASE_GROUP, p.miles).netPremium
  return `<table><thead><tr><th>Region</th><th>Average quote, ${CONFUSED_PERIOD}</th><th>Factor against the UK average (£${CONFUSED_AVERAGE_QUOTE})</th><th>Calculator default profile in this region</th></tr></thead><tbody>${rows}<tr><td><strong>UK average</strong></td><td>£${CONFUSED_AVERAGE_QUOTE}</td><td>×1.00</td><td>${gbp10(ukEst)}</td></tr></tbody></table><p class="text-xs text-muted-foreground mt-2">Averages: Confused.com Car Insurance Price Index with WTW, ${CONFUSED_PERIOD}. The last column applies each factor to the calculator's default profile (aged ${p.age}, comprehensive, ${p.ncbYears} years' no-claims, group ${BASE_GROUP}, ${p.miles.toLocaleString('en-GB')} miles), rounded to the nearest £10.</p>`
}
