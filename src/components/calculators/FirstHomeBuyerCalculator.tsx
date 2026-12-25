import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { defaultCosts, NATION_LABEL, propertyTax, registrationFee, TAX_NAME, type Nation } from '@/data/moving-costs'

function calculate(nation: Nation, price: number, deposit: number, salary: number, partnerSalary: number) {
  const totalIncome = salary + partnerSalary
  const maxBorrow = totalIncome * 4.5
  const maxProperty = maxBorrow + deposit
  const ltv = price > 0 ? Math.max(0, ((price - deposit) / price) * 100) : 0
  const depositPct = price > 0 ? Math.min(100, (deposit / price) * 100) : 0
  const canAfford = price <= maxProperty

  const tax = propertyTax(nation, price, { ftb: true, additional: false, nonResident: false })
  const mortgage = Math.max(0, price - deposit)
  // The same estimates as the moving cost and home buying calculators, VAT included
  const costs = defaultCosts(nation, price, mortgage > 0)
  const registration = registrationFee(nation, price, mortgage > 0)
  const totalUpfront = Math.min(deposit, price) + tax + costs.conveyancing + costs.searches + costs.survey + costs.mortgageFee + registration

  // Monthly mortgage (4.5% rate, 30yr)
  const monthlyRate = 0.045 / 12
  const payments = 30 * 12
  const monthlyMortgage = monthlyRate > 0 ? mortgage * (monthlyRate * Math.pow(1 + monthlyRate, payments)) / (Math.pow(1 + monthlyRate, payments) - 1) : mortgage / payments

  return { maxBorrow, maxProperty, canAfford, ltv, depositPct, tax, costs, registration, totalUpfront, monthlyMortgage, mortgage }
}

export default function FirstHomeBuyerCalculator() {
  const [nation, setNation] = useState<Nation>('england')
  const [price, setPrice] = useState('300000')
  const [deposit, setDeposit] = useState('30000')
  const [salary, setSalary] = useState('35000')
  const [partner, setPartner] = useState('30000')

  const p = parseFloat(price.replace(/[£,\s]/g, '')) || 0
  const d = parseFloat(deposit.replace(/[£,\s]/g, '')) || 0
  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const ps = parseFloat(partner.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(nation, p, d, s, ps), [nation, p, d, s, ps])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="col-span-2 sm:col-span-1"><label className="block text-sm font-medium mb-2">Where</label><select value={nation} onChange={(e) => setNation(e.target.value as Nation)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Where you are buying">{(Object.keys(NATION_LABEL) as Nation[]).map((n) => <option key={n} value={n}>{NATION_LABEL[n]}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Property Price</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Property Price" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Deposit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={deposit} onChange={(e) => setDeposit(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Deposit" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Your Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Partner Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={partner} onChange={(e) => setPartner(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Partner Salary" /></div></div>
      </div>

      {p > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-xl p-3 text-center text-sm font-medium ${result.canAfford ? 'bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400' : 'bg-destructive/10 text-destructive'}`}>
            {result.canAfford ? `Within 4.5 times your income: up to ${formatCurrency(result.maxBorrow)} of borrowing` : `Over budget at 4.5 times your income: the most you could pay is ${formatCurrency(result.maxProperty)}`}
          </div>
          {result.ltv > 95 && <p className="text-sm text-destructive">Your deposit is under 5% of the price. Most lenders stop at a 95% loan, so check a scheme or save a little more first.</p>}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Monthly Mortgage</p><p className="text-xl font-bold text-primary">{formatCurrency(result.monthlyMortgage)}</p><p className="text-xs text-muted-foreground">{result.mortgage > 0 ? 'at 4.5%, 30yr' : 'no mortgage needed'}</p></div>
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Total Upfront</p><p className="text-xl font-bold text-destructive">{formatCurrency(result.totalUpfront)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">LTV</p><p className="text-lg font-bold">{result.ltv.toFixed(0)}%</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Deposit</p><p className="text-lg font-bold">{result.depositPct.toFixed(0)}%</p></div>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Deposit</td><td className="text-right tabular-nums">{formatCurrency(Math.min(d, p))}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">{TAX_NAME[nation]}{nation === 'wales' ? ', no first-time buyer relief' : ', first-time buyer'}</td><td className="text-right tabular-nums">{formatCurrency(result.tax)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Solicitor (with VAT)</td><td className="text-right tabular-nums">{formatCurrency(result.costs.conveyancing)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Searches</td><td className="text-right tabular-nums">{formatCurrency(result.costs.searches)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Registration fee</td><td className="text-right tabular-nums">{formatCurrency(result.registration)}</td></tr>
              {result.costs.survey > 0 && <tr className="border-b border-border/50"><td className="py-2">Survey</td><td className="text-right tabular-nums">{formatCurrency(result.costs.survey)}</td></tr>}
              {result.costs.mortgageFee > 0 && <tr className="border-b border-border/50"><td className="py-2">Mortgage Fee</td><td className="text-right tabular-nums">{formatCurrency(result.costs.mortgageFee)}</td></tr>}
              <tr className="font-semibold"><td className="py-2">Total Cash Needed</td><td className="text-right tabular-nums text-destructive">{formatCurrency(result.totalUpfront)}</td></tr>
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">The solicitor, searches, survey and mortgage fee are typical estimates. Removals, furniture and buildings insurance come on top.{nation === 'scotland' ? ' No survey is added in Scotland because the seller\'s Home Report contains one.' : ''}</p>
        </div>
      )}
    </div>
  )
}
