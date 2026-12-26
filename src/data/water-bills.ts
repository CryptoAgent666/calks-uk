/**
 * Average household water and sewerage bills by company, and Scottish Water's charges by band.
 *
 * England and Wales: Water UK forecasts for April to March, published on Discover Water
 * (discoverwater.co.uk/annual-bill, the CSV files behind the company charts). Read 25 December 2026.
 * Scotland: unmetered charges are the same across the country and are listed on council tax pages,
 * here edinburgh.gov.uk/council-tax/council-tax-bands. Read 25 December 2026.
 * EACH YEAR: Water UK publishes around the end of January, Scottish Water sets charges before April.
 */
export const WATER_YEAR = '2026/27'
export const WATER_PREV_YEAR = '2025/26'

export interface MeteredTariff { perM3: number; fixed: number }
/**
 * Household metered tariffs from 1 April 2026, from each company's own page, read 26 December 2026.
 * Fixed sewerage charges include rainwater (surface water) and highway drainage. Severn Trent: zones
 * 1 to 8, semi-detached drainage £48.96. Yorkshire: £2.9761 charged on 95% of the water used.
 * EACH YEAR: companies publish the new charges schemes by early February.
 */
export const METERED_WATER: Record<string, MeteredTariff> = {
  thames: { perM3: 2.7346, fixed: 66.87 },
  united: { perM3: 3.235, fixed: 23.66 },
  yorkshire: { perM3: 2.1838, fixed: 54.1 },
  northumbrian: { perM3: 1.6169, fixed: 61.16 },
  severn: { perM3: 2.5503, fixed: 51.83 },
  'essex-suffolk': { perM3: 2.067, fixed: 63.22 },
  'south-staffs': { perM3: 1.7634, fixed: 60.01 },
}
export const METERED_SEWERAGE: Record<string, MeteredTariff> = {
  thames: { perM3: 1.4721, fixed: 128.13 },
  united: { perM3: 2.275, fixed: 153.93 },
  yorkshire: { perM3: 2.8273, fixed: 119.32 },
  northumbrian: { perM3: 1.6121, fixed: 123.75 },
  severn: { perM3: 1.6255, fixed: 107.8 },
  anglian: { perM3: 2.5607, fixed: 129.95 },
}
// Typical rates: the plain average of the five water and sewerage companies above, rounded.
// Usage: Discover Water, April 2024 to March 2025. 122 litres is customers with a meter, 175 customers without one.
export const TYPICAL_METERED = {
  waterPerM3: 2.46, seweragePerM3: 1.96, waterStanding: 52, sewerageStanding: 127, litresPerPersonDay: 122, unmeteredLitresPerPersonDay: 175,
}
/** Typical metered bill in whole pounds, as the calculator shows for the England and Wales average. */
export function typicalMeteredBill(people: number) {
  const m = TYPICAL_METERED
  const m3 = (people * m.litresPerPersonDay * 365) / 1000
  return Math.round(m3 * (m.waterPerM3 + m.seweragePerM3) + m.waterStanding + m.sewerageStanding).toLocaleString('en-GB')
}

export interface BothServices { id: string; name: string; water: number; sewerage: number; combined: number; previous: number }
export interface WaterOnly { id: string; name: string; water: number; previous: number }

export const EW_AVERAGE = { water: 309, sewerage: 330, combined: 639, previous: 606 }

/** Companies that supply water and take away sewage. `combined` is the published figure, not a sum. */
export const BOTH_SERVICES: BothServices[] = [
  { id: 'anglian', name: 'Anglian Water', water: 333, sewerage: 341, combined: 674, previous: 630 },
  { id: 'welsh', name: 'Dŵr Cymru Welsh Water', water: 268, sewerage: 415, combined: 683, previous: 652 },
  { id: 'hafren', name: 'Hafren Dyfrdwy', water: 279, sewerage: 356, combined: 635, previous: 580 },
  { id: 'northumbrian', name: 'Northumbrian Water', water: 241, sewerage: 295, combined: 535, previous: 504 },
  { id: 'severn', name: 'Severn Trent', water: 322, sewerage: 265, combined: 587, previous: 535 },
  { id: 'southwest', name: 'South West Water', water: 315, sewerage: 425, combined: 740, previous: 702 },
  { id: 'southern', name: 'Southern Water', water: 354, sewerage: 405, combined: 759, previous: 703 },
  { id: 'thames', name: 'Thames Water', water: 372, sewerage: 286, combined: 658, previous: 656 },
  { id: 'united', name: 'United Utilities', water: 318, sewerage: 343, combined: 660, previous: 603 },
  { id: 'wessex', name: 'Wessex Water', water: 329, sewerage: 366, combined: 695, previous: 678 },
  { id: 'yorkshire', name: 'Yorkshire Water', water: 263, sewerage: 373, combined: 636, previous: 602 },
]

