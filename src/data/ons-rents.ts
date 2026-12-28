/**
 * ONS average private rents and the city cost comparison built on them.
 *
 * Source: ONS Price Index of Private Rents, monthly price statistics
 * (ons.gov.uk/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics).
 * EACH MONTH: change the labels, AVERAGE_RENT, AREA_RENT, ONE_BED_OTHER and the rents in CITIES. The cost of living
 * pages, the rent vs buy hint, their examples and FAQs all read this file.
 */

import { HPI_AVERAGE, HPI_MONTH_LABEL } from './house-prices'

export const RENTS_MONTH = 'November 2026'
export const RENTS_PUBLISHED = '16 December 2026'
/** UK average private rent, change over 12 months (%). */
export const RENT_ANNUAL_CHANGE = 3.6

/** Average monthly private rent, all property sizes. Northern Ireland is published later. */
export const AVERAGE_RENT = {
  uk: 1_415, england: 1_476, wales: 849, scotland: 1_017, london: 2_351, northEast: 797,
  northernIreland: 874, northernIrelandMonth: 'September 2026',
}
/** Average monthly rent, all sizes, for the areas house-prices.ts has a price for (same names). */
export const AREA_RENT: Record<string, number> = {
  'United Kingdom': 1_415, 'England': 1_476, 'Wales': 849, 'Scotland': 1_017, 'Northern Ireland': 874,
  'London': 2_351, 'South East': 1_453, 'South West': 1_256, 'East of England': 1_305, 'East Midlands': 928,
  'West Midlands Region': 990, 'Yorkshire and The Humber': 880, 'North West': 982, 'North East': 797,
  'Manchester': 1_393, 'Liverpool': 922, 'Newcastle upon Tyne': 1_231, 'City of Bristol': 1_916, 'Sunderland': 718,
}
/** Gross yield on the average home: a year of average rent over the average price, e.g. "6.2%". */
export const areaYield = (area: string) => `${((AREA_RENT[area] * 1200) / HPI_AVERAGE[area]).toFixed(1)}%`

/** Rent, price and gross yield by nation and region, for the buy-to-let page. */
export function areaYieldTableHtml() {
  const label: Record<string, string> = { 'United Kingdom': 'UK average', 'West Midlands Region': 'West Midlands', 'Yorkshire and The Humber': 'Yorkshire and the Humber', 'Newcastle upon Tyne': 'Newcastle', 'City of Bristol': 'Bristol' }
  const rows = Object.keys(AREA_RENT).map((a) => `<tr><td>${label[a] ?? a}</td><td>£${AREA_RENT[a].toLocaleString('en-GB')}</td><td>£${HPI_AVERAGE[a].toLocaleString('en-GB')}</td><td><strong>${areaYield(a)}</strong></td></tr>`).join('')
  return `<table><thead><tr><th>Area</th><th>Rent a month</th><th>House price</th><th>Gross yield</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs text-muted-foreground mt-2">ONS average private rent, ${RENTS_MONTH} (Northern Ireland ${AVERAGE_RENT.northernIrelandMonth}), and UK House Price Index, ${HPI_MONTH_LABEL}. The homes that are rented are not the same mix as the homes that are sold, so treat the yield as a guide.</p>`
}
/** One-bedroom rents quoted in the text but not offered in the calculator. */
export const ONE_BED_OTHER = { havering: 1_224, kensington: 2_687, sunderland: 530, hull: 504 }

/**
 * Monthly basket for the city comparison. Sources, all read 28 December 2026:
 * - rent: ONS average for a one-bedroom home (RENTS_MONTH). London region, the local authority for the English
 *   and Welsh cities, and the Lothian and Greater Glasgow rental areas for Edinburgh and Glasgow.
 * - food: ONS Family Spending workbook 3, Table A33, average household spend a week on food and non-alcoholic
 *   drinks in the city's region or nation, April 2022 to March 2025.
 * - transport: TfL Zones 1-2 monthly Travelcard in London; elsewhere 40 bus journeys at £2, the cap on single fares
 *   in England outside London in 2027. The reader can type over it.
 * - water: the company bills in water-bills.ts (Scotland: band B). bandD: MHCLG live table for England, gov.wales for
 *   Cardiff, the Scottish Government's council tax by band table for Edinburgh and Glasgow, 2026/27. The basket uses band B, 7/9 of band D.
 */
