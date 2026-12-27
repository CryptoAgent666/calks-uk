import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { STUDENT_LOANS, POSTGRAD_LOAN, type StudentLoanPlan } from '@/data/uk-paye'
import { NMW_RATES } from '@/data/minimum-wage'

// NI on salary sacrifice pension contributions from 6 April 2029
// National Insurance Contributions (Employer Pensions Contributions) Act 2026 (c.15):
// from 2029/30 only the first £2,000 a year of pension salary sacrifice stays NI-free.
// The excess counts as earnings for Class 1 primary (employee) AND secondary (employer) NI.
// Income tax relief is unchanged. 2026/27 rates and thresholds are used as the assumption for 2029/30.
const NI_FREE_LIMIT = 2_000
const EMPLOYER_NI_RATE = 0.15
const SECONDARY_THRESHOLD = 5_000
const PENSION_ANNUAL_ALLOWANCE = 60_000
const FULL_TIME_HOURS = 37.5
const MIN_FULL_TIME_PAY = NMW_RATES['21plus'].rate * FULL_TIME_HOURS * 52

// Student loan deductions follow earnings for Class 1 NI (Repayment Regulations 2009, reg 41), so
// sacrificed pay escapes them today and the part above £2,000 will count from 2029/30.
type Loan = StudentLoanPlan | 'postgrad'
const LOANS: Record<Loan, { label: string; annual: number; rate: number }> = { ...STUDENT_LOANS, postgrad: POSTGRAD_LOAN }
const loanOn = (pay: number, loan: Loan) => Math.max(0, pay - LOANS[loan].annual) * LOANS[loan].rate

// Scottish income tax 2026/27 (gov.uk/scottish-income-tax), same bands as ScottishIncomeTaxCalculator:
// widths of TAXABLE income after the Personal Allowance, so starter to £3,967, basic to £16,956,
// intermediate to £31,092, higher to £62,430, advanced to £125,140, top above. NI is UK-wide.
type TaxRegion = 'ruk' | 'scotland'
const SCOTTISH_BANDS = [
  { rate: 0.19, width: 3_967 },
  { rate: 0.20, width: 12_989 },
  { rate: 0.21, width: 14_136 },
  { rate: 0.42, width: 31_338 },
  { rate: 0.45, width: 62_710 },
  { rate: 0.48, width: Infinity },
]

function calculate(salary: number, sacrificeAmount: number, region: TaxRegion = 'ruk', loan: Loan = 'none') {
  const niFreeFrom2029 = Math.min(sacrificeAmount, NI_FREE_LIMIT)
  const excess = sacrificeAmount - niFreeFrom2029

  // Current: the whole sacrifice saves income tax, employee NI and employer NI
  const taxSaving = calcTax(salary, region) - calcTax(salary - sacrificeAmount, region)
  const niSaving = calcNI(salary) - calcNI(salary - sacrificeAmount)
  const currentSaving = taxSaving + niSaving

  // From April 2029: tax relief unchanged, NI saved only on the first £2,000
  const niSaving2029 = calcNI(salary) - calcNI(salary - niFreeFrom2029)
  const saving2029 = taxSaving + niSaving2029
  const lostNISaving = niSaving - niSaving2029

  const loanSaving = loanOn(salary, loan) - loanOn(salary - sacrificeAmount, loan)
  const loanSaving2029 = loanOn(salary, loan) - loanOn(salary - niFreeFrom2029, loan)

  // What take-home pay falls by
  const netCostCurrent = sacrificeAmount - currentSaving - loanSaving
  const netCost2029 = sacrificeAmount - saving2029 - loanSaving2029

  const employerNICurrent = calcEmployerNI(salary - sacrificeAmount)
  const employerNI2029 = calcEmployerNI(salary - niFreeFrom2029)
  const employerExtraNI = employerNI2029 - employerNICurrent
  const employerSavingNow = calcEmployerNI(salary) - employerNICurrent
  const employerSaving2029 = calcEmployerNI(salary) - employerNI2029

  return {
    currentSaving, saving2029, lostNISaving, netCostCurrent, netCost2029,
    taxSaving, niSaving, niSaving2029, excess,
    employerNICurrent, employerNI2029, employerExtraNI, employerSavingNow, employerSaving2029,
    loanSaving, loanSaving2029, sacrificed: sacrificeAmount, payAfter: salary - sacrificeAmount,
  }
}

function calcTax(income: number, region: TaxRegion = 'ruk') {
  let pa = 12_570
  if (income > 100_000) pa = Math.max(0, 12_570 - Math.floor((income - 100_000) / 2))
  if (region === 'scotland') {
    let remaining = Math.max(0, income - pa)
    let scottishTax = 0
    for (const band of SCOTTISH_BANDS) {
      const slice = Math.min(remaining, band.width)
      scottishTax += slice * band.rate
      remaining -= slice
    }
    return scottishTax
  }
  let t = 0
  if (income > pa) {
    if (income <= 50_270) t = (income - pa) * 0.20
    else if (income <= 125_140) t = 37_700 * 0.20 + (income - pa - 37_700) * 0.40
    else t = 37_700 * 0.20 + (125_140 - 37_700) * 0.40 + (income - 125_140) * 0.45
  }
  return t
}

function calcNI(income: number) {
  if (income <= 12_570) return 0
  if (income <= 50_270) return (income - 12_570) * 0.08
  return (50_270 - 12_570) * 0.08 + (income - 50_270) * 0.02
}

function calcEmployerNI(pay: number) {
  return Math.max(0, pay - SECONDARY_THRESHOLD) * EMPLOYER_NI_RATE
}

