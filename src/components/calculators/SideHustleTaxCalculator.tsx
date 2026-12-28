import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'
import { class4WithAnnualMaximum } from '@/utils/class4'
import { SA_YEARS, SA_YEAR_IDS, incomeTaxOnTaxable, paymentsOnAccount, personalAllowance, type SaYearId } from '@/data/self-assessment'
import { STUDENT_LOAN_PLANS, type PlanId } from '@/data/second-job'

const TRADING_ALLOWANCE = 1_000 // 2025/26 and 2026/27
const CHILD_BENEFIT_CHARGE_FROM = 60_000

// 2025/26 student loan thresholds: gov.uk/guidance/previous-annual-repayment-thresholds. Plan 5
// repayments only began on 6 April 2026. The 2026/27 figures are STUDENT_LOAN_PLANS.
const LOAN_THRESHOLDS_2025_26: Record<PlanId, number> = {
  none: 0,
  plan1: 26_065,
  plan2: 28_470,
  plan4: 32_745,
  plan5: Infinity,
  postgrad: 21_000,
}

// Income tax bands for both years, Scottish ones included, come from src/data/self-assessment.ts
const incomeTax = (income: number, scottish: boolean, year: SaYearId) =>
  incomeTaxOnTaxable(income - personalAllowance(income), scottish, year)

// Student loan HMRC adds through the return: repayments on all earnings, less what the employer
// already takes from the salary. Whole pounds, as HMRC rounds them down.
function loanOnProfit(salary: number, profit: number, plan: PlanId, year: SaYearId) {
  const { threshold, rate } = STUDENT_LOAN_PLANS[plan]
  const t = year === '2025-26' ? LOAN_THRESHOLDS_2025_26[plan] : threshold
  const due = (pay: number) => Math.floor(Math.max(0, pay - t) * rate)
  return due(salary + profit) - due(salary)
}

function calculate(income: number, employmentIncome: number, expenses: number, useAllowance: boolean, scottish: boolean, year: SaYearId = '2026-27', plan: PlanId = 'none', overPensionAge = false) {
  const taxFree = useAllowance ? TRADING_ALLOWANCE : expenses
  // Gross trading income of £1,000 or less is fully relieved whichever option is picked
  const withinAllowance = income <= TRADING_ALLOWANCE
  const taxableProfit = withinAllowance ? 0 : Math.max(0, income - taxFree)
  const totalIncome = employmentIncome + taxableProfit

  // Tax on salary alone vs salary + side profit, each with its own Personal Allowance taper,
  // so side income that pushes you into £100k-£125,140 shows the real 60% marginal rate.
  const empTax = incomeTax(employmentIncome, scottish, year)
  const totalTax = incomeTax(totalIncome, scottish, year)

  const extraTax = totalTax - empTax

  // Class 4 NI on side hustle profit, limited by the annual maximum for Class 1 paid on the salary.
  // None from the 6 April after State Pension age.
  const { class4, uncapped: class4Uncapped, capped: class4Capped } = class4WithAnnualMaximum(overPensionAge ? 0 : taxableProfit, employmentIncome)

  const studentLoan = loanOnProfit(employmentIncome, taxableProfit, plan, year)
  const totalOwed = extraTax + class4 + studentLoan
  // Each payment on account towards next year. Student loan repayments are left out of the sum.
  const onAccount = paymentsOnAccount(totalTax + class4, empTax).each
  // Money actually spent comes out whichever option sets the taxable profit; the allowance itself is not a cost
  const keepFromSideHustle = income - expenses - totalOwed

  // The reporting test looks at gross income, before any expenses
  return { income, taxableProfit, totalIncome, payeTax: empTax, extraTax, studentLoan, class4, class4Uncapped, class4Capped, totalOwed, onAccount, keepFromSideHustle, taxFree, withinAllowance, needsSelfAssessment: !withinAllowance, effectiveRate: income > 0 ? (totalOwed / income) * 100 : 0 }
}

// Which option leaves less to pay on these figures, and by how much
function compareOptions(income: number, employmentIncome: number, expenses: number, scottish: boolean, year: SaYearId = '2026-27', plan: PlanId = 'none', overPensionAge = false) {
  const allowance = calculate(income, employmentIncome, expenses, true, scottish, year, plan, overPensionAge)
  const actual = calculate(income, employmentIncome, expenses, false, scottish, year, plan, overPensionAge)
  return {
    allowanceProfit: allowance.taxableProfit,
    actualProfit: actual.taxableProfit,
    saving: Math.abs(allowance.totalOwed - actual.totalOwed),
    better: expenses > TRADING_ALLOWANCE ? 'actual' : expenses < TRADING_ALLOWANCE ? 'allowance' : 'same',
  }
}

