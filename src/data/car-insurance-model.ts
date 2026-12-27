/**
 * Car insurance premium model shared by the Car Insurance Estimate Calculator and the
 * page's tables, so the two can never disagree. Every calibration constant and every
 * market figure the page quotes lives here; change it here and nowhere else.
 *
 * Model: BASE_PREMIUM[age] x regionFactor(region) x COVER_FACTOR[cover]
 *        x groupFactor(group) x mileageFactor(miles) x (1 - NCB_DISCOUNT[years])
 */

export type CoverType = 'comprehensive' | 'tpft' | 'tpo'
export type AgeGroup = '17-20' | '21-29' | '30-39' | '40-49' | '50-59' | '60-69' | '70-79' | '80+'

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
// https://www.confused.com/compare-car-insurance/average-car-insurance-cost-uk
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
// Read 26 December 2026.
export const MSM_GROUP_BAND_MEDIANS: { band: string; median: number }[] = [
  { band: '1-10', median: 418.16 },
  { band: '11-20', median: 482.97 },
  { band: '21-30', median: 538.04 },
  { band: '31-40', median: 644.34 },
  { band: '41-50', median: 789.61 },
]

// ── Calibration ───────────────────────────────────────────────────────────────────────────
// Annual comprehensive premium before no-claims discount, for a group 15 car doing 5,001-10,000
// miles, at the UK average for location, as a price paid (which includes 12% Insurance Premium Tax).
// Calibrated so that each age band, at a typical no-claims record for that age (17-20: none or 1 year,
// 21-29: 2, 30-39: 5, 40 and over: 9+), lands near two published figures: Confused.com's Q3 2026 average
// quote by age scaled to price paid (x0.79 = ABI £562 / Confused £713) and MSM_PAID_BY_AGE below.
export const BASE_PREMIUM: Record<AgeGroup, number> = {
  '17-20': 1600, '21-29': 1220, '30-39': 840, '40-49': 740, '50-59': 590, '60-69': 510, '70-79': 545, '80+': 735,
}

/** MoneySuperMarket medians by age. 17-39: all comprehensive policies sold, October 2026 (groups page). 40 and over: petrol cars, August to October 2026 (over-70 page). */
export const MSM_PAID_BY_AGE: { band: string; median: number; basis: string }[] = [
  { band: '17-19', median: 1620.41, basis: 'October 2026' },
  { band: '20-29', median: 986.90, basis: 'October 2026' },
  { band: '30-39', median: 624.49, basis: 'October 2026' },
  { band: '40-49', median: 491, basis: 'petrol cars, August to October 2026' },
  { band: '50-59', median: 388, basis: 'petrol cars, August to October 2026' },
  { band: '60-69', median: 341, basis: 'petrol cars, August to October 2026' },
  { band: '70-79', median: 377, basis: 'petrol cars, August to October 2026' },
  { band: '80 and over', median: 525, basis: 'petrol cars, August to October 2026' },
]

/** MoneySuperMarket median by years since the driver got a full licence, October 2026: https://www.moneysupermarket.com/car-insurance/new-drivers/ */
export const MSM_PAID_BY_LICENCE_YEARS: { years: string; median: number }[] = [
  { years: 'Less than 1 year', median: 1535.26 },
  { years: '1 year', median: 1268.27 },
  { years: '2 years', median: 1088.02 },
  { years: '5 years', median: 787.57 },
  { years: '10 years', median: 659.10 },
]

// For the same driver, cover levels price closely. Third party only is often dearer than
// comprehensive because riskier drivers choose it. These factors are the calculator's own assumption.
export const COVER_FACTOR: Record<CoverType, number> = { comprehensive: 1.0, tpft: 0.95, tpo: 1.05 }

// No-claims discount by claim-free years: the mean, to a whole per cent, of the four private car tables of average
// discounts for 2025 that we could open. The CMA's Private Motor Insurance Market Investigation Order 2015 makes
// insurers publish them. For 1 to 9+ years:
//   Admiral              16 16 16 16 16 16 16 16 18
//   Ageas Direct         18 24 30 31 33 34 35 36 37
//   Ageas Private Car     8 12 16 16 18 21 22 26 32
//   Covéa                 9 25 22 23 26 29 29 29 38
// Ageas also publishes 28 to 56% for "Optima Plus and Van Guard", left out because it mixes cars with vans.
// New tables come out each spring:
// https://mktgblobpubaccess1.blob.core.windows.net/eui-pdf-assets/admiral/AD-003-040-Your-Car-Insurance-Guide.pdf
// https://www.ageas.co.uk/claims/no-claims-discount/ and https://www.coveainsurance.co.uk/brokers/cma-guide/
export const NCB_DISCOUNT: Record<number, number> = { 0: 0, 1: 0.13, 2: 0.19, 3: 0.21, 4: 0.22, 5: 0.23, 6: 0.25, 7: 0.26, 8: 0.27, 9: 0.31 }
export const MAX_NCB_YEARS = 9
/** Nobody aged 17-20 can have more than three full claim-free years as a driver */
export const MAX_NCB_YEARS_17_20 = 3

