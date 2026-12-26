/**
 * Bonus tax maths for 2026/27, shared by BonusTaxCalculator.tsx and the bonus-tax page copy
 * (calculator-content.ts, faqs.ts), so the worked examples are the calculator's own output.
 *
 * - Income tax is marginal and annual: tax on salary + bonus less tax on salary alone, with the
 *   Personal Allowance tapered on the total (the 60% band between £100,000 and £125,140; 67.5% in
 *   Scotland, where that slice sits in the 45% advanced band). That is where cumulative PAYE ends up
 *   by 5 April.
 * - PAYE only knows the tax code. If the code still carries the allowance that fits the salary, the
 *   payroll takes the band rate on the bonus and the allowance lost to the bonus is collected later
 *   (new tax code, P800 or Self Assessment). `taperLater` is that part.
 * - Employee NI and student loan deductions are worked out on each pay period on its own (directors:
 *   annual earnings period), so a bonus month pays them on the whole month and nothing evens out.
 * - A bonus sacrificed into a pension before it is paid is free of tax, NI and student loan; HMRC's
 *   salary sacrifice guidance gives the £5,000 bonus into a pension example. Until 5 April 2029 there
 *   is no NI cap on that (NICs (Employer Pensions Contributions) Act 2026 caps the NI-free amount at
 *   £2,000 a year from 2029-30).
 */
import {
  incomeTax,
  employeeNI,
  loanDeduction,
  personalAllowance,
  NI_PERIODS,
  STUDENT_LOANS,
  POSTGRAD_LOAN,
  TAPER_START,
  TAPER_END,
  type TaxRegion,
  type PayFrequency,
  type StudentLoanPlan,
} from './uk-paye'

export interface BonusInputs {
  /** Annual salary (taxable pay after any existing salary sacrifice). */
  salary: number
  bonus: number
  /** Part of the bonus sacrificed into a pension before it is paid. */
  sacrifice?: number
  frequency?: PayFrequency
  director?: boolean
  region?: TaxRegion
  plan?: StudentLoanPlan
  postgrad?: boolean
}

function deductions(salary: number, cashBonus: number, i: Required<Omit<BonusInputs, 'salary' | 'bonus' | 'sacrifice'>>) {
  const period = i.director ? 'annual' : i.frequency
  const periods = NI_PERIODS[i.frequency].periods
  const periodPay = salary / periods
  // Earnings period pay without and with the bonus (directors: the whole year)
  const base = i.director ? salary : periodPay
  const withBonus = base + cashBonus
  const loans = [STUDENT_LOANS[i.plan], ...(i.postgrad ? [POSTGRAD_LOAN] : [])]
  const loanOn = (pay: number) => loans.reduce((s, l) => s + loanDeduction(pay, l, period), 0)

  const tax = incomeTax(salary + cashBonus, i.region) - incomeTax(salary, i.region)
  // PAYE with the allowance that fits the salary alone (a code that has not seen the bonus)
  const salaryAllowance = personalAllowance(salary)
  const payeTax = incomeTax(salary + cashBonus, i.region, salaryAllowance) - incomeTax(salary, i.region, salaryAllowance)
  const ni = employeeNI(withBonus, period) - employeeNI(base, period)
  const sl = loanOn(withBonus) - loanOn(base)
  return { tax, payeTax, ni, sl, periodPay, loanOn, period, periods }
}

export function bonusTax(input: BonusInputs) {
  const i = {
    frequency: input.frequency ?? 'monthly',
    director: input.director ?? false,
    region: input.region ?? 'ruk',
    plan: input.plan ?? 'none',
    postgrad: input.postgrad ?? false,
  } as const
  const salary = Math.max(0, input.salary)
  const bonus = Math.max(0, input.bonus)
  const sacrifice = Math.min(Math.max(0, input.sacrifice ?? 0), bonus)
  const cashBonus = bonus - sacrifice

  const d = deductions(salary, cashBonus, i)
  const totalDeductions = d.tax + d.ni + d.sl
  const netBonus = cashBonus - totalDeductions

  // Same bonus with nothing sacrificed, to price the sacrifice
  const noSac = sacrifice > 0 ? deductions(salary, bonus, i) : d
  const netNoSacrifice = bonus - noSac.tax - noSac.ni - noSac.sl
  const sacrificeCost = netNoSacrifice - netBonus // take-home given up for `sacrifice` in the pension

  // A normal pay period: tax on the cumulative (annual) basis, NI and loans on the period
  const normalTax = incomeTax(salary, i.region) / d.periods
  const normalNI = i.director ? employeeNI(salary, 'annual') / d.periods : employeeNI(d.periodPay, i.frequency)
  const normalSL = i.director ? d.loanOn(salary) / d.periods : d.loanOn(d.periodPay)
  const normalNet = d.periodPay - normalTax - normalNI - normalSL

  const income = salary + cashBonus
  // Bonus to sacrifice to bring income back to £100,000 (restores the whole allowance)
  // (0 when the salary alone is over £100,000: the bonus cannot do it, so the tool says what else is needed)
  const sacrificeToRestore = salary > TAPER_START ? 0 : Math.max(0, income - TAPER_START)

  return {
    salary,
    bonus,
    sacrifice,
    cashBonus,
    income,
    taxOnBonus: d.tax,
    payeTaxOnBonus: d.payeTax,
    taperLater: d.tax - d.payeTax,
    niOnBonus: d.ni,
    slOnBonus: d.sl,
    totalDeductions,
    netBonus,
    effectiveRate: cashBonus > 0 ? totalDeductions / cashBonus : 0,
    netNoSacrifice,
    sacrificeCost,
    sacrificeToRestore,
    allowance: personalAllowance(income),
    salaryOverTaper: salary > TAPER_START,
    crossesTaperStart: salary <= TAPER_START && income > TAPER_START,
    inTaperBand: income > TAPER_START && salary < TAPER_END,
    periodPay: d.periodPay,
    normalNet,
    bonusPeriodGross: d.periodPay + cashBonus,
    bonusPeriodNet: normalNet + netBonus,
    periods: d.periods,
  }
}

export type BonusResult = ReturnType<typeof bonusTax>
