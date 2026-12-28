import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'
import { CHILD_BENEFIT_LAST_YEAR, CHILD_BENEFIT_YEAR, HICBC_END, HICBC_START, childBenefitCharge, childBenefitChargePercent, lastYearChildBenefit, yearlyChildBenefit } from '@/data/child-benefit'

function calculate(children: number, income: number, claimBenefit: boolean, year: string) {
  const totalBenefit = year === CHILD_BENEFIT_LAST_YEAR.year ? lastYearChildBenefit(children) : yearlyChildBenefit(children)
  const clawbackPct = childBenefitChargePercent(income)
  const clawback = childBenefitCharge(income, children, totalBenefit)
  const netBenefit = totalBenefit - clawback
  const worthClaiming = netBenefit > 0 || claimBenefit

  // NI credits reason
  const niCreditValue = !claimBenefit && children > 0 ? 'You miss NI credits (state pension qualifying years)' : ''

  return { totalBenefit, clawbackPct, clawback, netBenefit, worthClaiming, niCreditValue }
}

export default function HighIncomeChildBenefitCalculator() {
  const [children, setChildren] = useState('2')
  const [income, setIncome] = useState('70000')
  const [year, setYear] = useState(CHILD_BENEFIT_YEAR)

  const c = parseInt(children) || 0
  const i = parseFloat(income.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(c, i, true, year), [c, i, year])
  const needIncome = !/\d/.test(income)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Number of Children</label><input type="number" min="1" max="10" value={children} onChange={(e) => setChildren(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number of Children" /></div>
        <div><label className="block text-sm font-medium mb-2">Higher Earner's Adjusted Net Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Higher Earner's Adjusted Net Income" /></div></div>
      </div>
      <div>
        <p className="block text-sm font-medium mb-2">Tax year</p>
        <div className="grid grid-cols-2 gap-2">
          {[CHILD_BENEFIT_LAST_YEAR.year, CHILD_BENEFIT_YEAR].map((y) => (
            <button key={y} type="button" onClick={() => setYear(y)} aria-pressed={year === y} className={`px-3 py-3 rounded-xl text-sm font-medium border ${year === y ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>{y}</button>
          ))}
        </div>
      </div>

      {c > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Full Benefit</p><p className="text-lg font-bold">{formatCurrency(result.totalBenefit)}<wbr />/yr</p></div>
            <div className={`rounded-xl p-4 text-center ${needIncome ? 'bg-muted/50' : result.clawback > 0 ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}><p className="text-xs text-muted-foreground">HICBC Clawback</p><p className={`text-lg font-bold ${needIncome ? '' : result.clawback > 0 ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{needIncome ? 'Enter income' : result.clawback > 0 ? formatCurrency(result.clawback) : 'None'}</p></div>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Net Benefit</p><p className="text-lg font-bold text-primary">{needIncome ? 'Enter income' : <>{formatCurrency(result.netBenefit)}<wbr />/yr</>}</p></div>
          </div>
          {needIncome && <p className="text-sm text-muted-foreground">Enter the higher earner&apos;s adjusted net income to see the charge. It starts above £{HICBC_START.toLocaleString('en-GB')}.</p>}

          <p className="text-xs text-muted-foreground">{year === CHILD_BENEFIT_LAST_YEAR.year
            ? 'For 2025/26 the charge counts 52 weeks at £26.05 for the eldest child and £17.25 for each other child. It goes on the tax return due by 31 January 2027. If you do not need a return for another reason, you can ask HMRC by that date to collect it through your tax code instead.'
            : '2026/27 has 53 Child Benefit weeks (Mondays 6 April 2026 to 5 April 2027), all counted for the charge. All 53 are paid at the 2026/27 rates, because the next rise starts on 12 April 2027.'}</p>

          {result.clawbackPct > 0 && (
            <>
              <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                <div className="bg-destructive h-3 rounded-full transition-all" style={{ width: `${Math.min(result.clawbackPct, 100)}%` }} />
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>£{HICBC_START.toLocaleString('en-GB')} (0%)</span>
                <span>{formatPercent(result.clawbackPct)} clawback</span>
                <span>£{HICBC_END.toLocaleString('en-GB')} (100%)</span>
              </div>
            </>
          )}

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Should you still claim?</p>
            <p className="mt-1">Even at 100% clawback, claiming Child Benefit protects your NI record (state pension credits) if you're not working. Whoever claims, the partner with the higher income pays the charge, so make the claim in the lower earner's name: that is who gets the NI credits.</p>
            <p className="mt-1">You can opt out of payments while keeping the NI credit by ticking the box on the claim form, or on gov.uk if you already get Child Benefit.</p>
          </div>
        </div>
      )}
    </div>
  )
}
