// UK price index values from the ONS MM23 dataset, release of 16 December 2026
// (November 2026 figures; next release 20 January 2027). Generated from the ONS CSV downloads,
// do not hand-edit values. EACH MONTH: change ONS_RELEASE and LATEST_INDEX_MONTH; the inflation page,
// its FAQs, the pay rise page and their examples are worked out from them:
//   CPI:  series D7BT, CPI INDEX 00: ALL ITEMS, 2015=100 (annual rate D7G7)
//         https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/d7bt/mm23
//   CPIH: series L522, CPIH INDEX 00: ALL ITEMS, 2015=100 (annual rate L55O)
//         https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/l522/mm23
//   RPI:  series CHAW, RPI All Items Index, Jan 1987=100 (annual rate CZBH)
//         https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/chaw/mm23
// Annual figures are the ONS annual averages. LATEST_INDEX_MONTH holds the latest published month and stands
// in for its own year. EACH JANUARY RELEASE (December figures) also publishes that year's annual averages: add
// them to the three index maps, the three rate maps and the two table year lists, or the year is lost when
// LATEST_INDEX_MONTH moves to January.
// CPI was launched in 1996 and CPIH in 2013 with figures from 2005; the ONS publishes modelled
// estimates for the earlier years (CPI from 1988, CPIH 1988 to 2004), which are used here as published.

export type InflationSeries = 'cpi' | 'cpih' | 'rpi'

export const SERIES_LABEL: Record<InflationSeries, string> = { cpi: 'CPI', cpih: 'CPIH', rpi: 'RPI' }

export const ONS_RELEASE = { published: '16 December 2026', next: '20 January 2027', bulletin: 'november2026' }

export const CPI_ANNUAL_INDEX: Record<number, number> = {
  1988: 49.6, 1989: 52.2, 1990: 55.9, 1991: 60.1, 1992: 62.6, 1993: 64.2,
  1994: 65.5, 1995: 67.2, 1996: 68.8, 1997: 70.1, 1998: 71.2, 1999: 72.1,
  2000: 72.7, 2001: 73.6, 2002: 74.5, 2003: 75.5, 2004: 76.5, 2005: 78.1,
  2006: 79.9, 2007: 81.8, 2008: 84.7, 2009: 86.6, 2010: 89.4, 2011: 93.4,
  2012: 96.1, 2013: 98.5, 2014: 100.0, 2015: 100.0, 2016: 100.7, 2017: 103.4,
  2018: 105.9, 2019: 107.8, 2020: 108.7, 2021: 111.6, 2022: 121.7, 2023: 130.5,
  2024: 133.9, 2025: 138.4,
}

export const CPIH_ANNUAL_INDEX: Record<number, number> = {
  1988: 48.2, 1989: 51.0, 1990: 55.1, 1991: 59.2, 1992: 61.9, 1993: 63.5,
  1994: 64.9, 1995: 66.6, 1996: 68.5, 1997: 70.0, 1998: 71.3, 1999: 72.6,
  2000: 73.4, 2001: 74.6, 2002: 75.7, 2003: 76.7, 2004: 77.8, 2005: 79.4,
  2006: 81.4, 2007: 83.3, 2008: 86.2, 2009: 87.9, 2010: 90.1, 2011: 93.6,
  2012: 96.0, 2013: 98.2, 2014: 99.6, 2015: 100.0, 2016: 101.0, 2017: 103.6,
  2018: 106.0, 2019: 107.8, 2020: 108.9, 2021: 111.6, 2022: 120.5, 2023: 128.6,
  2024: 132.9, 2025: 138.0,
}

export const RPI_ANNUAL_INDEX: Record<number, number> = {
  1987: 101.9, 1988: 106.9, 1989: 115.2, 1990: 126.1, 1991: 133.5, 1992: 138.5,
  1993: 140.7, 1994: 144.1, 1995: 149.1, 1996: 152.7, 1997: 157.5, 1998: 162.9,
  1999: 165.4, 2000: 170.3, 2001: 173.3, 2002: 176.2, 2003: 181.3, 2004: 186.7,
  2005: 192.0, 2006: 198.1, 2007: 206.6, 2008: 214.8, 2009: 213.7, 2010: 223.6,
  2011: 235.2, 2012: 242.7, 2013: 250.1, 2014: 256.0, 2015: 258.5, 2016: 263.1,
  2017: 272.5, 2018: 281.6, 2019: 288.8, 2020: 293.1, 2021: 305.0, 2022: 340.3,
  2023: 373.3, 2024: 386.7, 2025: 402.7,
}