// Ofgem cap for a typical household paying by Direct Debit, a year. ROLL WITH THE CAP: 1 January, April, July, October.
const ENERGY_YEAR = 1_723
export const ENERGY_PERIOD = 'October to December 2026'
const BUS_MONTH = 80
export interface CityCosts { rent: number; food: number; transport: number; utilities: number; council: number; scotland: boolean }
const city = (rent: number, foodWeek: number, transport: number, waterYear: number, bandD: number, scotland = false): CityCosts => ({
  rent, food: Math.round((foodWeek * 52) / 12), transport, utilities: Math.round((ENERGY_YEAR + waterYear) / 12), council: Math.round((bandD * 7) / 9 / 12), scotland,
})
export const CITIES: Record<string, CityCosts> = {
  'London': city(1774, 68.7, 172, 658, 2_068),
  'Manchester': city(1015, 66.4, BUS_MONTH, 660, 2_312.04),
  'Birmingham': city(841, 66.4, BUS_MONTH, 587, 2_362.9),
  'Edinburgh': city(1038, 64.8, BUS_MONTH, 507.36, 1_626.05, true),
  'Bristol': city(1244, 73, BUS_MONTH, 630, 2_714),
  'Leeds': city(786, 66, BUS_MONTH, 636, 2_284),
  'Glasgow': city(848, 64.8, BUS_MONTH, 507.36, 1_706, true),
  'Cardiff': city(908, 66.1, BUS_MONTH, 683, 2_013),
  'Newcastle': city(823, 60.5, BUS_MONTH, 535, 2_542),
  'Liverpool': city(692, 66.4, BUS_MONTH, 660, 2_674),
  'Sheffield': city(697, 66, BUS_MONTH, 636, 2_510),
  'Nottingham': city(736, 69.3, BUS_MONTH, 587, 2_755),
}

// 2026/27 income tax on taxable income (after the Personal Allowance, so the bands move down when the
// allowance tapers above £100,000). Each entry is [top of band in taxable income, rate].
// England, Wales and NI: basic £37,700, higher to £125,140, then additional.
// Scotland: starter to £3,967, basic to £16,956, intermediate to £31,092, higher to £62,430, advanced to
// £125,140, then top (gross limits £16,537, £29,526, £43,662, £75,000 and £125,140 with the full allowance).
const RUK_BANDS: [number, number][] = [[37_700, 0.20], [125_140, 0.40], [Infinity, 0.45]]
const SCOTTISH_BANDS: [number, number][] = [[3_967, 0.19], [16_956, 0.20], [31_092, 0.21], [62_430, 0.42], [125_140, 0.45], [Infinity, 0.48]]

function personalAllowance(gross: number): number {
  return gross <= 100_000 ? 12_570 : Math.max(0, 12_570 - Math.floor((gross - 100_000) / 2))
}

function incomeTax(gross: number, scotland: boolean): number {
  const taxable = Math.max(0, gross - personalAllowance(gross))
  let tax = 0
  let from = 0
  for (const [to, rate] of scotland ? SCOTTISH_BANDS : RUK_BANDS) {
    if (taxable > from) tax += (Math.min(taxable, to) - from) * rate
    from = to
  }
  return tax
}

// Employee Class 1 NI is UK-wide: 8% from £12,570 to £50,270, 2% above.
function employeeNI(gross: number): number {
  if (gross <= 12_570) return 0
  return (Math.min(gross, 50_270) - 12_570) * 0.08 + Math.max(0, gross - 50_270) * 0.02
}

function takeHome(gross: number, scotland: boolean): number {
  return gross - incomeTax(gross, scotland) - employeeNI(gross)
}

// Gross salary whose take-home equals the target. Take-home rises with gross and income tax plus NI never
// takes 50% or more of the whole salary, so twice the target plus £200,000 is always enough to bracket it.
function grossForTakeHome(target: number, scotland: boolean): number {
  if (target <= 0) return 0
  let lo = 0
  let hi = target * 2 + 200_000
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2
    if (takeHome(mid, scotland) < target) lo = mid
    else hi = mid
  }
  return Math.round(hi * 100) / 100
}

/** The reader's own monthly figures, used in place of the averages. */
export interface OwnCosts { rent?: number; transport?: number }
const withOwn = (c: CityCosts, own: OwnCosts): CityCosts => ({ ...c, rent: own.rent ?? c.rent, transport: own.transport ?? c.transport })
const basketTotal = (c: CityCosts) => c.rent + c.food + c.transport + c.utilities + c.council

export function compareCities(city1: string, city2: string, salary: number, own1: OwnCosts = {}, own2: OwnCosts = {}) {
  if (!CITIES[city1] || !CITIES[city2]) return null
  const c1 = withOwn(CITIES[city1], own1)
  const c2 = withOwn(CITIES[city2], own2)

  const monthly1 = basketTotal(c1)
  const monthly2 = basketTotal(c2)
  const difference = monthly2 - monthly1
  const pctDiff = monthly1 > 0 ? ((monthly2 - monthly1) / monthly1) * 100 : 0
  const annual1 = monthly1 * 12
  const annual2 = monthly2 * 12

  // Equivalent salary: the gross pay in the second city that leaves the same take-home pay after this
  // basket as the current salary does in the first city, with each city's income tax.
  const netNow = takeHome(salary, c1.scotland)
  const leftAfterCosts = netNow - annual1
  const targetNet = leftAfterCosts + annual2
  const equivalentSalary = city1 === city2 ? salary : grossForTakeHome(targetNet, c2.scotland)

  return { c1, c2, monthly1, monthly2, difference, pctDiff, equivalentSalary, annual1, annual2, netNow, leftAfterCosts, targetNet }
}

