/**
 * PAYE building blocks for 2026/27 (6 April 2026 to 5 April 2027), shared by the bonus tax and
 * company car tax calculators and by the copy on those pages, so the worked examples and the tools
 * always agree.
 *
 * Every figure is from gov.uk "Rates and thresholds for employers 2026 to 2027" (checked 3 December
 * 2026): personal allowance £12,570 (£242 a week, £1,048 a month); rUK bands 20% to £37,700, 40% to
 * £125,140, 45% above; Scottish bands 19% to £3,967, 20% to £16,956, 21% to £31,092, 42% to
 * £62,430, 45% to £125,140, 48% above (all on income above the allowance); employee Class 1 NI 8%
 * between the primary threshold (£242 / £1,048 / £12,570) and the upper earnings limit (£967 /
 * £4,189 / £50,270), 2% above; student loan thresholds per year, month and week as published there.
 * Allowance taper: gov.uk/income-tax-rates (£1 for every £2 of adjusted net income over £100,000).
 */

export type TaxRegion = 'ruk' | 'scotland'
export type PayFrequency = 'monthly' | 'weekly'

export const PERSONAL_ALLOWANCE = 12_570
export const TAPER_START = 100_000
export const TAPER_END = TAPER_START + PERSONAL_ALLOWANCE * 2 // 125,140

/** Bands as widths of TAXABLE income (income above the allowance). */
export const RUK_BANDS = [
  { rate: 0.2, width: 37_700 },
  { rate: 0.4, width: 125_140 - 37_700 },
  { rate: 0.45, width: Infinity },
]
export const SCOTTISH_BANDS = [
  { rate: 0.19, width: 3_967 },
  { rate: 0.2, width: 16_956 - 3_967 },
  { rate: 0.21, width: 31_092 - 16_956 },
  { rate: 0.42, width: 62_430 - 31_092 },
  { rate: 0.45, width: 125_140 - 62_430 },
  { rate: 0.48, width: Infinity },
]

/** Personal Allowance after the taper on adjusted net income. */
export function personalAllowance(adjustedNetIncome: number): number {
  if (adjustedNetIncome <= TAPER_START) return PERSONAL_ALLOWANCE
  return Math.max(0, PERSONAL_ALLOWANCE - Math.floor((adjustedNetIncome - TAPER_START) / 2))
}

/**
 * Annual income tax on `income`. The allowance comes from `allowance` when given (to model a tax
 * code that has not caught up with the income), otherwise from the taper on the income itself.
 */
export function incomeTax(income: number, region: TaxRegion = 'ruk', allowance?: number): number {
  const pa = allowance ?? personalAllowance(income)
  let remaining = Math.max(0, income - pa)
  let tax = 0
  for (const band of region === 'scotland' ? SCOTTISH_BANDS : RUK_BANDS) {
    const slice = Math.min(remaining, band.width)
    tax += slice * band.rate
    remaining -= slice
    if (remaining <= 0) break
  }
  return tax
}

/** Employee Class 1 NI thresholds for each earnings period. Directors use the annual period. */
export const NI_PERIODS = {
  monthly: { periods: 12, pt: 1_048, uel: 4_189 },
  weekly: { periods: 52, pt: 242, uel: 967 },
  annual: { periods: 1, pt: 12_570, uel: 50_270 },
} as const
export const NI_MAIN_RATE = 0.08
export const NI_UPPER_RATE = 0.02

/** Employee Class 1 NI on one earnings period's pay. */
export function employeeNI(pay: number, period: keyof typeof NI_PERIODS): number {
  const { pt, uel } = NI_PERIODS[period]
  if (pay <= pt) return 0
  return (Math.min(pay, uel) - pt) * NI_MAIN_RATE + Math.max(0, pay - uel) * NI_UPPER_RATE
}

/** Take-home pay by salary for the take-home pay page: income tax and employee NI only, no pension or student loan. */
export function takeHomeTableHtml(): string {
  const gbp = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`
  const rows = [25_000, 27_000, 30_000, 35_000, 40_000, 45_000, 50_000, 60_000, 70_000, 80_000, 100_000, 125_000].map((s) => {
    const tax = incomeTax(s)
    const ni = employeeNI(s, 'annual')
    const net = s - tax - ni
    const scot = s - incomeTax(s, 'scotland') - ni
    return `<tr><td>${gbp(s)}</td><td>${gbp(tax)}</td><td>${gbp(ni)}</td><td><strong>${gbp(net)}</strong></td><td>${gbp(net / 12)}</td><td>${gbp(scot / 12)}</td></tr>`
  })
  return `<table><thead><tr><th>Salary</th><th>Income tax</th><th>National Insurance</th><th>Take-home a year</th><th>A month</th><th>A month in Scotland</th></tr></thead><tbody>${rows.join('')}</tbody></table><p>With no pension contribution or student loan. All but the last column are for England, Wales and Northern Ireland.</p>`
}

/** Student and postgraduate loan thresholds 2026/27, as gov.uk publishes them for each period. */
export const STUDENT_LOANS = {
  none: { label: 'No student loan', annual: 0, monthly: 0, weekly: 0, rate: 0 },
  plan1: { label: 'Plan 1', annual: 26_900, monthly: 2_241.66, weekly: 517.3, rate: 0.09 },
  plan2: { label: 'Plan 2', annual: 29_385, monthly: 2_448.75, weekly: 565.09, rate: 0.09 },
  plan4: { label: 'Plan 4 (Scotland)', annual: 33_795, monthly: 2_816.25, weekly: 649.9, rate: 0.09 },
  plan5: { label: 'Plan 5', annual: 25_000, monthly: 2_083.33, weekly: 480.76, rate: 0.09 },
} as const
export const POSTGRAD_LOAN = { label: 'Postgraduate Loan', annual: 21_000, monthly: 1_750, weekly: 403.84, rate: 0.06 } as const
export type StudentLoanPlan = keyof typeof STUDENT_LOANS

/**
 * Loan deduction for one earnings period. Repayment Regulations 2009 reg 44: 9% (6% postgraduate)
 * of earnings above the period threshold, pence ignored.
 */
export function loanDeduction(
  pay: number,
  loan: { annual: number; monthly: number; weekly: number; rate: number },
  period: keyof typeof NI_PERIODS,
): number {
  if (loan.rate === 0) return 0
  const threshold = period === 'annual' ? loan.annual : loan[period]
  return Math.floor(Math.max(0, pay - threshold) * loan.rate)
}