// RPI before 1987: ONS series CDKO, RPI long run series, Jan 1974=100, annual averages from the same release
//         https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/cdko/mm23
// January 1987 is 394.5 on that base, so dividing by 3.945 puts it on CHAW's Jan 1987=100. The two series agree
// to within rounding in every year from 1987. Values are published to one decimal place, so the oldest years are close and not exact.
export const RPI_LONG_RUN_INDEX: Record<number, number> = {
  1948: 31.1, 1949: 32.0, 1950: 33.0, 1951: 36.0, 1952: 39.3, 1953: 40.5, 1954: 41.3,
  1955: 43.1, 1956: 45.3, 1957: 46.9, 1958: 48.4, 1959: 48.6, 1960: 49.1, 1961: 50.8,
  1962: 53.0, 1963: 54.0, 1964: 55.8, 1965: 58.4, 1966: 60.7, 1967: 62.3, 1968: 65.2,
  1969: 68.7, 1970: 73.1, 1971: 80.0, 1972: 85.7, 1973: 93.5, 1974: 108.5, 1975: 134.8,
  1976: 157.1, 1977: 182.0, 1978: 197.1, 1979: 223.5, 1980: 263.7, 1981: 295.0, 1982: 320.4,
  1983: 335.1, 1984: 351.8, 1985: 373.2, 1986: 385.9,
}
const LONG_RUN_LINK = 3.945

// ONS annual average inflation rates (%), as published
export const CPI_ANNUAL_RATE: Record<number, number> = {
  2000: 0.8, 2001: 1.2, 2002: 1.3, 2003: 1.4, 2004: 1.3, 2005: 2.1, 2006: 2.3, 2007: 2.3,
  2008: 3.6, 2009: 2.2, 2010: 3.3, 2011: 4.5, 2012: 2.8, 2013: 2.6, 2014: 1.5, 2015: 0.0,
  2016: 0.7, 2017: 2.7, 2018: 2.5, 2019: 1.8, 2020: 0.9, 2021: 2.6, 2022: 9.1, 2023: 7.3,
  2024: 2.5, 2025: 3.4,
}

export const CPIH_ANNUAL_RATE: Record<number, number> = {
  2000: 1.2, 2001: 1.6, 2002: 1.5, 2003: 1.4, 2004: 1.4, 2005: 2.1, 2006: 2.5, 2007: 2.4,
  2008: 3.5, 2009: 2.0, 2010: 2.5, 2011: 3.8, 2012: 2.6, 2013: 2.3, 2014: 1.5, 2015: 0.4,
  2016: 1.0, 2017: 2.6, 2018: 2.3, 2019: 1.7, 2020: 1.0, 2021: 2.5, 2022: 7.9, 2023: 6.8,
  2024: 3.3, 2025: 3.9,
}

export const RPI_ANNUAL_RATE: Record<number, number> = {
  2000: 3.0, 2001: 1.8, 2002: 1.7, 2003: 2.9, 2004: 3.0, 2005: 2.8, 2006: 3.2, 2007: 4.3,
  2008: 4.0, 2009: -0.5, 2010: 4.6, 2011: 5.2, 2012: 3.2, 2013: 3.0, 2014: 2.4, 2015: 1.0,
  2016: 1.8, 2017: 3.6, 2018: 3.3, 2019: 2.6, 2020: 1.5, 2021: 4.1, 2022: 11.6, 2023: 9.7,
  2024: 3.6, 2025: 4.1,
}

/** Latest published month: index levels and 12-month rates (%). */
export const LATEST_INDEX_MONTH = {
  label: 'November 2026',
  /** The month before, and the month the next release covers. */
  previousMonth: 'October',
  nextMonth: 'December',
  year: 2026,
  cpi: 144.5,
  cpih: 144.4,
  rpi: 423.8,
  rate: { cpi: 3.6, cpih: 3.6, rpi: 4.5 } as Record<InflationSeries, number>,
  previousCpiRate: 3.6,
  /** Lowest and highest 12-month CPI rate so far this year. */
  yearRange: '2.6% in June to 3.6% in October and November',
}

const ANNUAL_INDEX: Record<InflationSeries, Record<number, number>> = {
  cpi: CPI_ANNUAL_INDEX,
  cpih: CPIH_ANNUAL_INDEX,
  rpi: {
    ...Object.fromEntries(Object.entries(RPI_LONG_RUN_INDEX).map(([year, value]) => [year, value / LONG_RUN_LINK])),
    ...RPI_ANNUAL_INDEX,
  },
}
const ANNUAL_RATE: Record<InflationSeries, Record<number, number>> = {
  cpi: CPI_ANNUAL_RATE, cpih: CPIH_ANNUAL_RATE, rpi: RPI_ANNUAL_RATE,
}

/** The index value for a year, or null when the series does not cover it. */
export function indexForYear(series: InflationSeries, year: number): number | null {
  if (year === LATEST_INDEX_MONTH.year) return LATEST_INDEX_MONTH[series]
  return ANNUAL_INDEX[series][year] ?? null
}

export function firstIndexYear(series: InflationSeries): number {
  return Math.min(...Object.keys(ANNUAL_INDEX[series]).map(Number))
}

/** What an amount from `year` is worth at the latest published month, on one index. */
export function worthNow(amount: number, series: InflationSeries, year: number): number | null {
  const from = indexForYear(series, year)
  return from === null ? null : (amount * LATEST_INDEX_MONTH[series]) / from
}

const SERIES_ORDER: InflationSeries[] = ['cpi', 'cpih', 'rpi']
const gbp2 = (n: number) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const pct1 = (n: number) => n.toFixed(1) + '%'

