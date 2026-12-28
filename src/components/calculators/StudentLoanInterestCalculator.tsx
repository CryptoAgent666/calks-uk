import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'

// Interest from 1 September 2026 to 31 August 2027 and repayment thresholds for 2026/27: gov.uk
// "How interest is calculated" (each plan) and "Repaying your student loan". Checked 25 December 2026.
const RPI = 4.1
const BANK_RATE = 4 // Plans 1 and 4 charge the lower of RPI and Bank Rate + 1%
const CAP = 6 // Plan 2 and Postgraduate Loans, to 31 August 2027
const PLAN2_LOWER = 29_385
const PLAN2_UPPER = 52_885

type PlanId = 'plan1' | 'plan2' | 'plan4' | 'plan5' | 'postgrad'
const PLANS: Record<PlanId, { name: string; threshold: number; rate: number }> = {
  plan1: { name: 'Plan 1', threshold: 26_900, rate: 0.09 },
  plan2: { name: 'Plan 2', threshold: 29_385, rate: 0.09 },
  plan4: { name: 'Plan 4 (Scotland)', threshold: 33_795, rate: 0.09 },
  plan5: { name: 'Plan 5', threshold: 25_000, rate: 0.09 },
  postgrad: { name: 'Postgraduate Loan', threshold: 21_000, rate: 0.06 },
}

function rateFor(plan: PlanId, salary: number, studying: boolean) {
  if (plan === 'plan1' || plan === 'plan4') return Math.min(RPI, BANK_RATE + 1)
  if (plan === 'plan5') return RPI
  if (plan === 'postgrad' || studying) return Math.min(RPI + 3, CAP)
  // RPI plus 3% times the share of the way from the lower to the upper threshold, and only then the cap
  const share = Math.min(1, Math.max(0, (salary - PLAN2_LOWER) / (PLAN2_UPPER - PLAN2_LOWER)))
  return Math.min(RPI + 3 * share, CAP)
}

function calculate(planId: string, balance: number, salary: number, studying = false) {
  const id: PlanId = planId in PLANS ? (planId as PlanId) : 'plan2'
  const plan = PLANS[id]
  const interestRate = rateFor(id, salary, studying)

  const annualInterest = balance * (interestRate / 100)
  const monthlyInterest = annualInterest / 12
  const dailyInterest = annualInterest / 365

  // Nothing is due while you study or before the April after you leave
  const due = studying ? 0 : Math.max(0, salary - plan.threshold) * plan.rate
  const annualRepayment = Math.min(due, balance + annualInterest)
  const yearChange = annualInterest - annualRepayment

  // Five years at this pay, rate and threshold
  let balanceIn5 = balance
  for (let y = 0; y < 5; y++) balanceIn5 = Math.max(0, balanceIn5 * (1 + interestRate / 100) - due)

  return { id, interestRate, annualInterest, monthlyInterest, dailyInterest, annualRepayment, yearChange, balanceIn5, plan }
}

const gbp0 = (n: number) => '£' + n.toLocaleString('en-GB')

export default function StudentLoanInterestCalculator() {
  const [plan, setPlan] = useState('plan2')
  const [balance, setBalance] = useState('45000')
  const [salary, setSalary] = useState('35000')
  const [studying, setStudying] = useState(false)

  const b = parseFloat(balance.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(plan, b, s, studying), [plan, b, s, studying])
  // Pay always decides the repayments, but it changes the interest rate on Plan 2 only
  const noSalary = !studying && salary.trim() === ''

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Loan Plan</label><select value={plan} onChange={(e) => setPlan(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Loan Plan">{Object.entries(PLANS).map(([k,v]) => <option key={k} value={k}>{v.name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Current Balance</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={balance} onChange={(e) => setBalance(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Balance" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Annual Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Salary" /></div></div>
      </div>

      <label className="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={studying} onChange={(e) => setStudying(e.target.checked)} className="h-5 w-5 rounded border-border" />
        <span className="text-sm">Still studying, or before the April after I leave the course</span>
      </label>

      {b > 0 && noSalary && <p className="text-sm text-muted-foreground" role="status">Enter your salary to see {result.id === 'plan2' ? 'the interest and the repayments' : 'the repayments'}. Use 0 if you have no pay.</p>}
      {b > 0 && (!noSalary || result.id !== 'plan2') && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-destructive/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Your Interest Rate</p>
            <p className="text-3xl font-bold text-destructive mt-1">{formatPercent(result.interestRate)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.annualInterest)}/year &middot; {formatCurrency(result.monthlyInterest)}/month &middot; {formatCurrency(result.dailyInterest)}/day</p>
          </div>
          {!noSalary && <div className={`grid grid-cols-1 gap-3 ${studying ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Repayments a Year</p><p className="text-lg font-bold">{formatCurrency(result.annualRepayment)}</p><p className="text-xs text-muted-foreground">{formatCurrency(result.annualRepayment / 12)} a month</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Balance After a Year</p><p className="text-lg font-bold">{formatCurrency(b + result.yearChange)}</p><p className="text-xs text-muted-foreground">{result.yearChange >= 0 ? 'up' : 'down'} {formatCurrency(Math.abs(result.yearChange))}</p></div>
            {!studying && <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Balance in 5 Years</p><p className="text-lg font-bold">{formatCurrency(result.balanceIn5)}</p><p className="text-xs text-muted-foreground">at the same pay and rates</p></div>}
          </div>}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">{result.plan.name} interest:</p>
            {result.id === 'plan2' ? (
              <>
                <p>Up to {gbp0(PLAN2_LOWER)} of income: RPI ({RPI}%)</p>
                <p>{gbp0(PLAN2_LOWER)} to {gbp0(PLAN2_UPPER)}: RPI plus up to 3%, in proportion to your income, and never more than {CAP}% until 31 August 2027</p>
                <p>Still studying, or {gbp0(PLAN2_UPPER)} and over: RPI + 3%, held at {CAP}% by the cap</p>
                <p>If you are paid through PAYE, your balance shows RPI only during the tax year. The income-linked part is added after the year ends.</p>
              </>
            ) : result.id === 'postgrad' ? (
              <p>RPI + 3% ({(RPI + 3).toFixed(1)}%) at every income, held at {CAP}% by the cap until 31 August 2027. Repayments are 6% above {gbp0(result.plan.threshold)}.</p>
            ) : (
              <p>{result.id === 'plan5' ? 'RPI only, with no income-based margin' : 'The lower of RPI and Bank of England base rate + 1%'}: {result.interestRate}%</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
