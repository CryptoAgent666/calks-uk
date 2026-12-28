import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { CHILD_BENEFIT_ELDEST, CHILD_BENEFIT_OTHER, CHILD_BENEFIT_WEEKS, HICBC_END, HICBC_START, HICBC_STEP, childBenefitCharge, childBenefitChargePercent, weeklyChildBenefit } from '@/data/child-benefit'

function calculate(children: number, higherIncome: number) {
  const weeklyBenefit = weeklyChildBenefit(children)
  const annualBenefit = weeklyBenefit * CHILD_BENEFIT_WEEKS
  const monthlyBenefit = weeklyBenefit * 52 / 12

  const hicbcRate = childBenefitChargePercent(higherIncome)
  const hicbcCharge = childBenefitCharge(higherIncome, children)
  const netBenefit = annualBenefit - hicbcCharge

  return { weeklyBenefit, annualBenefit, monthlyBenefit, hicbcRate, hicbcCharge, netBenefit }
}

export default function ChildBenefitCalculator() {
  const [children, setChildren] = useState('2')
  const [income, setIncome] = useState('70,000')

  const c = parseInt(children) || 0
  const i = parseFloat(income.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(c, i), [c, i])
  const needIncome = !/\d/.test(income)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Number of Children</label>
          <input type="number" min="1" max="20" value={children} onChange={(e) => setChildren(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number of Children" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Higher Earner's Income (for HICBC)</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="50,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Higher Earner's Income (for HICBC)" /></div>
          <p className="text-xs text-muted-foreground mt-1">Use adjusted net income: taxable pay and other income such as interest and dividends, less Gift Aid and pension payments you made from taxed pay. Take off £1.25 for each £1 you paid</p>
        </div>
      </div>

      {c > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Child Benefit for 2026/27 ({needIncome ? 'before any charge' : 'net'})</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.netBenefit)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.weeklyBenefit)}/week &middot; {formatCurrency(result.weeklyBenefit * 4)} every 4 weeks &middot; {formatCurrency(result.monthlyBenefit)}/month on average</p>
          </div>

          {needIncome && <p className="text-sm text-muted-foreground">Enter the higher earner&apos;s income to see if some of this has to be repaid. The charge starts above £{HICBC_START.toLocaleString('en-GB')}.</p>}
          {result.hicbcRate > 0 && (
            <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm">
              <p className="font-medium text-orange-800 dark:text-orange-300">High Income Child Benefit Charge applies</p>
              <p className="text-orange-700 dark:text-orange-400 mt-1">You'll repay {result.hicbcRate}% of Child Benefit ({formatCurrency(result.hicbcCharge)}/year) through Self Assessment or, for employed people, through your tax code.</p>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Weekly</p><p className="text-lg font-bold">{formatCurrency(result.weeklyBenefit)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Annual</p><p className="text-lg font-bold">{formatCurrency(result.annualBenefit)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">HICBC Charge</p><p className={`text-lg font-bold ${needIncome ? '' : 'text-destructive'}`}>{needIncome ? 'Enter income' : formatCurrency(result.hicbcCharge)}</p></div>
          </div>

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            <p>First child: <span className="font-medium text-foreground">{formatCurrency(CHILD_BENEFIT_ELDEST)}/week</span></p>
            <p>Each additional child: <span className="font-medium text-foreground">{formatCurrency(CHILD_BENEFIT_OTHER)}/week</span></p>
            <p>2026/27 has 53 Child Benefit weeks (Mondays 6 April 2026 to 5 April 2027), so the year&apos;s total and the charge cover 53 weeks; a usual year has 52. All 53 are paid at the 2026/27 rates, because the next rise starts on 12 April 2027. If your claim starts part-way through the year, for example with a new baby, only the weeks you are paid for count, so both the total and any charge are lower.</p>
            <p>HICBC: 1% of the benefit for every whole £{HICBC_STEP} of adjusted net income over £{HICBC_START.toLocaleString('en-GB')}, so all of it at £{HICBC_END.toLocaleString('en-GB')} or more. The percentage and the charge are rounded down.</p>
          </div>
        </div>
      )}
    </div>
  )
}
