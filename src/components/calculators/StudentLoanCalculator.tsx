import { useState, useMemo, useEffect } from 'react'
import { formatCurrency } from '@/utils'
import CalcTabs from '@/components/CalcTabs'
import { STUDENT_LOANS, POSTGRAD_LOAN, loanDeduction } from '@/data/uk-paye'
import StudentLoanTotalCostCalculator from './StudentLoanTotalCostCalculator'
import StudentLoanEarlyRepayCalculator from './StudentLoanEarlyRepayCalculator'

// One page for student loan repayments since December 2026: what comes off each payslip, what
// the loan costs in total before write-off, and whether to pay it off early. The last two were
// separate pages (student-loan-total-cost, student-loan-early-repay), as was Plan 4 Scotland
// (student-loan-plan4), which now opens the monthly tab with Plan 4 selected via #plan-4.

const PLANS = {
  plan1: { name: 'Plan 1', who: 'Northern Ireland, or England and Wales before September 2012', threshold: 26_900, rate: 0.09 },
  plan2: { name: 'Plan 2', who: 'Wales from September 2012, England from September 2012 to July 2023', threshold: 29_385, rate: 0.09 },
  plan4: { name: 'Plan 4', who: 'Scotland', threshold: 33_795, rate: 0.09 },
  plan5: { name: 'Plan 5', who: 'England from August 2023', threshold: 25_000, rate: 0.09 },
  postgrad: { name: 'Postgraduate Loan', who: 'Master\'s and doctoral loans in England and Wales', threshold: 21_000, rate: 0.06 },
}

type PlanId = keyof typeof PLANS

// gov.uk: with more than one undergraduate plan you repay a single 9% over the LOWEST of
// their thresholds. The lowest-threshold plan takes 9% of the band up to the next plan's
// threshold and the rest goes to the next plan. A Postgraduate Loan (6% over £21,000)
// is deducted alongside, not instead.
function calculate(salary: number, planIds: PlanId[]) {
  const undergrad = (Object.keys(PLANS) as PlanId[])
    .filter((id) => id !== 'postgrad' && planIds.includes(id))
    .sort((a, b) => PLANS[a].threshold - PLANS[b].threshold)

  const results = undergrad.map((id, i) => {
    const plan = PLANS[id]
    const next = undergrad[i + 1]
    const top = next ? Math.min(salary, PLANS[next].threshold) : salary
    const annual = Math.max(0, top - plan.threshold) * plan.rate
    return {
      plan: plan.name,
      threshold: plan.threshold,
      rate: plan.rate,
      annualRepayment: annual,
      monthlyRepayment: annual / 12,
    }
  })

  if (planIds.includes('postgrad')) {
    const plan = PLANS.postgrad
    const annual = Math.max(0, salary - plan.threshold) * plan.rate
    results.push({
      plan: plan.name,
      threshold: plan.threshold,
      rate: plan.rate,
      annualRepayment: annual,
      monthlyRepayment: annual / 12,
    })
  }

  const totalAnnual = results.reduce((sum, r) => sum + r.annualRepayment, 0)
  const totalMonthly = totalAnnual / 12
  const undergradThreshold = undergrad.length ? PLANS[undergrad[0]].threshold : 0

  return { results, totalAnnual, totalMonthly, multipleUndergrad: undergrad.length > 1, undergradThreshold }
}

// One month's payslip: a single 9% deduction over the lowest undergraduate threshold and 6% for a Postgraduate Loan
export function payslipCheck(pay: number, planIds: PlanId[]) {
  const lowest = planIds
    .filter((id): id is Exclude<PlanId, 'postgrad'> => id !== 'postgrad')
    .sort((a, b) => STUDENT_LOANS[a].annual - STUDENT_LOANS[b].annual)[0]
  return {
    student: lowest ? loanDeduction(pay, STUDENT_LOANS[lowest], 'monthly') : 0,
    postgrad: planIds.includes('postgrad') ? loanDeduction(pay, POSTGRAD_LOAN, 'monthly') : 0,
    lowestAnnual: lowest ? STUDENT_LOANS[lowest].annual : POSTGRAD_LOAN.annual,
  }
}

function PayslipCheck({ planIds, salary }: { planIds: PlanId[]; salary: number }) {
  const [pay, setPay] = useState('')
  const month = Math.max(0, parseFloat(pay.replace(/[£,\s]/g, '')) || 0)
  const { student, postgrad, lowestAnnual } = payslipCheck(month, planIds)
  const refund = student > 0 && salary > 0 && salary < lowestAnnual
  const refundPostgrad = postgrad > 0 && salary > 0 && salary < POSTGRAD_LOAN.annual
  return (
    <div className="rounded-xl border border-border p-4 space-y-3">
      <label htmlFor="sl-payslip" className="block text-sm font-medium">Check a payslip: gross pay this month</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
        <input id="sl-payslip" type="text" inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} placeholder="3,200" className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
      </div>
      {month > 0 && (
        <p className="text-sm">
          Your payslip should show {planIds.some((id) => id !== 'postgrad') && <><span className="font-semibold">{formatCurrency(student)}</span> for the student loan</>}{planIds.includes('postgrad') && planIds.length > 1 && ' and '}{planIds.includes('postgrad') && <><span className="font-semibold">{formatCurrency(postgrad)}</span> for the Postgraduate Loan</>}.
        </p>
      )}
      {month > 0 && refund && (
        <p className="text-sm text-muted-foreground">On {formatCurrency(salary)} for the whole tax year you are under the {formatCurrency(lowestAnnual)} threshold, so you can ask for this student loan deduction back through your online account after 5 April. Count the bonus or overtime in your yearly figure.</p>
      )}
      {month > 0 && refundPostgrad && (
        <p className="text-sm text-muted-foreground">On {formatCurrency(salary)} for the whole tax year you are under the {formatCurrency(POSTGRAD_LOAN.annual)} Postgraduate Loan threshold, so you can ask for that deduction back through your online account after 5 April.</p>
      )}
      <p className="text-xs text-muted-foreground">For a monthly payslip. Several jobs are each checked on their own.</p>
    </div>
  )
}

