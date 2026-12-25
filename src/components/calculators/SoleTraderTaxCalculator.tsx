import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'
import { saBill, incomeTaxOnTaxable, personalAllowance } from '@/data/self-assessment'

// Bands, Class 4, payments on account and dates all come from the shared Self Assessment module
const YEAR = '2026-27' as const
const TRADING_ALLOWANCE = 1_000

function calculate(revenue: number, expenses: number, otherIncome: number, scottish: boolean, overPensionAge = false) {
  // £1,000 trading allowance or actual expenses, whichever is more. The allowance cannot create a loss.
  const allowance = Math.min(TRADING_ALLOWANCE, revenue)
  const usesAllowance = revenue > 0 && allowance > expenses
  const deducted = usesAllowance ? allowance : expenses
  const profit = Math.max(0, revenue - deducted)
  // Tax already taken from a salary or pension through PAYE, on the standard tax code
  const paye = incomeTaxOnTaxable(otherIncome - personalAllowance(otherIncome), scottish, YEAR)
  const s = saBill({ year: YEAR, profit, otherIncome, taxDeducted: paye, scottish, overPensionAge })
  const incomeTax = s.incomeTax - paye
  const totalTax = incomeTax + s.class4
  return {
    revenue, deducted, usesAllowance, profit, loss: Math.max(0, expenses - revenue), incomeTax, class4: s.class4, totalTax,
    // The allowance is not money spent, so what is left is worked out from the real costs
    paye, takeHome: Math.max(0, revenue - expenses) - totalTax, effectiveRate: profit > 0 ? (totalTax / profit) * 100 : 0,
    poa: s.poa, dueJanuary: s.dueJanuary, dueJuly: s.dueJuly, year: s.year, totalIncome: s.totalIncome,
  }
}

export default function SoleTraderTaxCalculator() {
  const [revenue, setRevenue] = useState('60000')
  const [expenses, setExpenses] = useState('5000')
  const [other, setOther] = useState('')
  const [scotland, setScotland] = useState(false)
  const [pensionAge, setPensionAge] = useState(false)

  const r = parseFloat(revenue.replace(/[£,\s]/g, '')) || 0
  const e = parseFloat(expenses.replace(/[£,\s]/g, '')) || 0
  const o = parseFloat(other.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(r, e, o, scotland, pensionAge), [r, e, o, scotland, pensionAge])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Total Revenue / Turnover</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={revenue} onChange={(ev) => setRevenue(ev.target.value)} placeholder="60,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Total Revenue / Turnover" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Allowable Expenses</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input type="text" inputMode="numeric" value={expenses} onChange={(ev) => setExpenses(ev.target.value)} placeholder="10,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Allowable Expenses" /></div>
        </div>
        <div>
          <label htmlFor="st-other" className="block text-sm font-medium mb-2">Salary or pension before tax (optional)</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input id="st-other" type="text" inputMode="numeric" value={other} onChange={(ev) => setOther(ev.target.value)} placeholder="0" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        </div>
      </div>

      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={scotland} onChange={(ev) => setScotland(ev.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I pay Scottish Income Tax (Class 4 NI is the same across the UK)</span></label>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={pensionAge} onChange={(ev) => setPensionAge(ev.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I reached State Pension age before 6 April 2026 (no Class 4 NI)</span></label>

      {r > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">{o > 0 ? 'Left from the business after tax' : 'Take-Home Pay'}</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.takeHome)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.takeHome / 12)}/month &middot; Effective rate: {formatPercent(result.effectiveRate)}</p>
          </div>

          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2.5">Revenue</td><td className="text-right tabular-nums font-medium">{formatCurrency(result.revenue)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2.5">{result.usesAllowance ? 'Trading allowance' : 'Expenses'}</td><td className="text-right tabular-nums">-{formatCurrency(result.deducted)}</td></tr>
              <tr className="border-b border-border font-medium"><td className="py-2.5">Taxable Profit</td><td className="text-right tabular-nums">{formatCurrency(result.profit)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2.5 text-destructive">Income Tax{o > 0 ? ' on the profit' : ''}</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.incomeTax)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2.5 text-destructive">Class 4 NI (6%/2%)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.class4)}</td></tr>
              <tr className="font-semibold"><td className="py-2.5 text-primary">{result.usesAllowance ? 'Take Home, after your actual costs and tax' : 'Take Home'}</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.takeHome)}</td></tr>
            </tbody>
          </table>
          {result.loss > 0 && <p className="text-sm">Your expenses are {formatCurrency(result.loss)} more than your turnover, so there is no tax on the business. Put the loss on your tax return so that you can use it against other income or later profits.</p>}
          {result.usesAllowance && <p className="text-xs text-muted-foreground">Your expenses are below £1,000, so this uses the £1,000 trading allowance instead. You cannot use the allowance on income from your own company, your partnership or your employer.</p>}
          {result.totalTax > 0 && (
            <div className="rounded-xl border border-border p-4 text-sm space-y-1">
              <p className="font-medium">When you pay it, if 2026/27 is your first year</p>
              <p className="flex justify-between gap-3"><span>By {result.year.deadline}</span><span className="tabular-nums">{formatCurrency(result.dueJanuary)}</span></p>
              {result.poa.required && <p className="flex justify-between gap-3"><span>By {result.year.julyPayment}</span><span className="tabular-nums">{formatCurrency(result.dueJuly)}</span></p>}
              <p className="text-xs text-muted-foreground">{result.poa.required
                ? `January is the whole ${result.year.label} bill plus half as much again towards ${result.year.nextLabel}, and July is the other half. Payments on account you have already made for ${result.year.label} come off the January figure.`
                : `No payments on account, because the bill is under £1,000 or more than 80% of your tax is deducted through PAYE.`}</p>
              {result.totalTax < 3_000 && result.totalTax <= result.paye && <p className="text-xs text-muted-foreground">File online by 30 December {result.year.paperDeadline.slice(-4)} and HMRC normally collects a bill under £3,000 through your tax code instead, with nothing due in January and no payments on account. You can ask it not to on the return.</p>}
            </div>
          )}
          <p className="text-xs text-muted-foreground">{o > 0 ? 'Assumes PAYE has taken the right Income Tax from your salary or pension on the standard code. If you also pay Class 1 NI on a salary, an annual maximum can cut the Class 4 shown here: the side hustle tax calculator applies it. ' : ''}Leaves out rent, dividends and savings interest, student loan repayments and the High Income Child Benefit Charge, which starts when your income passes £60,000.</p>
        </div>
      )}
    </div>
  )
}
