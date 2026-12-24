/**
 * Average house prices from the UK House Price Index, by region and for the places named on the
 * price per square foot page. Month 2026-10. Written by scripts/update-hpi.mjs: run
 * `npm run update:hpi` after each release (about the 20th of the month).
 * https://www.gov.uk/government/collections/uk-house-price-index-reports
 */
export const HPI_MONTH = '2026-10'
export const HPI_AVERAGE: Record<string, number> = {
  'United Kingdom': 272566,
  'England': 292415,
  'Wales': 217440,
  'Scotland': 199316,
  'Northern Ireland': 207272,
  'London': 536220,
  'South East': 377805,
  'South West': 300049,
  'East of England': 337904,
  'East Midlands': 242256,
  'West Midlands Region': 251745,
  'Yorkshire and The Humber': 210967,
  'North West': 221120,
  'North East': 168230,
  'Kensington and Chelsea': 1141355,
  'City of Bristol': 351436,
  'Manchester': 251900,
  'Newcastle upon Tyne': 213968,
  'Liverpool': 188655,
  'Sunderland': 148990,
  'Blackpool': 137879,
}

/**
 * Average home size in m²: English Housing Survey 2024, table DA1101 (total usable floor area).
 * England's 96 m² stands in for the UK, Wales, Scotland, Northern Ireland and single places.
 */
export const AVG_HOME_SQM = 96
export const REGION_HOME_SQM: Record<string, number> = {
  'London': 90, 'South East': 103, 'South West': 103, 'East of England': 100, 'East Midlands': 99,
  'West Midlands Region': 92, 'Yorkshire and The Humber': 91, 'North West': 94, 'North East': 87,
}
export const SQFT_PER_SQM = 10.7639
export const AVG_HOME_SQFT = AVG_HOME_SQM * SQFT_PER_SQM

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const HPI_MONTH_LABEL = `${MONTHS[Number(HPI_MONTH.slice(5)) - 1]} ${HPI_MONTH.slice(0, 4)}`

/** Rough £ per sq ft: average price over the area's average home, to the nearest £5. */
export function perSqft(area: string): number {
  return Math.round(HPI_AVERAGE[area] / ((REGION_HOME_SQM[area] ?? AVG_HOME_SQM) * SQFT_PER_SQM) / 5) * 5
}

/**
 * London again, from ONS "Regional house price level estimates per square metre": £7,413.52 per m²
 * in Q3 2021, when the HPI average was £539,165. Moved on with the index. ONS measures floor area
 * from council tax records, so it does not match the survey basis above.
 */
export const LONDON_ONS_SQFT_2021 = Math.round(7413.52 / SQFT_PER_SQM)
export const LONDON_ONS_SQFT = Math.round((7413.52 / SQFT_PER_SQM) * (HPI_AVERAGE['London'] / 539165) / 5) * 5

const REGIONS: [string, string][] = [
  ['United Kingdom', 'UK average'], ['London', 'London'], ['South East', 'South East'], ['East of England', 'East of England'],
  ['South West', 'South West'], ['West Midlands Region', 'West Midlands'], ['East Midlands', 'East Midlands'], ['North West', 'North West'],
  ['Wales', 'Wales'], ['Yorkshire and The Humber', 'Yorkshire and the Humber'], ['Northern Ireland', 'Northern Ireland'], ['Scotland', 'Scotland'], ['North East', 'North East'],
]
const SIZES = [500, 1000, 1500, 2000]
const gbp = (n: number) => `£${n.toLocaleString('en-GB')}`
// Whole thousands: the rates are rough, and short figures fit a phone
const gbpK = (n: number) => (n >= 999_500 ? `£${(n / 1e6).toFixed(2)}m` : `£${Math.round(n / 1000)}k`)

/** What homes of common sizes come to at each region's rough price per sq ft. */
export function priceBySizeTableHtml() {
  const head = SIZES.map((s) => `<th>${s.toLocaleString('en-GB')} sq ft</th>`).join('')
  const rows = REGIONS.map(([key, label]) => {
    const rate = perSqft(key)
    return `<tr><td><strong>${label}</strong></td><td>${gbp(rate)}</td>${SIZES.map((s) => `<td>${gbpK(rate * s)}</td>`).join('')}</tr>`
  }).join('')
  return `<table><thead><tr><th>Region</th><th>Per sq ft</th>${head}</tr></thead><tbody>${rows}</tbody></table>`
}
