/**
 * Scottish Income Tax: 2026/27 in force, 2027/28 as proposed in the Scottish Budget of
 * 3 December 2026.
 *
 * Bands are limits of TAXABLE income (after the Personal Allowance), as the Scottish Rate
 * Resolution sets them. With the full £12,570 allowance they match the gross figures on
 * gov.scot; when the allowance tapers above £100,000 every threshold moves down with it.
 *
 * WHEN THE SCOTTISH PARLIAMENT PASSES THE 2027/28 RATE RESOLUTION: change SCOTTISH_2027_28_STATUS
 * and the "proposed" wording on the Scottish income tax, landlord tax and Budget 2026 pages.
 */

import { ukIncomeTax, ukPersonalAllowance } from '../utils'

export const SCOTTISH_BUDGET_2027_28_URL =
  'https://www.gov.scot/publications/scottish-income-tax-2027-to-2028-technical-factsheet/'
export const SCOTTISH_2027_28_STATUS = 'proposed in the Scottish Budget of 3 December 2026, not yet passed by the Scottish Parliament'

export type ScottishYear = '2026/27' | '2027/28'

export interface ScottishBand {
  name: string
  /** Rate on pay, pensions and self-employment. */
  rate: number
  /** Rate on property income. The same as `rate` in 2026/27; 6 points higher in 2027/28. */
  propertyRate: number
  /** Upper limit of the band in taxable income. */
  to: number
}

export const SCOTTISH_BANDS: Record<ScottishYear, ScottishBand[]> = {
  '2026/27': [
    { name: 'Starter', rate: 0.19, propertyRate: 0.19, to: 3_967 },
    { name: 'Basic', rate: 0.2, propertyRate: 0.2, to: 16_956 },
    { name: 'Intermediate', rate: 0.21, propertyRate: 0.21, to: 31_092 },
    { name: 'Higher', rate: 0.42, propertyRate: 0.42, to: 62_430 },
    { name: 'Advanced', rate: 0.45, propertyRate: 0.45, to: 125_140 },
    { name: 'Top', rate: 0.48, propertyRate: 0.48, to: Infinity },
  ],
  // gov.scot factsheet tables 1 and 2: £16,676 / £30,117 / £43,662 / £75,000 / £125,140 less £12,570.
  '2027/28': [
    { name: 'Starter', rate: 0.19, propertyRate: 0.25, to: 4_106 },
    { name: 'Basic', rate: 0.2, propertyRate: 0.26, to: 17_547 },
    { name: 'Intermediate', rate: 0.21, propertyRate: 0.27, to: 31_092 },
    { name: 'Higher', rate: 0.42, propertyRate: 0.48, to: 62_430 },
    { name: 'Advanced', rate: 0.45, propertyRate: 0.51, to: 125_140 },
    { name: 'Top', rate: 0.48, propertyRate: 0.54, to: Infinity },
  ],
}

/** Tax on the slice of taxable income between `from` and `to`, at the main or the property rates. */
export function scottishSliceTax(from: number, to: number, year: ScottishYear, kind: 'rate' | 'propertyRate' = 'rate'): number {
  let tax = 0
  let start = 0
  for (const band of SCOTTISH_BANDS[year]) {
    const slice = Math.min(to, band.to) - Math.max(from, start)
    if (slice > 0) tax += slice * band[kind]
    start = band.to
  }
  return tax
}

export type TaxRegion = 'ruk' | 'scotland'

/** 2026/27 Income Tax on pay or profits where the reader lives. Dividends and savings are taxed at UK rates everywhere. */
export function incomeTaxFor(region: TaxRegion, gross: number, pa: number = ukPersonalAllowance(gross)): number {
  return region === 'scotland' ? scottishSliceTax(0, Math.max(0, gross - pa), '2026/27') : ukIncomeTax(gross, pa)
}

export const regionLabel = (region: TaxRegion) => (region === 'scotland' ? 'Scotland' : 'England, Wales and Northern Ireland')

/** Static table for the page: gross bands with the full £12,570 allowance, and both sets of 2027/28 rates. */
export function scottishBandsTableHtml(): string {
  const PA = 12_570
  const n = (v: number) => `£${v.toLocaleString('en-GB')}`
  const pct = (v: number) => `${Math.round(v * 100)}%`
  // The Top rate threshold is £125,140 of taxable income; at that income there is no allowance left to add.
  const upper = (b: ScottishBand) => (b.to === 125_140 ? 125_140 : b.to + PA)
  const range = (bands: ScottishBand[], i: number) => {
    const from = i === 0 ? PA + 1 : upper(bands[i - 1]) + 1
    return bands[i].to === Infinity ? `Over ${n(from - 1)}` : `${n(from)} to ${n(upper(bands[i]))}`
  }
  const now = SCOTTISH_BANDS['2026/27']
  const next = SCOTTISH_BANDS['2027/28']
  const rows = now
    .map((b, i) => `<tr><td><strong>${b.name}</strong></td><td>${range(now, i)}</td><td>${range(next, i)}</td><td>${pct(b.rate)}</td><td>${pct(next[i].propertyRate)}</td></tr>`)
    .join('')
  return `<table><thead><tr><th>Band</th><th>2026/27</th><th>2027/28 (proposed)</th><th>Rate, both years</th><th>Rent, 2027/28</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs text-muted-foreground mt-2">Gross income with the full £12,570 Personal Allowance. In 2026/27 rent is taxed at the same rates as pay. 2027/28 figures are ${SCOTTISH_2027_28_STATUS}. Source: <a href="${SCOTTISH_BUDGET_2027_28_URL}" target="_blank" rel="noopener noreferrer" class="text-primary underline">gov.scot factsheet</a>.</p>`
}
