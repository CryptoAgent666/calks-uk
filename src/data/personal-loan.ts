/**
 * Personal loan maths shared by the Personal Loan Calculator and the page's comparison table,
 * so the two cannot disagree.
 *
 * APR: a UK APR is an annual effective rate (CONC App 1.2; CONC 3.5 guidance asks for the interest
 * rate in a representative example to be the effective annual rate on the same assumptions), so the
 * monthly rate is (1 + APR)^(1/12) - 1, not APR / 12. With no fees, the APR is the interest rate.
 *
 * Early settlement: Consumer Credit Act 1974 s94 (right to settle), s95A (compensation on fixed-rate
 * loans when more than £8,000 is repaid early in 12 months: at most 1% of the amount repaid, or 0.5%
 * when a year or less of the term remains, and never more than the interest that would have been
 * paid), Consumer Credit (Early Settlement) Regulations 2004 reg 5 (settlement date 28 days after the
 * notice) and reg 6 (the lender may defer it by one month, or 30 days, when the loan runs for more
 * than a year), so the settlement figure can carry up to 28 + 30 = 58 days of interest.
 */

// Bank of England quoted household interest rates, November 2026 (Bankstats, not seasonally adjusted):
// IUMHPTL personal loan of £10,000 and IUMBX67 personal loan of £5,000.
export const BOE_LOAN_RATE_10K = 7.14
export const BOE_LOAN_RATE_5K = 11.24
export const BOE_LOAN_RATE_MONTH = 'November 2026'

/** The calculator's default APR and the page table's rate: the BoE £10,000 average, to one decimal place. */
export const DEFAULT_APR = 7.1
export const TABLE_AMOUNT = 10_000
export const TABLE_YEARS = [1, 2, 3, 5, 7]

export const S95A_THRESHOLD = 8_000
export const NOTICE_DAYS = 28
export const DEFERRAL_DAYS = 30

export function monthlyRateFromApr(aprPct: number) {
  return Math.pow(1 + aprPct / 100, 1 / 12) - 1
}

/** Equal monthly repayments, the first a month after the loan is paid out. */
export function loanCost(amount: number, aprPct: number, termMonths: number) {
  if (!(amount > 0) || !(aprPct >= 0) || !(termMonths >= 1)) return null
  const monthlyRate = monthlyRateFromApr(aprPct)
  const monthly = monthlyRate === 0
    ? amount / termMonths
    : (amount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -termMonths))
  const totalRepaid = monthly * termMonths
  return { monthly, monthlyRate, totalRepaid, totalInterest: totalRepaid - amount, amount, aprPct, termMonths }
}