export default function SideHustleTaxCalculator() {
  const [income, setIncome] = useState('')
  const [empIncome, setEmpIncome] = useState('35000')
  const [expenses, setExpenses] = useState('200')
  const [useAllowance, setUseAllowance] = useState(true)
  const [scotland, setScotland] = useState(false)
  const [yearId, setYearId] = useState<SaYearId>('2026-27')
  const [plan, setPlan] = useState<PlanId>('none')
  const [pensionAge, setPensionAge] = useState(false)

  const i = Math.max(0, parseFloat(income.replace(/[£,\s]/g, '')) || 0)
  const e = Math.max(0, parseFloat(empIncome.replace(/[£,\s]/g, '')) || 0)
  const ex = Math.max(0, parseFloat(expenses.replace(/[£,\s]/g, '')) || 0)
  const year = SA_YEARS[yearId]
  const result = useMemo(() => calculate(i, e, ex, useAllowance, scotland, yearId, plan, pensionAge), [i, e, ex, useAllowance, scotland, yearId, plan, pensionAge])
  // A blank box is not a 0: the pay from the job uses up the tax-free allowance first
  const needsJob = empIncome.trim() === ''
  const options = useMemo(() => compareOptions(i, e, ex, scotland, yearId, plan, pensionAge), [i, e, ex, scotland, yearId, plan, pensionAge])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Side Hustle Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="5,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Side Hustle Income" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Employment Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={empIncome} onChange={(e) => setEmpIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Employment Income" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Actual Expenses</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={expenses} onChange={(e) => setExpenses(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Actual Expenses" /></div></div>
        <div className="sm:col-span-2"><label htmlFor="sh-year" className="block text-sm font-medium mb-2">Tax Year</label><select id="sh-year" value={yearId} onChange={(e) => setYearId(e.target.value as SaYearId)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Tax Year">{SA_YEAR_IDS.map((id) => <option key={id} value={id}>{SA_YEARS[id].label}, due {SA_YEARS[id].deadline}</option>)}</select></div>
        <div className="sm:col-span-2"><label htmlFor="sh-loan" className="block text-sm font-medium mb-2">Student Loan</label><select id="sh-loan" value={plan} onChange={(e) => setPlan(e.target.value as PlanId)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Student Loan">{(Object.keys(STUDENT_LOAN_PLANS) as PlanId[]).map((id) => <option key={id} value={id}>{STUDENT_LOAN_PLANS[id].name}</option>)}</select></div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button aria-pressed={useAllowance} onClick={() => setUseAllowance(true)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${useAllowance ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>£1,000 Trading Allowance</button>
        <button aria-pressed={!useAllowance} onClick={() => setUseAllowance(false)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${!useAllowance ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>Claim Actual Expenses</button>
      </div>

      {i > TRADING_ALLOWANCE && !needsJob && (
        <p className="text-sm text-muted-foreground">
          {options.better === 'same'
            ? 'Both options leave the same taxable profit on these figures.'
            : options.better === 'actual'
              ? `Better on these figures: actual expenses, with ${formatCurrency(options.actualProfit)} taxable instead of ${formatCurrency(options.allowanceProfit)}, saving ${formatCurrency(options.saving)}.`
              : `Better on these figures: the trading allowance, with ${formatCurrency(options.allowanceProfit)} taxable instead of ${formatCurrency(options.actualProfit)}, saving ${formatCurrency(options.saving)}.`}
        </p>
      )}

      {i > 0 && ex > i && (
        <p className="text-sm">
          Your expenses are {formatCurrency(ex - i)} more than your income, which is a loss. If you claim actual expenses and run the trade as a business, not a hobby, you may be able to set the loss against your salary for the same year or the year before and get tax back. Claim it on your tax return. The law gives you until {year.nextDeadline}{yearId === '2025-26' ? `, but HMRC's 2026 helpsheet says ${year.deadline}, so do not wait` : ''}. HMRC can limit the relief if you spend under 10 hours a week on the trade: see <a href="https://www.gov.uk/government/publications/losses-hs227-self-assessment-helpsheet" target="_blank" rel="noopener noreferrer" className="text-primary underline">helpsheet HS227</a>.
        </p>
      )}

      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={scotland} onChange={(e) => setScotland(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I pay Scottish Income Tax (Class 4 NI is the same across the UK)</span></label>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={pensionAge} onChange={(e) => setPensionAge(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I reached State Pension age before 6 April {yearId.slice(0, 4)} (no Class 4 NI)</span></label>

      {i > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          {result.withinAllowance ? (
            <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center">
              <p className="text-lg font-bold text-green-700 dark:text-green-400">No Tax to Pay!</p>
              <p className="text-sm text-muted-foreground mt-1">Gross side hustle income of £1,000 or less is covered by the trading allowance, so normally there is nothing to report.</p>
            </div>
          ) : needsJob ? (
            <p className="text-sm text-muted-foreground" role="status">Enter your employment income to see the tax. If you have a pension, add it here too. Type 0 only if you have neither.</p>
          ) : (
            <>
              <div className="rounded-2xl bg-primary/10 p-6 text-center">
                <p className="text-sm text-muted-foreground">You Keep</p>
                <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.keepFromSideHustle)}</p>
                <p className="text-sm text-muted-foreground mt-1">of {formatCurrency(i)} &middot; {plan === 'none' ? 'Tax rate' : 'Tax and loan rate'}: {formatPercent(result.effectiveRate)}</p>
              </div>
              <table className="w-full text-sm">
                <tbody>
                  <tr className="border-b border-border/50"><td className="py-2">Side hustle income</td><td className="text-right tabular-nums">{formatCurrency(i)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-2 text-muted-foreground">Taxable profit (after {useAllowance ? 'Trading Allowance' : 'expenses'})</td><td className="text-right tabular-nums text-muted-foreground">{formatCurrency(result.taxableProfit)}</td></tr>
                  {ex > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Expenses you paid</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(ex)}</td></tr>}
                  <tr className="border-b border-border/50"><td className="py-2 text-destructive">Extra Income Tax</td><td className="text-right tabular-nums text-destructive">{result.extraTax > 0 ? '-' : ''}{formatCurrency(result.extraTax)}</td></tr>
                  {result.class4 > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Class 4 NI</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.class4)}</td></tr>}
                  {result.studentLoan > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Student loan on the profit</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.studentLoan)}</td></tr>}
                  <tr className="font-semibold"><td className="py-2 text-primary">You Keep</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.keepFromSideHustle)}</td></tr>
                </tbody>
              </table>
              {result.totalOwed > 0 && (
                <p className="text-sm">
                  Due by {year.deadline}: <strong>{formatCurrency(result.totalOwed + result.onAccount)}</strong>.{' '}
                  {result.onAccount > 0
                    ? `That is this bill plus a first payment on account of ${formatCurrency(result.onAccount)} towards ${year.nextLabel}, and another ${formatCurrency(result.onAccount)} is due by ${year.julyPayment}. Any payments on account you already made for ${year.label} come off the first figure.`
                    : `There is no payment on account, because the ${result.studentLoan > 0 ? 'Income Tax and Class 4 NI in the bill come to less than' : 'bill is under'} £1,000 or more than 80% of your tax goes through PAYE.`}
                </p>
              )}
              {result.totalOwed > 0 && result.totalOwed < 3_000 && result.totalOwed <= result.payeTax && <p className="text-sm">HMRC normally collects a bill under £3,000 through your tax code instead if your online return is in by 30 December {year.paperDeadline.slice(-4)}. Then this bill is not due in January and does not lead to payments on account. If you would rather pay it directly, say so on the return. File after that date and it is due by {year.deadline}.</p>}
              {result.class4Capped && <p className="text-xs text-muted-foreground">Class 4 is shown after the annual maximum, because you also pay Class 1 NI on your salary (assumed to be one job for the whole year). Without it the figure would be {formatCurrency(result.class4Uncapped)}. HMRC's manual says any Class 4 paid above the maximum is due back as a refund. A pension has no National Insurance, so if that income is a pension, the higher figure applies.</p>}
              {plan === 'plan5' && yearId === '2025-26' && <p className="text-xs text-muted-foreground">Plan 5 repayments only began on 6 April 2026, so nothing is due for 2025/26.</p>}
              {result.totalIncome > CHILD_BENEFIT_CHARGE_FROM && <p className="text-xs text-muted-foreground">Your income is over £60,000. If you or your partner gets Child Benefit, the profit can also add to the <a href="/calculator/high-income-child-benefit-calculator/" className="text-primary underline">High Income Child Benefit Charge</a>, which is not included here.</p>}
              {result.needsSelfAssessment && <p className="text-xs text-orange-600">Your gross income is over £1,000, so you'll need to file a self-assessment tax return, even if expenses wipe out the profit. The {year.label} return and payment are due by {year.deadline}.</p>}
            </>
          )}
        </div>
      )}

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        <p>The Trading Allowance is £1,000 for both 2025/26 and 2026/27. At Budget 2026 the government announced that the allowance rises to £3,000 from 6 April 2027, and that the Self Assessment trading income reporting threshold rises to £3,000 with it. The £1,000 property allowance is not changing.</p>
        <p className="mt-2">You cannot use the allowance in a year you have any trade income from your employer, your spouse's or civil partner's employer, or a company or partnership that you or someone connected to you owns, controls or is a partner in. Claim actual expenses instead.</p>
      </div>
    </div>
  )
}