const gbp = (n: number, dp = 0) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp })}`
export const cityBasket = (city: string) => basketTotal(CITIES[city])
const nearest = (n: number, step: number) => Math.round(n / step) * step
const LM = compareCities('London', 'Manchester', 50_000)!
const [L, M, LIV] = [cityBasket('London'), cityBasket('Manchester'), cityBasket('Liverpool')]
const byBasket = Object.keys(CITIES).sort((a, b) => cityBasket(a) - cityBasket(b))
const spread = (key: 'rent' | 'food' | 'transport' | 'utilities' | 'council') => {
  const all = Object.values(CITIES).map((c) => c[key])
  return [Math.min(...all), Math.max(...all)]
}
const range = (key: 'rent' | 'food' | 'transport' | 'utilities' | 'council') => spread(key).map((n) => gbp(n)).join(' to ')

/** The basket in every city, cheapest first, for the cost of living comparison page. */
export function basketTableHtml() {
  const rows = byBasket.map((c) => `<tr><td>${c}</td><td>${gbp(CITIES[c].rent)}</td><td>${gbp(cityBasket(c) - CITIES[c].rent)}</td><td><strong>${gbp(cityBasket(c))}</strong></td><td>${Math.round((cityBasket(c) / L) * 100)}</td></tr>`).join('')
  return `<table><thead><tr><th>City</th><th>Rent</th><th>Other costs</th><th>Total a month</th><th>London = 100</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs text-muted-foreground mt-2">Rent is the ONS average for a one-bedroom home, ${RENTS_MONTH}: the Lothian area for Edinburgh and Greater Glasgow for Glasgow. Other costs are food, travel, energy, water and Council Tax, as in the calculator. Outside London, travel is 40 bus journeys at £2, the 2027 fare cap in England. The cap does not cover Edinburgh, Glasgow or Cardiff, so travel there may cost more than the table allows.</p>`
}

/** Strings for calculator-content.ts and faqs.ts. */
export const RENT = {
  uk: gbp(AVERAGE_RENT.uk), england: gbp(AVERAGE_RENT.england), wales: gbp(AVERAGE_RENT.wales), scotland: gbp(AVERAGE_RENT.scotland),
  london: gbp(AVERAGE_RENT.london), northEast: gbp(AVERAGE_RENT.northEast), northernIreland: gbp(AVERAGE_RENT.northernIreland),
  londonGap: gbp(AVERAGE_RENT.london - AVERAGE_RENT.northEast),
  oneBed: (city: string) => gbp(CITIES[city].rent),
  line: (city: string, key: 'food' | 'transport' | 'utilities' | 'council') => gbp(CITIES[city][key]),
  range, rentSpread: gbp(spread('rent')[1] - spread('rent')[0]),
  // "Sheffield (£1,423 a month) ... " for the five cheapest baskets, cheapest first
  cheapest: byBasket.slice(0, 5).map((c) => `${c} (${gbp(cityBasket(c))})`),
  homePrice: (area: string) => gbp(HPI_AVERAGE[area]), homePriceMonth: HPI_MONTH_LABEL,
  havering: gbp(ONE_BED_OTHER.havering), kensington: gbp(ONE_BED_OTHER.kensington), sunderland: gbp(ONE_BED_OTHER.sunderland), hull: gbp(ONE_BED_OTHER.hull),
  manchesterCheaper: `${Math.round((1 - CITIES.Manchester.rent / CITIES.London.rent) * 100)}%`,
  basket: (city: string) => gbp(cityBasket(city)),
  basketYear: (city: string) => gbp(cityBasket(city) * 12),
  // Example on the cost of living page: rent plus council tax £112, energy £110, food £250 and a bus pass £80.
  manchesterSingle: gbp(CITIES.Manchester.rent + 112 + 110 + 250 + 80),
  londonOverLiverpool: `${Math.round((L / LIV - 1) * 100)}%`,
  saveManchester: gbp(L - M), saveManchesterYear: gbp((L - M) * 12), basketCheaper: `${Math.round((1 - M / L) * 100)}%`,
  saveLiverpool: gbp(L - LIV), saveLiverpoolYear: gbp((L - LIV) * 12),
  net50k: gbp(LM.netNow, 2), left50k: gbp(LM.leftAfterCosts, 2), left50kManchester: gbp(LM.netNow - M * 12, 2),
  target50k: gbp(LM.targetNet, 2), equivalent50k: gbp(LM.equivalentSalary), scaled50k: gbp((50_000 * M) / L),
  left60k: gbp(compareCities('London', 'Manchester', 60_000)!.leftAfterCosts, 2),
  equivalent60kManchester: gbp(nearest(compareCities('London', 'Manchester', 60_000)!.equivalentSalary, 25)),
  equivalent60kNewcastle: gbp(nearest(compareCities('London', 'Newcastle', 60_000)!.equivalentSalary, 25)),
}
