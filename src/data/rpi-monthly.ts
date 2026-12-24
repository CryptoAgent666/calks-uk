/**
 * RPI all items index by month, January 1987 = 100 (ONS series CHAW), for RPI-linked rent reviews.
 * Release date 16-12-2026. Written by scripts/update-rpi.mjs: run `npm run update:rpi` after each ONS release.
 * https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/chaw/mm23
 */
export const RPI_MONTHLY: Record<number, number[]> = {
  1987: [100, 100.4, 100.6, 101.8, 101.9, 101.9, 101.8, 102.1, 102.4, 102.9, 103.4, 103.3],
  1988: [103.3, 103.7, 104.1, 105.8, 106.2, 106.6, 106.7, 107.9, 108.4, 109.5, 110, 110.3],
  1989: [111, 111.8, 112.3, 114.3, 115, 115.4, 115.5, 115.8, 116.6, 117.5, 118.5, 118.8],
  1990: [119.5, 120.2, 121.4, 125.1, 126.2, 126.7, 126.8, 128.1, 129.3, 130.3, 130, 129.9],
  1991: [130.2, 130.9, 131.4, 133.1, 133.5, 134.1, 133.8, 134.1, 134.6, 135.1, 135.6, 135.7],
  1992: [135.6, 136.3, 136.7, 138.8, 139.3, 139.3, 138.8, 138.9, 139.4, 139.9, 139.7, 139.2],
  1993: [137.9, 138.8, 139.3, 140.6, 141.1, 141, 140.7, 141.3, 141.9, 141.8, 141.6, 141.9],
  1994: [141.3, 142.1, 142.5, 144.2, 144.7, 144.7, 144, 144.7, 145, 145.2, 145.3, 146],
  1995: [146, 146.9, 147.5, 149, 149.6, 149.8, 149.1, 149.9, 150.6, 149.8, 149.8, 150.7],
  1996: [150.2, 150.9, 151.5, 152.6, 152.9, 153, 152.4, 153.1, 153.8, 153.8, 153.9, 154.4],
  1997: [154.4, 155, 155.4, 156.3, 156.9, 157.5, 157.5, 158.5, 159.3, 159.5, 159.6, 160],
  1998: [159.5, 160.3, 160.8, 162.6, 163.5, 163.4, 163, 163.7, 164.4, 164.5, 164.4, 164.4],
  1999: [163.4, 163.7, 164.1, 165.2, 165.6, 165.6, 165.1, 165.5, 166.2, 166.5, 166.7, 167.3],
  2000: [166.6, 167.5, 168.4, 170.1, 170.7, 171.1, 170.5, 170.5, 171.7, 171.6, 172.1, 172.2],
  2001: [171.1, 172, 172.2, 173.1, 174.2, 174.4, 173.3, 174, 174.6, 174.3, 173.6, 173.4],
  2002: [173.3, 173.8, 174.5, 175.7, 176.2, 176.2, 175.9, 176.4, 177.6, 177.9, 178.2, 178.5],
  2003: [178.4, 179.3, 179.9, 181.2, 181.5, 181.3, 181.3, 181.6, 182.5, 182.6, 182.7, 183.5],
  2004: [183.1, 183.8, 184.6, 185.7, 186.5, 186.8, 186.8, 187.4, 188.1, 188.6, 189, 189.9],
  2005: [188.9, 189.6, 190.5, 191.6, 192, 192.2, 192.2, 192.6, 193.1, 193.3, 193.6, 194.1],
  2006: [193.4, 194.2, 195, 196.5, 197.7, 198.5, 198.5, 199.2, 200.1, 200.4, 201.1, 202.7],
  2007: [201.6, 203.1, 204.4, 205.4, 206.2, 207.3, 206.1, 207.3, 208, 208.9, 209.7, 210.9],
  2008: [209.8, 211.4, 212.1, 214, 215.1, 216.8, 216.5, 217.2, 218.4, 217.7, 216, 212.9],
  2009: [210.1, 211.4, 211.3, 211.5, 212.8, 213.4, 213.4, 214.4, 215.3, 216, 216.6, 218],
  2010: [217.9, 219.2, 220.7, 222.8, 223.6, 224.1, 223.6, 224.5, 225.3, 225.8, 226.8, 228.4],
  2011: [229, 231.3, 232.5, 234.4, 235.2, 235.2, 234.7, 236.1, 237.9, 238, 238.5, 239.4],
  2012: [238, 239.9, 240.8, 242.5, 242.4, 241.8, 242.1, 243, 244.2, 245.6, 245.6, 246.8],
  2013: [245.8, 247.6, 248.7, 249.5, 250, 249.7, 249.7, 251, 251.9, 251.9, 252.1, 253.4],
  2014: [252.6, 254.2, 254.8, 255.7, 255.9, 256.3, 256, 257, 257.6, 257.7, 257.1, 257.5],
  2015: [255.4, 256.7, 257.1, 258, 258.5, 258.9, 258.6, 259.8, 259.6, 259.5, 259.8, 260.6],
  2016: [258.8, 260, 261.1, 261.4, 262.1, 263.1, 263.4, 264.4, 264.9, 264.8, 265.5, 267.1],
  2017: [265.5, 268.4, 269.3, 270.6, 271.7, 272.3, 272.9, 274.7, 275.1, 275.3, 275.8, 278.1],
  2018: [276, 278.1, 278.3, 279.7, 280.7, 281.5, 281.7, 284.2, 284.1, 284.5, 284.6, 285.6],
  2019: [283, 285, 285.1, 288.2, 289.2, 289.6, 289.5, 291.7, 291, 290.4, 291, 291.9],
  2020: [290.6, 292, 292.6, 292.6, 292.2, 292.7, 294.2, 293.3, 294.3, 294.3, 293.5, 295.4],
  2021: [294.6, 296, 296.9, 301.1, 301.9, 304, 305.5, 307.4, 308.6, 312, 314.3, 317.7],
  2022: [317.7, 320.2, 323.5, 334.6, 337.1, 340, 343.2, 345.2, 347.6, 356.2, 358.3, 360.4],
  2023: [360.3, 364.5, 367.2, 372.8, 375.3, 376.4, 374.2, 376.6, 378.4, 377.8, 377.3, 379],
  2024: [378, 381, 383, 385, 386.4, 387.3, 387.5, 389.9, 388.6, 390.7, 390.9, 392.1],
  2025: [391.7, 394, 395.3, 402.2, 402.9, 404.5, 406.2, 407.7, 406.1, 407.4, 405.6, 408.5],
  2026: [406.4, 408.2, 411.4, 414.4, 415.3, 416.5, 419.1, 421.6, 422.1, 424.5, 423.8],
}

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const RPI_YEARS = Object.keys(RPI_MONTHLY).map(Number).sort((a, b) => a - b)
const lastYear = RPI_YEARS[RPI_YEARS.length - 1]
/** Latest month with a published figure (month is 0 to 11). */
export const RPI_LATEST = { year: lastYear, month: RPI_MONTHLY[lastYear].length - 1 }
export const RPI_LATEST_LABEL = `${MONTH_NAMES[RPI_LATEST.month]} ${RPI_LATEST.year}`

