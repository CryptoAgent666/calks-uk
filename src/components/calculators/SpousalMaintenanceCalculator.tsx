import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type Jurisdiction = 'ew' | 'scotland' | 'ni'

// No nation sets a formula. Courts look at what each side needs, what each has, and what the payer can afford:
// Matrimonial Causes Act 1973 s.25 and the Family Justice Council guide "Sorting out Finances on Divorce" (2024),
// pages 34 to 36. This tool does that sum: the shortfall in the receiver's budget, limited to what the payer
// has left after their own budget and child maintenance.
// Family Law (Scotland) Act 1985 s.9(1)(d): support for a financially dependent
// spouse to adjust to the loss of support runs for no more than 3 years from divorce.
const SCOTLAND_DEPENDENCY_CAP = 3

const parseAmount = (v: string) => Math.max(0, parseFloat(v.replace(/[,£\s]/g, '')) || 0)

function calculate(payerIncome: number, payerBudget: number, receiverIncome: number, receiverBudget: number, childMaintenance: number, years: number) {
  const shortfall = Math.max(0, receiverBudget - receiverIncome - childMaintenance)
  const spare = Math.max(0, payerIncome - payerBudget - childMaintenance)
  const monthly = Math.min(shortfall, spare)
  return { shortfall, spare, monthly, unmet: shortfall - monthly, payerLeft: spare - monthly, total: monthly * 12 * years }
}