export const WORTH_NOW_YEARS = [1990, 1995, 2000, 2005, 2010, 2015, 2020, 2021, 2022, 2023, 2024, 2025]

/** Static table for the page: £100 from each year in latest-month money, on all three indices. */
export function inflationWorthNowTableHtml() {
  const rows = WORTH_NOW_YEARS.map((y) => {
    const cells = SERIES_ORDER.map((s) => `<td>${gbp2(worthNow(100, s, y)!)}</td>`).join('')
    return `<tr><td><strong>£100 in ${y}</strong></td>${cells}</tr>`
  }).join('')
  return `<table><thead><tr><th>Amount and year</th><th>CPI</th><th>CPIH</th><th>RPI</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs text-muted-foreground mt-2">Value in ${LATEST_INDEX_MONTH.label} prices: the ONS index for ${LATEST_INDEX_MONTH.label} (CPI ${LATEST_INDEX_MONTH.cpi}, CPIH ${LATEST_INDEX_MONTH.cpih}, RPI ${LATEST_INDEX_MONTH.rpi}) divided by the annual average for the year, times £100. Source: ONS series D7BT, L522 and CHAW, published ${ONS_RELEASE.published}.</p>`
}

const OLDER_YEARS = [1950, 1955, 1960, 1965, 1970, 1975, 1980, 1985]

/** Static table for the page: £100 from years before CPI began, on RPI. */
export function inflationOlderYearsTableHtml() {
  const rows = OLDER_YEARS.map((y) => {
    const now = worthNow(100, 'rpi', y)!
    return `<tr><td><strong>£100 in ${y}</strong></td><td>${gbp2(now)}</td><td>${(now / 100).toFixed(1)}x</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Amount and year</th><th>Worth in ${LATEST_INDEX_MONTH.label}</th><th>Prices since then</th></tr></thead><tbody>${rows}</tbody></table>`
}

export const RATE_TABLE_YEARS = [2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025]

/** Static table for the page: ONS annual average inflation rates, newest first, plus the latest month. */
export function inflationRateByYearTableHtml() {
  const latest = `<tr><td><strong>12 months to ${LATEST_INDEX_MONTH.label}</strong></td>${SERIES_ORDER.map((s) => `<td><strong>${pct1(LATEST_INDEX_MONTH.rate[s])}</strong></td>`).join('')}</tr>`
  const rows = [...RATE_TABLE_YEARS].reverse().map((y) =>
    `<tr><td>${y}</td>${SERIES_ORDER.map((s) => `<td>${pct1(ANNUAL_RATE[s][y])}</td>`).join('')}</tr>`,
  ).join('')
  return `<table><thead><tr><th>Year</th><th>CPI</th><th>CPIH</th><th>RPI</th></tr></thead><tbody>${latest}${rows}</tbody></table><p class="text-xs text-muted-foreground mt-2">Annual average rates published by the ONS (series D7G7, L55O and CZBH); the top row is the 12-month rate for the latest month. The calculator works from the published index, which is rounded to one decimal place, so for a single year it can differ by 0.1. From ${LATEST_INDEX_MONTH.year - 1} to ${LATEST_INDEX_MONTH.year} it compares ${LATEST_INDEX_MONTH.label} with the average for ${LATEST_INDEX_MONTH.year - 1}, which is not the 12-month rate.</p>`
}

const L = LATEST_INDEX_MONTH
const cpi2000 = CPI_ANNUAL_INDEX[2000]
const multiplier = L.cpi / cpi2000
/** Figures for the prose, example and FAQs of the pages that quote the latest month. */
export const INFLATION = {
  worth2000: gbp2(worthNow(100, 'cpi', 2000)!),
  worth2000Cpih: gbp2(worthNow(100, 'cpih', 2000)!),
  worth2000Rpi: gbp2(worthNow(100, 'rpi', 2000)!),
  multiplier: multiplier.toFixed(4),
  risePct: pct1((multiplier - 1) * 100),
  buyingPower2000: gbp2((100 * cpi2000) / L.cpi),
  cashSince2020: gbp2((100 * CPI_ANNUAL_INDEX[2020]) / L.cpi),
  salary2020: gbp2(worthNow(30_000, 'cpi', 2020)!),
  cpi: pct1(L.rate.cpi),
  cpih: pct1(L.rate.cpih),
  rpi: pct1(L.rate.rpi),
  /** Real return on savings paying 4.5% at the latest CPI rate, and the subtraction shortcut. */
  realOn45: `${((1.045 / (1 + L.rate.cpi / 100) - 1) * 100).toFixed(2)}%`,
  realOn45Shortcut: pct1(4.5 - L.rate.cpi),
  cpiFactor: (1 + L.rate.cpi / 100).toFixed(3),
  /** What a 3% pay rise is worth in real terms. */
  payRise3Real: pct1(Math.abs((1.03 / (1 + L.rate.cpi / 100) - 1) * 100)),
  change:
    L.rate.cpi === L.previousCpiRate
      ? `unchanged from ${L.previousMonth}`
      : `${L.rate.cpi > L.previousCpiRate ? 'up' : 'down'} from ${pct1(L.previousCpiRate)} in ${L.previousMonth}`,
}
