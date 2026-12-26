/**
 * Average UK mortgage rates, one place for every page that quotes them.
 *
 * Source: Moneyfacts UK Mortgage Trends Treasury Report, published in the first two weeks of each
 * month with figures for the first available day of that month:
 * https://www.moneyfactsgroup.co.uk/media-centre/group/
 *
 * Monthly roll: change the figures, `asOf` and `month` here. Payments in the text are worked out from
 * them. If `two` changes, also run again the examples that depend on a whole model at that rate:
 * rent-vs-buy (example and FAQ on years to stay) and shared-ownership-affordability (example).
 */
export const MORTGAGE_AVG = {
  month: 'December 2026',
  asOf: 'at the start of December 2026',
  /** All deposits, residential, per cent */
  two: 5.97,
  five: 5.98,
  /** By loan-to-value: average two-year and five-year fix */
  ltv: {
    60: { two: 5.42, five: 5.6 },
    90: { two: 6.2, five: 6.1 },
    95: { two: 6.36, five: 6.3 },
  },
  twoYearTracker: 4.88,
  sourceUrl: 'https://www.moneyfactsgroup.co.uk/media-centre/group/a-tale-of-two-halves-for-the-mortgage-market/',
} as const

/** Average standard variable rate, Moneyfacts */
export const SVR_AVG = { rate: 7.34, asOf: 'in mid-December 2026' } as const

/**
 * Overall averages from the same Moneyfacts release as the SVR, for the remortgage and mortgage interest
 * rate pages, which compare a fix with the SVR: https://moneyfactsgroup.co.uk/media-centre/consumer/
 */
export const MORTGAGE_LATEST = { asOf: 'on 17 December 2026', two: 5.95, five: 5.94 } as const

export const ratePct = (rate: number) => `${rate.toFixed(2)}%`

/** Monthly repayment on a loan at one rate for the whole term */
export function mortgagePayment(loan: number, ratePercent: number, years: number): number {
  const r = ratePercent / 1200
  const n = years * 12
  if (n <= 0) return 0
  return r > 0 ? (loan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1) : loan / n
}

/** Loan that a monthly payment repays at one rate over the term */
export function loanForPayment(monthly: number, ratePercent: number, years: number): number {
  const one = mortgagePayment(1, ratePercent, years)
  return one > 0 ? monthly / one : 0
}

/** "£1,285" */
export const wholePounds = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`

/** "£1,526.27" */
export const poundsPence = (n: number) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** Interest charged in the first 12 months of a repayment mortgage */
export function firstYearInterest(loan: number, ratePercent: number, years: number): number {
  const pay = mortgagePayment(loan, ratePercent, years)
  let balance = loan
  let interest = 0
  for (let m = 0; m < 12; m++) {
    const i = (balance * ratePercent) / 1200
    interest += i
    balance += i - pay
  }
  return interest
}