/** Areas where a separate company supplies the water; sewerage comes from one of the companies above. */
export const WATER_ONLY: WaterOnly[] = [
  { id: 'affinity-central', name: 'Affinity Water (Central)', water: 266, previous: 235 },
  { id: 'affinity-east', name: 'Affinity Water (East)', water: 280, previous: 278 },
  { id: 'affinity-southeast', name: 'Affinity Water (South East)', water: 294, previous: 291 },
  { id: 'bournemouth', name: 'Bournemouth Water', water: 205, previous: 194 },
  { id: 'bristol', name: 'Bristol Water', water: 264, previous: 235 },
  { id: 'cambridge', name: 'Cambridge Water', water: 210, previous: 203 },
  { id: 'essex-suffolk', name: 'Essex & Suffolk Water', water: 333, previous: 318 },
  { id: 'portsmouth', name: 'Portsmouth Water', water: 162, previous: 150 },
  { id: 'ses', name: 'SES Water', water: 257, previous: 231 },
  { id: 'south-east', name: 'South East Water', water: 324, previous: 303 },
  { id: 'south-staffs', name: 'South Staffs Water', water: 230, previous: 224 },
]

export type ScottishBand = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H'
/** Scottish Water unmetered household charges for a year, before discounts. */
export const SCOTTISH_CHARGES: Record<ScottishBand, { water: number; sewerage: number }> = {
  A: { water: 201.3, sewerage: 233.58 }, B: { water: 234.85, sewerage: 272.51 },
  C: { water: 268.4, sewerage: 311.44 }, D: { water: 301.95, sewerage: 350.37 },
  E: { water: 369.05, sewerage: 428.23 }, F: { water: 436.15, sewerage: 506.09 },
  G: { water: 503.25, sewerage: 583.95 }, H: { water: 603.9, sewerage: 700.74 },
}

const gbp0 = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`
const gbp2 = (n: number) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const byBill = [...BOTH_SERVICES].sort((a, b) => a.combined - b.combined)
export const CHEAPEST_COMPANY = byBill[0]
export const DEAREST_COMPANY = byBill[byBill.length - 1]
export const EW_MONTHLY = gbp2(EW_AVERAGE.combined / 12)
export const SCOTTISH_D_TOTAL = gbp2(SCOTTISH_CHARGES.D.water + SCOTTISH_CHARGES.D.sewerage)

export function waterCompanyTableHtml() {
  const row = (name: string, w: number, s: number, c: number, p: number) =>
    `<tr><td><strong>${name}</strong></td><td>${gbp0(c)}</td><td>${gbp2(c / 12)}</td><td>${gbp0(w)}</td><td>${gbp0(s)}</td><td>+${gbp0(c - p)}</td></tr>`
  return `<table><thead><tr><th>Company</th><th>Average bill ${WATER_YEAR}</th><th>Per month</th><th>Water</th><th>Sewerage</th><th>Change on ${WATER_PREV_YEAR}</th></tr></thead><tbody>${byBill.map((c) => row(c.name, c.water, c.sewerage, c.combined, c.previous)).join('')}${row('England and Wales average', EW_AVERAGE.water, EW_AVERAGE.sewerage, EW_AVERAGE.combined, EW_AVERAGE.previous)}</tbody></table>`
}

/** The five published water and sewerage tariffs, with the bill for two people at average usage. */
export function meteredRatesTableHtml() {
  const m3 = (2 * TYPICAL_METERED.litresPerPersonDay * 365) / 1000
  const rows = BOTH_SERVICES.filter((c) => METERED_WATER[c.id] && METERED_SEWERAGE[c.id]).map((c) => {
    const w = METERED_WATER[c.id], s = METERED_SEWERAGE[c.id]
    return `<tr><td><strong>${c.name}</strong></td><td>${gbp2(w.perM3)}</td><td>${gbp2(s.perM3)}</td><td>${gbp0(w.fixed + s.fixed)}</td><td>${gbp0(m3 * (w.perM3 + s.perM3) + w.fixed + s.fixed)}</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Company</th><th>Water per m³</th><th>Sewerage per m³</th><th>Fixed charges a year</th><th>Two people, ${Math.round(m3)} m³</th></tr></thead><tbody>${rows}</tbody></table>`
}

export function waterOnlyTableHtml() {
  const rows = [...WATER_ONLY].sort((a, b) => a.water - b.water)
    .map((c) => `<tr><td><strong>${c.name}</strong></td><td>${gbp0(c.water)}</td><td>${gbp0(c.previous)}</td></tr>`).join('')
  return `<table><thead><tr><th>Water supplier</th><th>Average water bill ${WATER_YEAR}</th><th>${WATER_PREV_YEAR}</th></tr></thead><tbody>${rows}</tbody></table>`
}

export function scottishWaterTableHtml() {
  const rows = (Object.keys(SCOTTISH_CHARGES) as ScottishBand[]).map((b) => {
    const c = SCOTTISH_CHARGES[b]
    return `<tr><td><strong>Band ${b}</strong></td><td>${gbp2(c.water)}</td><td>${gbp2(c.sewerage)}</td><td>${gbp2(c.water + c.sewerage)}</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Council Tax band</th><th>Water ${WATER_YEAR}</th><th>Waste water</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>`
}