function MonthlyRepayments() {
  const [salary, setSalary] = useState('32,000')
  const [selectedPlans, setSelectedPlans] = useState<PlanId[]>(['plan2'])

  // /calculator/student-loan-plan4-calculator/ redirects here with #plan-4 (read after mount, see CalcTabs)
  useEffect(() => {
    if (window.location.hash === '#plan-4') setSelectedPlans(['plan4'])
  }, [])

  const gross = parseFloat(salary.replace(/[£,\s]/g, '')) || 0

  const togglePlan = (planId: PlanId) => {
    setSelectedPlans((prev) =>
      prev.includes(planId) ? prev.filter((p) => p !== planId) : [...prev, planId]
    )
  }

  const result = useMemo(() => calculate(gross, selectedPlans), [gross, selectedPlans])
  // One 9% deduction for all undergraduate plans and one 6% deduction, each rounded down
  const postgradAnnual = selectedPlans.includes('postgrad') ? Math.max(0, gross - PLANS.postgrad.threshold) * PLANS.postgrad.rate : 0
  const payslipPostgrad = Math.floor(postgradAnnual / 12 + 1e-9)
  const payslipTotal = payslipPostgrad + Math.floor((result.totalAnnual - postgradAnnual) / 12 + 1e-9)

  return (
    <div className="space-y-6">
      {/* Plan Selection */}
      <div>
        <label className="block text-sm font-medium mb-2">Select your loan plan(s)</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(Object.entries(PLANS) as [PlanId, typeof PLANS[PlanId]][]).map(([id, plan]) => (
            <button aria-pressed={selectedPlans.includes(id)}
              key={id}
              onClick={() => togglePlan(id)}
              className={`px-4 py-3 rounded-xl text-sm text-left transition-colors border ${
                selectedPlans.includes(id)
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-muted border-border hover:bg-accent'
              }`}
            >
              <div className="font-medium">{plan.name}</div>
              <div className={`text-xs ${selectedPlans.includes(id) ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{plan.who}</div>
              <div className={`text-xs ${selectedPlans.includes(id) ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                {(plan.rate * 100)}% above {formatCurrency(plan.threshold)}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Salary Input */}
      <div>
        <label htmlFor="sl-salary" className="block text-sm font-medium mb-2">Annual Gross Salary</label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">£</span>
          <input
            id="sl-salary"
            type="text"
            inputMode="numeric"
            value={salary}
            onChange={(e) => setSalary(e.target.value)}
            placeholder="35,000"
            className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"
           aria-label="Annual Gross Salary" />
        </div>
      </div>

      {/* Results */}
      {gross > 0 && selectedPlans.length > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Total Monthly Repayment</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalMonthly)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.totalAnnual)} per year</p>
          </div>

          {result.results.length > 1 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 font-medium text-muted-foreground">Plan</th>
                    <th className="text-right py-2 font-medium text-muted-foreground">Monthly</th>
                    <th className="text-right py-2 font-medium text-muted-foreground">Annual</th>
                  </tr>
                </thead>
                <tbody>
                  {result.results.map((r) => (
                    <tr key={r.plan} className="border-b border-border/50">
                      <td className="py-2.5">{r.plan}</td>
                      <td className="text-right py-2.5 tabular-nums">{formatCurrency(r.monthlyRepayment)}</td>
                      <td className="text-right py-2.5 tabular-nums">{formatCurrency(r.annualRepayment)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Payroll rounds each deduction down to the whole pound, so a monthly payslip shows {formatCurrency(payslipTotal)}{payslipPostgrad > 0 && payslipTotal > payslipPostgrad ? `: ${formatCurrency(payslipTotal - payslipPostgrad)} for the student loan and ${formatCurrency(payslipPostgrad)} for the Postgraduate Loan` : ''}.
          </p>

          {selectedPlans.includes('plan1') && selectedPlans.includes('postgrad') && (
            <p className="text-xs text-muted-foreground">
              If you borrowed for postgraduate study through Student Finance NI, that loan is on Plan 1 too, so untick Postgraduate Loan. The separate 6% applies only to loans from Student Finance England or Wales.
            </p>
          )}

          {selectedPlans.includes('plan4') && (
            <p className="text-xs text-muted-foreground">
              Plan 4 covers loans from SAAS in Scotland, including SAAS postgraduate loans, so a Scottish postgraduate loan adds no separate deduction. Only a Postgraduate Loan from Student Finance England or Wales is repaid on its own, at 6% over £21,000.
            </p>
          )}

          <PayslipCheck planIds={selectedPlans} salary={gross} />

          {result.multipleUndergrad && (
            <p className="text-xs text-muted-foreground">
              With more than one undergraduate plan you pay a single 9% of income over the lowest threshold ({formatCurrency(result.undergradThreshold)}), not 9% per plan. The split shown follows the SLC rule: the lowest-threshold plan takes the slice up to the next plan&apos;s threshold and the rest goes to the other loan.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export default function StudentLoanCalculator() {
  return (
    <CalcTabs
      label="Student loan calculators"
      tabs={[
        { id: 'monthly', label: 'Monthly repayments', render: () => <MonthlyRepayments /> },
        { id: 'total-cost', label: 'Total cost and write-off', render: () => <StudentLoanTotalCostCalculator /> },
        { id: 'pay-off-early', label: 'Pay off early?', render: () => <StudentLoanEarlyRepayCalculator /> },
      ]}
    />
  )
}
