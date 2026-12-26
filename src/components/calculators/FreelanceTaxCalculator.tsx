import { useState, useMemo } from 'react'
import { formatCurrency, formatPercent } from '@/utils'
import { incomeTaxFor } from '@/data/scottish-income-tax'
import { class4 as class4On } from '@/data/self-assessment'
import { STUDENT_LOAN_PLANS, type PlanId } from '@/data/second-job'

const TRADING_ALLOWANCE = 1_000 // 2026/27; £3,000 announced from 6 April 2027 (Budget 2026)

function calculate(dayRate: number, daysPerMonth: number, monthsPerYear: number, expenses: number, accountancyFee: number, scottish: boolean, plan: PlanId = 'none', overPensionAge = false) {
  const grossRevenue = dayRate * daysPerMonth * monthsPerYear
  const costs = expenses + accountancyFee
  const netProfit = grossRevenue - costs
  // The trading allowance replaces real costs when it is worth more. It cannot create a loss.
  const usesAllowance = grossRevenue > 0 && costs < TRADING_ALLOWANCE
  const taxableProfit = Math.max(0, grossRevenue - Math.max(costs, TRADING_ALLOWANCE))

  const tax = incomeTaxFor(scottish ? 'scotland' : 'ruk', taxableProfit)
  // Class 2 NI ended on 6 April 2024. Class 4 stops from the 6 April after State Pension age.
  const class4 = overPensionAge ? 0 : class4On(taxableProfit)
  const { threshold, rate } = STUDENT_LOAN_PLANS[plan]
  const studentLoan = Math.floor(Math.max(0, taxableProfit - threshold) * rate) // HMRC rounds down to whole pounds

  const totalTax = tax + class4
  const takeHome = netProfit - totalTax - studentLoan
  const effectiveRate = grossRevenue > 0 ? (totalTax / grossRevenue) * 100 : 0
  const needsVAT = grossRevenue > 90_000

  return { grossRevenue, expenses, accountancyFee, netProfit, usesAllowance, taxableProfit, tax, class4, studentLoan, totalTax, takeHome, effectiveRate, needsVAT, hourlyTakeHome: takeHome / (daysPerMonth * monthsPerYear * 8) }
}

export default function FreelanceTaxCalculator() {
  const [rate, setRate] = useState('350')
  const [days, setDays] = useState('20')
  const [months, setMonths] = useState('11')
  const [expenses, setExpenses] = useState('3000')
  const [accountancy, setAccountancy] = useState('500')
  const [scotland, setScotland] = useState(false)
  const [plan, setPlan] = useState<PlanId>('none')
  const [pensionAge, setPensionAge] = useState(false)

  const r = parseFloat(rate) || 0
  const d = parseFloat(days) || 0
  const m = parseFloat(months) || 0
  const e = parseFloat(expenses.replace(/[£,\s]/g, '')) || 0
  const a = parseFloat(accountancy) || 0
  const result = useMemo(() => calculate(r, d, m, e, a, scotland, plan, pensionAge), [r, d, m, e, a, scotland, plan, pensionAge])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Day Rate</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" value={rate} onChange={(ev) => setRate(ev.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Day Rate" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Days/Month</label><input type="number" min="0.5" max="23" step="0.5" value={days} onChange={(ev) => setDays(ev.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Days/Month" /></div>
        <div><label className="block text-sm font-medium mb-2">Months/Year</label><input type="number" min="1" max="12" value={months} onChange={(ev) => setMonths(ev.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Months/Year" /></div>
        <div><label className="block text-sm font-medium mb-2">Annual Expenses</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={expenses} onChange={(ev) => setExpenses(ev.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Expenses" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Accountancy Fee</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" value={accountancy} onChange={(ev) => setAccountancy(ev.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Accountancy Fee" /></div></div>
        <div className="col-span-2 sm:col-span-1"><label htmlFor="fl-loan" className="block text-sm font-medium mb-2">Student Loan</label><select id="fl-loan" value={plan} onChange={(ev) => setPlan(ev.target.value as PlanId)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">{(Object.keys(STUDENT_LOAN_PLANS) as PlanId[]).map((id) => <option key={id} value={id}>{STUDENT_LOAN_PLANS[id].name}</option>)}</select></div>
      </div>

      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={scotland} onChange={(ev) => setScotland(ev.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I pay Scottish Income Tax (Class 4 NI is the same across the UK)</span></label>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={pensionAge} onChange={(ev) => setPensionAge(ev.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I reached State Pension age before 6 April 2026 (no Class 4 NI)</span></label>

      {r > 0 && d > 0 && m > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          {result.needsVAT && <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-3 text-center text-sm text-orange-800 dark:text-orange-300">Revenue exceeds £90K — you must register for VAT</div>}
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Annual Take-Home</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.takeHome)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.takeHome / 12)}/month &middot; {formatCurrency(result.hourlyTakeHome)}/hour effective</p>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Gross Revenue</td><td className="text-right tabular-nums font-medium">{formatCurrency(result.grossRevenue)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Expenses + Accountancy</td><td className="text-right tabular-nums">-{formatCurrency(result.expenses + result.accountancyFee)}</td></tr>
              <tr className="border-b border-border font-medium"><td className="py-2">Net Profit</td><td className="text-right tabular-nums">{formatCurrency(result.netProfit)}</td></tr>
              {result.usesAllowance && <tr className="border-b border-border/50"><td className="py-2 text-muted-foreground">Taxable after the £1,000 trading allowance</td><td className="text-right tabular-nums text-muted-foreground">{formatCurrency(result.taxableProfit)}</td></tr>}
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Income Tax</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.tax)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2 text-destructive">Class 4 NI (6%/2%)</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.class4)}</td></tr>
              {result.studentLoan > 0 && <tr className="border-b border-border/50"><td className="py-2 text-destructive">Student loan</td><td className="text-right tabular-nums text-destructive">-{formatCurrency(result.studentLoan)}</td></tr>}
              <tr className="font-semibold"><td className="py-2 text-primary">Take-Home</td><td className="text-right tabular-nums text-primary">{formatCurrency(result.takeHome)}</td></tr>
            </tbody>
          </table>
          <p className="text-xs text-center text-muted-foreground">Income Tax and NI: {formatPercent(result.effectiveRate)} of gross revenue</p>
          {result.usesAllowance && <p className="text-xs text-muted-foreground">Your costs are below £1,000, so this uses the £1,000 trading allowance instead. You cannot use it on income from your own company, your partnership or your employer.</p>}
          {result.grossRevenue > 20_000 && <p className="text-xs text-muted-foreground">Making Tax Digital: turnover over £20,000 in 2026/27 means quarterly updates to HMRC from 6 April 2028. They start on 6 April 2027 if your turnover was over £30,000 in 2025/26, and you should already be sending them if it was over £50,000 in 2024/25.</p>}
          <p className="text-xs text-muted-foreground">This assumes freelance profit is your only income. If you also have a job, use the <a href="/calculator/side-hustle-tax-calculator/" className="text-primary underline">side hustle tax calculator</a>, because your salary uses the Personal Allowance first.</p>
        </div>
      )}
    </div>
  )
}