/** Car finance page: monthly payment and total interest by amount and term, at the same average rate. */
export function carLoanTermTableHtml(): string {
  const years = [3, 5, 7, 10]
  const gbp = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`
  const rows = [10_000, 20_000, 25_000, 30_000, 40_000, 50_000, 70_000].map((amount) => {
    const cells = years.map((y) => {
      const c = loanCost(amount, DEFAULT_APR, y * 12)!
      return `<td>${gbp(c.monthly)} (${gbp(c.totalInterest)})</td>`
    })
    return `<tr><td>${gbp(amount)}</td>${cells.join('')}</tr>`
  })
  return `<table><thead><tr><th>Loan</th>${years.map((y) => `<th>${y} years</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`
}

/** APR page: what a £10,000 loan costs a month at a range of APRs. */
export function aprPaymentTableHtml(): string {
  const years = [3, 5]
  const gbp = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`
  const rows = [DEFAULT_APR, 9, 12, 15, 19, 25, 35, 50].map((apr) => {
    const cells = years.map((y) => {
      const c = loanCost(10_000, apr, y * 12)!
      return `<td>${gbp(c.monthly)} (${gbp(c.totalInterest)})</td>`
    })
    return `<tr><td><strong>${apr}%</strong></td><td>${(monthlyRateFromApr(apr) * 100).toFixed(2)}%</td>${cells.join('')}</tr>`
  })
  return `<table><thead><tr><th>APR</th><th>Monthly rate</th>${years.map((y) => `<th>Over ${y} years</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table><p class="text-xs text-muted-foreground mt-2">Monthly payment, with the total interest in brackets, no fees. ${DEFAULT_APR}% is the Bank of England's average quoted rate on £10,000 in ${BOE_LOAN_RATE_MONTH}, to one decimal place. For £5,000 at the same APR, halve the figures. For another amount or term, use the <a href="/calculator/personal-loan-calculator/" class="text-primary underline">personal loan calculator</a>.</p>`
}

/** Balance left straight after the k-th monthly repayment. */
export function balanceAfter(amount: number, aprPct: number, termMonths: number, k: number) {
  const c = loanCost(amount, aprPct, termMonths)
  if (!c) return 0
  if (k <= 0) return amount
  if (k >= termMonths) return 0
  const i = c.monthlyRate
  if (i === 0) return amount - c.monthly * k
  const g = Math.pow(1 + i, k)
  return Math.max(0, amount * g - (c.monthly * (g - 1)) / i)
}

/**
 * Settling the whole loan straight after the k-th repayment. Upper bounds: the lender may charge
 * interest up to the deferred settlement date and, on a fixed-rate loan above the s95A threshold,
 * claim compensation up to the cap. A lender can charge less, so the saving is a minimum.
 */
export function earlySettlement(amount: number, aprPct: number, termMonths: number, k: number) {
  const c = loanCost(amount, aprPct, termMonths)
  if (!c || k < 1 || k >= termMonths) return null
  const balance = balanceAfter(amount, aprPct, termMonths, k)
  const remainingPayments = c.monthly * (termMonths - k)
  const interestIfContinue = Math.max(0, remainingPayments - balance)
  const days = NOTICE_DAYS + (termMonths > 12 ? DEFERRAL_DAYS : 0)
  // The rebate can never be negative, so the settlement figure before compensation stays within the payments left
  const extraInterest = Math.min(interestIfContinue, balance * (Math.pow(1 + aprPct / 100, days / 365) - 1))
  const monthsLeft = termMonths - k
  // s95A(3)-(4): the lower of 1% (0.5% with a year or less left) of the amount repaid and the interest that would have been paid
  const payment = balance + extraInterest
  const compensationPct = payment > S95A_THRESHOLD ? (monthsLeft > 12 ? 0.01 : 0.005) : 0
  const compensation = Math.min(payment * compensationPct, interestIfContinue)
  const settlementFigure = payment + compensation
  return {
    balance, remainingPayments, interestIfContinue, days, extraInterest,
    compensationPct: compensationPct * 100, compensation, settlementFigure,
    minimumSaving: remainingPayments - settlementFigure,
  }
}

const gbp2 = (n: number) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Debt consolidation page: monthly payment and total interest by loan size and term, at the same average rate. */
export function consolidationLoanTableHtml(): string {
  const years = [3, 5, 7, 10]
  const gbp = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`
  const rows = [10_000, 15_000, 20_000, 25_000].map((amount) => {
    const cells = years.map((y) => {
      const c = loanCost(amount, DEFAULT_APR, y * 12)!
      return `<td>${gbp(c.monthly)} (${gbp(c.totalInterest)})</td>`
    })
    return `<tr><td><strong>${gbp(amount)}</strong></td>${cells.join('')}</tr>`
  })
  return `<table><thead><tr><th>Loan</th>${years.map((y) => `<th>${y} years</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table><p class="text-xs text-muted-foreground mt-2">Monthly payment, with the total interest in brackets, at ${DEFAULT_APR}% APR: the Bank of England's average quoted rate on a £10,000 personal loan in ${BOE_LOAN_RATE_MONTH}, to one decimal place. Your own rate may be higher. A longer term cuts the payment but adds interest.</p>`
}

/** Static comparison table for the page (server-rendered): TABLE_AMOUNT at DEFAULT_APR over TABLE_YEARS. */
export function personalLoanTermTableHtml() {
  const rows = TABLE_YEARS.map((y) => {
    const c = loanCost(TABLE_AMOUNT, DEFAULT_APR, y * 12)!
    return `<tr><td><strong>${y} year${y === 1 ? '' : 's'}</strong> (${y * 12} months)</td><td><strong>${gbp2(c.monthly)}</strong></td><td>${gbp2(c.totalRepaid)}</td><td>${gbp2(c.totalInterest)}</td></tr>`
  }).join('')
  return `<table><thead><tr><th>Term</th><th>Monthly repayment</th><th>Total payable</th><th>Total interest</th></tr></thead><tbody>${rows}</tbody></table><p class="text-xs text-muted-foreground mt-2">£${TABLE_AMOUNT.toLocaleString('en-GB')} at ${DEFAULT_APR}% APR, fixed, no fees, equal monthly repayments starting a month after the loan is paid out. ${DEFAULT_APR}% is the Bank of England's average quoted rate on a £10,000 personal loan in ${BOE_LOAN_RATE_MONTH} (${BOE_LOAN_RATE_10K}%), to one decimal place. Totals are worked out before the monthly payment is rounded to the penny, so a lender's final payment may differ by a few pence.</p>`
}