export default function NISalarySacrificeCalculator() {
  const [salary, setSalary] = useState('50000')
  const [sacrifice, setSacrifice] = useState('5000')
  const [region, setRegion] = useState<TaxRegion>('ruk')
  const [loan, setLoan] = useState<Loan>('none')

  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const sc = parseFloat(sacrifice.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(s, Math.min(sc, s), region, loan), [s, sc, region, loan])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Annual Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Annual Sacrifice to Pension</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={sacrifice} onChange={(e) => setSacrifice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Sacrifice to Pension" /></div><p className="text-xs text-muted-foreground mt-1">Include any bonus you exchange for pension contributions: it counts towards the same £2,000 limit.</p></div>
        <div><label className="block text-sm font-medium mb-2">Income Tax Rates</label><select value={region} onChange={(e) => setRegion(e.target.value as TaxRegion)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Income Tax Rates"><option value="ruk">England, Wales or Northern Ireland</option><option value="scotland">Scotland</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Student Loan</label><select value={loan} onChange={(e) => setLoan(e.target.value as Loan)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Student Loan">{(Object.keys(LOANS) as Loan[]).map((k) => <option key={k} value={k}>{LOANS[k].label}</option>)}</select></div>
      </div>

      {s > 0 && sc > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-5 text-center">
              <p className="text-sm font-medium text-green-800 dark:text-green-300">Current Rules</p>
              <p className="text-2xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.currentSaving)}</p>
              <p className="text-xs text-muted-foreground">Tax: {formatCurrency(result.taxSaving)} + NI: {formatCurrency(result.niSaving)}</p>
              {result.loanSaving > 0 && <p className="text-xs text-muted-foreground">Student loan: {formatCurrency(result.loanSaving)} less</p>}
              <p className="text-xs text-muted-foreground">Take-home falls by {formatCurrency(result.netCostCurrent)}</p>
            </div>
            <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-5 text-center">
              <p className="text-sm font-medium text-orange-800 dark:text-orange-300">From April 2029</p>
              <p className="text-2xl font-bold text-orange-700 dark:text-orange-400 mt-1">{formatCurrency(result.saving2029)}</p>
              <p className="text-xs text-muted-foreground">Tax: {formatCurrency(result.taxSaving)} + NI: {formatCurrency(result.niSaving2029)}</p>
              {result.loanSaving > 0 && <p className="text-xs text-muted-foreground">Student loan: {formatCurrency(result.loanSaving2029)} less</p>}
              <p className="text-xs text-muted-foreground">Take-home falls by {formatCurrency(result.netCost2029)}</p>
            </div>
          </div>
          <div className="rounded-2xl bg-destructive/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">You'll Lose</p>
            <p className="text-2xl font-bold text-destructive mt-1">{formatCurrency(result.lostNISaving)}<wbr />/year</p>
            <p className="text-sm text-muted-foreground mt-1">
              {result.excess > 0
                ? `in NI savings from April 2029 (NI charged on the ${formatCurrency(result.excess)} above the £2,000 limit)`
                : 'Your sacrifice is within the £2,000 limit, so it stays NI-free after April 2029'}
            </p>
            {result.loanSaving > result.loanSaving2029 && (
              <p className="text-sm text-muted-foreground mt-1">Student loan deductions also rise by {formatCurrency(result.loanSaving - result.loanSaving2029)} a year, because they are taken on the same earnings as NI. That money comes off your loan.</p>
            )}
          </div>
          {(result.payAfter < MIN_FULL_TIME_PAY || result.sacrificed > PENSION_ANNUAL_ALLOWANCE) && (
            <div className="rounded-xl border border-orange-500/40 bg-orange-500/10 p-4 text-sm space-y-2">
              {result.payAfter < MIN_FULL_TIME_PAY && <p>This leaves {formatCurrency(result.payAfter)} of pay. A sacrifice cannot take you below the minimum wage, which from age 21 is {formatCurrency(MIN_FULL_TIME_PAY)} a year for {FULL_TIME_HOURS} hours a week, and less for shorter hours.</p>}
              {result.sacrificed > PENSION_ANNUAL_ALLOWANCE && <p>This is more than the {formatCurrency(PENSION_ANNUAL_ALLOWANCE)} pension annual allowance, which counts your employer&rsquo;s own contributions too. You may be able to add allowance left over from the last 3 tax years.</p>}
            </div>
          )}
          <div className="rounded-xl border border-border p-4 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Employer NI your sacrifice saves now</span><span className="font-medium">{formatCurrency(result.employerSavingNow)}</span></div>
            <div className="flex justify-between border-b border-border pb-2 mb-2"><span className="text-muted-foreground">Employer NI it saves from April 2029</span><span className="font-medium">{formatCurrency(result.employerSaving2029)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Employer NI now</span><span className="font-medium">{formatCurrency(result.employerNICurrent)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Employer NI from April 2029</span><span className="font-medium">{formatCurrency(result.employerNI2029)}</span></div>
            <div className="flex justify-between border-t border-border pt-2 mt-2"><span className="text-muted-foreground">Extra employer NI per year</span><span className="font-bold">{formatCurrency(result.employerExtraNI)}</span></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">The law from 6 April 2029:</p>
            <p>The National Insurance Contributions (Employer Pensions Contributions) Act 2026 keeps the first £2,000 a year of salary or bonus sacrificed for pension contributions free of NI. Anything above £2,000 is treated as pay for both employee NI and employer NI (15%). Income tax relief does not change. Figures use 2026/27 tax and NI rates and thresholds as an assumption for 2029/30, and the £2,000 limit can be changed by regulations.</p>
          </div>
        </div>
      )}
    </div>
  )
}
