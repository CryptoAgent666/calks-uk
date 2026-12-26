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

// Monthly costs. Rent is the ONS average for a one-bedroom home: London region, the local authority for the
// English and Welsh cities, and the Lothian and Greater Glasgow rental areas for Edinburgh and Glasgow.
// Food, transport and utilities are this site's own estimates. `scotland` switches the take-home sums to
// Scottish income tax.
export const CITIES: Record<string, { rent: number; food: number; transport: number; utilities: number; scotland?: boolean }> = {
  'London': { rent: 1774, food: 400, transport: 170, utilities: 200 },
  'Manchester': { rent: 1015, food: 320, transport: 80, utilities: 160 },
  'Birmingham': { rent: 841, food: 310, transport: 75, utilities: 155 },
  'Edinburgh': { rent: 1038, food: 330, transport: 70, utilities: 170, scotland: true },
  'Bristol': { rent: 1244, food: 340, transport: 80, utilities: 165 },
  'Leeds': { rent: 786, food: 300, transport: 75, utilities: 150 },
  'Glasgow': { rent: 848, food: 310, transport: 70, utilities: 155, scotland: true },
  'Cardiff': { rent: 908, food: 300, transport: 65, utilities: 150 },
  'Newcastle': { rent: 823, food: 290, transport: 70, utilities: 145 },
  'Liverpool': { rent: 692, food: 290, transport: 65, utilities: 145 },
  'Sheffield': { rent: 697, food: 290, transport: 65, utilities: 145 },
  'Nottingham': { rent: 736, food: 300, transport: 70, utilities: 150 },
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

export function compareCities(city1: string, city2: string, salary: number) {
  const c1 = CITIES[city1]
  const c2 = CITIES[city2]
  if (!c1 || !c2) return null

  const monthly1 = c1.rent + c1.food + c1.transport + c1.utilities
  const monthly2 = c2.rent + c2.food + c2.transport + c2.utilities
  const difference = monthly2 - monthly1
  const pctDiff = monthly1 > 0 ? ((monthly2 - monthly1) / monthly1) * 100 : 0
  const annual1 = monthly1 * 12
  const annual2 = monthly2 * 12

  // Equivalent salary: the gross pay in the second city that leaves the same take-home pay after this
  // basket as the current salary does in the first city, with each city's income tax.
  const netNow = takeHome(salary, !!c1.scotland)
  const leftAfterCosts = netNow - annual1
  const targetNet = leftAfterCosts + annual2
  const equivalentSalary = city1 === city2 ? salary : grossForTakeHome(targetNet, !!c2.scotland)

  return { c1, c2, monthly1, monthly2, difference, pctDiff, equivalentSalary, annual1, annual2, netNow, leftAfterCosts, targetNet }
}

const gbp = (n: number, dp = 0) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp })}`
export const cityBasket = (city: string) => {
  const c = CITIES[city]
  return c.rent + c.food + c.transport + c.utilities
}
const nearest = (n: number, step: number) => Math.round(n / step) * step
const LM = compareCities('London', 'Manchester', 50_000)!
const [L, M, LIV] = [cityBasket('London'), cityBasket('Manchester'), cityBasket('Liverpool')]

/** Strings for calculator-content.ts and faqs.ts. */
export const RENT = {
  uk: gbp(AVERAGE_RENT.uk), england: gbp(AVERAGE_RENT.england), wales: gbp(AVERAGE_RENT.wales), scotland: gbp(AVERAGE_RENT.scotland),
  london: gbp(AVERAGE_RENT.london), northEast: gbp(AVERAGE_RENT.northEast), northernIreland: gbp(AVERAGE_RENT.northernIreland),
  londonGap: gbp(AVERAGE_RENT.london - AVERAGE_RENT.northEast),
  oneBed: (city: string) => gbp(CITIES[city].rent),
  havering: gbp(ONE_BED_OTHER.havering), kensington: gbp(ONE_BED_OTHER.kensington), sunderland: gbp(ONE_BED_OTHER.sunderland), hull: gbp(ONE_BED_OTHER.hull),
  manchesterCheaper: `${Math.round((1 - CITIES.Manchester.rent / CITIES.London.rent) * 100)}%`,
  basket: (city: string) => gbp(cityBasket(city)),
  basketYear: (city: string) => gbp(cityBasket(city) * 12),
  // Example on the cost of living page: rent plus council tax £112, energy £110, food £250 and a bus pass £70.
  manchesterSingle: gbp(CITIES.Manchester.rent + 112 + 110 + 250 + 70),
  londonOverLiverpool: `${Math.round((L / LIV - 1) * 100)}%`,
  saveManchester: gbp(L - M), saveManchesterYear: gbp((L - M) * 12), basketCheaper: `${Math.round((1 - M / L) * 100)}%`,
  saveLiverpool: gbp(L - LIV), saveLiverpoolYear: gbp((L - LIV) * 12),
  net50k: gbp(LM.netNow, 2), left50k: gbp(LM.leftAfterCosts, 2), left50kManchester: gbp(LM.netNow - M * 12, 2),
  target50k: gbp(LM.targetNet, 2), equivalent50k: gbp(LM.equivalentSalary), scaled50k: gbp((50_000 * M) / L),
  left60k: gbp(compareCities('London', 'Manchester', 60_000)!.leftAfterCosts, 2),
  equivalent60kManchester: gbp(nearest(compareCities('London', 'Manchester', 60_000)!.equivalentSalary, 25)),
  equivalent60kNewcastle: gbp(nearest(compareCities('London', 'Newcastle', 60_000)!.equivalentSalary, 25)),
}