export default function SpousalMaintenanceCalculator() {
  const [payerIncome, setPayerIncome] = useState('3900')
  const [payerBudget, setPayerBudget] = useState('2300')
  const [receiverIncome, setReceiverIncome] = useState('1500')
  const [receiverBudget, setReceiverBudget] = useState('2800')
  const [child, setChild] = useState('500')
  const [years, setYears] = useState('4')
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>('ew')

  const pi = parseAmount(payerIncome)
  const pb = parseAmount(payerBudget)
  const ri = parseAmount(receiverIncome)
  const rb = parseAmount(receiverBudget)
  const cm = parseAmount(child)
  const y = Math.min(60, Math.max(0, parseFloat(years) || 0))
  const result = useMemo(() => calculate(pi, pb, ri, rb, cm, y), [pi, pb, ri, rb, cm, y])

  const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
  const money = (label: string, value: string, set: (v: string) => void) => (
    <div><label className="block text-sm font-medium mb-2">{label}</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={value} onChange={(e) => set(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={label} /></div></div>
  )

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {money('Payer: take-home income a month', payerIncome, setPayerIncome)}
        {money('Payer: living costs a month', payerBudget, setPayerBudget)}
        {money('Receiver: take-home income a month', receiverIncome, setReceiverIncome)}
        {money('Receiver: living costs a month', receiverBudget, setReceiverBudget)}
        {money('Child maintenance a month', child, setChild)}
        <div><label className="block text-sm font-medium mb-2">Years it would be paid</label><input type="number" min="0" max="60" step="any" value={years} onChange={(e) => setYears(e.target.value)} className={inputClass} aria-label="Years it would be paid" /></div>
        <div><label className="block text-sm font-medium mb-2">Where the divorce is</label><select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value as Jurisdiction)} className={inputClass} aria-label="Where the divorce is"><option value="ew">England &amp; Wales</option><option value="scotland">Scotland</option><option value="ni">Northern Ireland</option></select></div>
      </div>
      <p className="text-xs text-muted-foreground">Income is after tax and National Insurance and includes benefits, such as Child Benefit, but not child maintenance. Leave out the receiver&apos;s Universal Credit: it falls by £1 for every £1 of spousal maintenance, so counting it hides part of the shortfall. Living costs are a realistic budget for each new home: rent or mortgage, bills, food, travel and debts. Put the children&apos;s costs in the budget of the parent they live with.</p>

      {!(pi > 0 && pb > 0 && rb > 0 && receiverIncome.trim() !== '') && (
        <p className="text-sm text-muted-foreground">Fill in both incomes and both living costs to see a result. Type 0 if the receiver has no income of their own. The other three must be more than 0.</p>
      )}
      {pi > 0 && pb > 0 && rb > 0 && receiverIncome.trim() !== '' && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Maintenance these budgets support</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.monthly)} a month</p>
            <p className="text-sm text-muted-foreground mt-1">
              {result.shortfall === 0
                ? 'The receiver can meet these costs without it, so on these figures there is no income need to pay for.'
                : result.spare === 0
                  ? `The payer has nothing left after their own costs and child maintenance.${jurisdiction === 'scotland' ? '' : ' A court can still make a nominal order, for example £1 a year, that can be raised later.'}`
                  : result.unmet > 0
                    ? `All the payer has left. It covers part of the shortfall: ${formatCurrency(result.unmet)} a month is not met.`
                    : `It covers the whole shortfall and leaves the payer ${formatCurrency(result.payerLeft)} a month.`}
            </p>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Receiver&apos;s shortfall (living costs less income and child maintenance)</td><td className="text-right tabular-nums">{formatCurrency(result.shortfall)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Payer can afford (income less living costs and child maintenance)</td><td className="text-right tabular-nums">{formatCurrency(result.spare)}</td></tr>
              <tr className="font-semibold"><td className="py-2">The lower of the two</td><td className="text-right tabular-nums">{formatCurrency(result.monthly)}</td></tr>
            </tbody>
          </table>
          {result.total > 0 && (
            <p className="text-sm text-muted-foreground text-center">Over {y} {y === 1 ? 'year' : 'years'} that adds up to {formatCurrency(result.total)}. A single payment instead is usually lower, because the money arrives early and can be invested.</p>
          )}
          {jurisdiction === 'scotland' && y > SCOTLAND_DEPENDENCY_CAP && (
            <p className="rounded-xl border border-border p-4 text-sm">In Scotland, support for a spouse who was financially dependent stops 3 years after the divorce. {y} years would need another ground, such as serious financial hardship or the cost of caring for a child under 16.</p>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>{jurisdiction === 'scotland'
              ? 'Scotland has no formula. Under section 9(1)(d) of the Family Law (Scotland) Act 1985, support for a spouse who was financially dependent runs for no more than three years from divorce; longer awards need serious financial hardship or the cost of caring for a child under 16. A periodical allowance is ordered only where a capital sum or a transfer of property would be inappropriate or insufficient (section 13(2)).'
              : jurisdiction === 'ni'
                ? 'Northern Ireland has no formula for spousal maintenance. Under Articles 27 and 27A of the Matrimonial Causes (Northern Ireland) Order 1978 courts weigh much the same factors as in England and Wales, including needs, income and the length of the marriage, and must consider a clean break. There is no rule tying the term to the length of the marriage.'
                : 'England & Wales has no formula for spousal maintenance. Under sections 25 and 25A of the Matrimonial Causes Act 1973 courts weigh income and earning capacity, needs, the standard of living, ages, the length of the marriage and childcare, and must consider a clean break. There is no rule tying the term to the length of the marriage.'} This sum compares two budgets, which is where the Family Justice Council guide for England and Wales starts. A judge can question either budget, expect the receiver to earn more, or give more of the savings or the home instead of maintenance, so seek legal advice. A receiver on Universal Credit is better off only by the part of the maintenance that is more than the award.</p>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p><span className="font-medium text-foreground">Deadlines. </span>{jurisdiction === 'scotland'
              ? 'A Scottish court can order a capital sum or a transfer of property only when it grants the divorce, or within a period it sets then. A periodical allowance after that is possible only if none was ordered before and circumstances have changed since. Settle or claim before the divorce is granted.'
              : 'If you remarry or form a civil partnership you can no longer start a claim for maintenance, a lump sum or a property transfer from that marriage, so apply first. If maintenance is ordered for a fixed term, any request to extend it must be made before the term ends, and some orders rule an extension out.'}</p>
          </div>
        </div>
      )}
    </div>
  )
}