export const BASE_GROUP = 15

// Mileage: MoneySuperMarket found that cutting 10,000 miles to 2,000 saves the same driver 3% on average. Its
// medians hardly move up to 20,000 miles, then run about 12% higher at 20,001-30,000 and 32% at 30,001-40,000.
// https://www.moneysupermarket.com/car-insurance/what-impact-does-mileage-have-on-car-insurance-premiums/
export function mileageFactor(miles: number) {
  if (miles <= 5000) return 0.97
  if (miles <= 10000) return 1.0
  if (miles <= 20000) return 1.03
  if (miles <= 30000) return 1.12
  return 1.3
}

// Insurance group 1-50: MoneySuperMarket's median for each band of ten groups, placed at the middle of the band
// and joined by straight lines, against group 15. To two decimals, so the page's sums can be followed by hand.
const GROUP_POINTS = MSM_GROUP_BAND_MEDIANS.map((b, i) => ({ mid: 5.5 + i * 10, median: b.median }))

function medianAtGroup(group: number) {
  const next = GROUP_POINTS.findIndex((p) => p.mid >= group)
  const i = next === -1 ? GROUP_POINTS.length - 1 : Math.max(next, 1)
  const a = GROUP_POINTS[i - 1]
  const b = GROUP_POINTS[i]
  return a.median + ((group - a.mid) * (b.median - a.median)) / (b.mid - a.mid)
}

export function groupFactor(carGroup: number) {
  return Math.round((medianAtGroup(carGroup) / medianAtGroup(BASE_GROUP)) * 100) / 100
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

  return { grossPremium, discount, netPremium, monthlyPremium, ncbPct: Math.round(ncbDiscount * 100) }
}

/** Profile behind the page's tables: the calculator's own defaults. */
export const GROUP_TABLE_PROFILE = { age: '30-39' as AgeGroup, cover: 'comprehensive' as CoverType, ncbYears: 5, miles: 8_000 }
// Groups 12, 13, 14, 16, 23 and 34 are included because people search for them by name
export const GROUP_TABLE_GROUPS = [1, 5, 10, 12, 13, 14, 15, 16, 20, 23, 25, 30, 34, 40, 45, 50]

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
  return `<p>These are this calculator's own estimates, not quotes from any insurer, for one fixed profile: a driver aged ${p.age} at the UK average for location, comprehensive cover, ${p.ncbYears} years of no-claims bonus (a ${ncbPct}% discount) and ${p.miles.toLocaleString('en-GB')} miles a year. The group factors follow the prices in the second table, so a group ${topGroup} car comes to about ${groupFactor(topGroup).toFixed(2)} times the price of a group ${BASE_GROUP} car and a group 1 car to about ${groupFactor(1).toFixed(2)} times.</p><table><thead><tr><th>Insurance group</th><th>Cost factor against group ${BASE_GROUP}</th><th>Before no-claims discount</th><th>Estimated annual premium</th><th>Monthly equivalent</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs">Rounded to the nearest £10. The group ${BASE_GROUP} row is the calculator's default.</p><p>MoneySuperMarket publishes the median price of the comprehensive policies it sold in October 2026 for each band of groups, across all ages:</p><table><thead><tr><th>Insurance groups</th><th>Median annual price, October 2026</th></tr></thead><tbody>${msmRows}</tbody></table><p>The step from ${gbp2(msmLow.median)} to ${gbp2(msmHigh.median)} is smaller than many people expect. These prices compare different drivers as well as different cars, so if new drivers tend to pick low groups, the gap for one driver is wider than this. We found no published figures for the same driver across groups.</p>`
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

/** Static HTML: median price paid by age (MoneySuperMarket). */
export function carInsurancePaidByAgeTableHtml() {
  const rows = MSM_PAID_BY_AGE.map((r) => `<tr><td><strong>${r.band}</strong></td><td><strong>${gbp(r.median)}</strong></td><td>${gbp(r.median / 12)}</td><td>${r.basis}</td></tr>`).join('')
  return `<table><thead><tr><th>Driver age</th><th>Median price paid a year</th><th>Per month (÷12)</th><th>Policies sold</th></tr></thead><tbody>${rows}</tbody></table>`
}

/** Static HTML: median price paid by years since the driver got a full licence (MoneySuperMarket). */
export function carInsuranceNewDriverTableHtml() {
  const rows = MSM_PAID_BY_LICENCE_YEARS.map((r) => `<tr><td><strong>${r.years}</strong></td><td><strong>${gbp(r.median)}</strong></td><td>${gbp(r.median / 12)}</td></tr>`).join('')
  return `<table><thead><tr><th>Full licence held for</th><th>Median price paid a year</th><th>Per month (÷12)</th></tr></thead><tbody>${rows}</tbody></table>`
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