export function rpiFor(year: number, month: number): number | null {
  return RPI_MONTHLY[year]?.[month] ?? null
}

/** Rent after an RPI review: the rent at the base month moved in line with the index. */
export function rpiReview(rent: number, base: { year: number; month: number }, review: { year: number; month: number }) {
  const from = rpiFor(base.year, base.month)
  const to = rpiFor(review.year, review.month)
  const months = (review.year - base.year) * 12 + review.month - base.month
  if (from === null || to === null || months <= 0) return null
  const factor = to / from
  return { from, to, factor, newRent: rent * factor, increase: rent * (factor - 1), percent: (factor - 1) * 100, perYear: (Math.pow(factor, 12 / months) - 1) * 100, years: months / 12 }
}

const gbp = (n: number) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const TABLE_YEARS = [1990, 1995, 2000, 2001, 2005, 2006, 2010, 2011, 2015, 2016, 2020, 2021]

/** What rents fixed in the same month of earlier years become at the latest index. */
export function rpiReviewTableHtml() {
  const rows = TABLE_YEARS.map((year) => {
    const r = rpiReview(100, { year, month: RPI_LATEST.month }, RPI_LATEST)!
    return `<tr><td><strong>${MONTH_NAMES[RPI_LATEST.month]} ${year}</strong></td><td>${r.from.toFixed(1)}</td><td>${r.factor.toFixed(3)}</td><td>${gbp(r.newRent)}</td><td>${gbp(250 * r.factor)}</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Rent last set</th><th>RPI then</th><th>Multiply by</th><th>£100 becomes</th><th>£250 becomes</th></tr></thead><tbody>${rows}</tbody></table>`
}
