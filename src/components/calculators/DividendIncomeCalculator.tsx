import WholeYears from '@/components/WholeYears'
import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { saBill } from '@/data/self-assessment'

function calculate(investmentAmount: number, dividendYield: number, growthRate: number, years: number, reinvest: boolean, otherIncome = 0) {
  let balance = investmentAmount
  let totalDividends = 0
  const schedule: { year: number; balance: number; dividend: number; totalDivs: number }[] = []

  for (let y = 1; y <= years; y++) {
    const dividend = balance * (dividendYield / 100)
    totalDividends += dividend
    if (reinvest) balance += dividend
    balance *= (1 + growthRate / 100)
    schedule.push({ year: y, balance, dividend, totalDivs: totalDividends })
  }

  const annualDividend = investmentAmount * (dividendYield / 100)
  const monthlyDividend = annualDividend / 12

  // 2026/27 dividend tax on the first year's dividends held outside an ISA or
  // pension. Dividends sit on top of other income: any unused Personal
  // Allowance covers them first, the £500 allowance is taxed at 0% but still
  // uses band space, and the rest is taxed at 10.75% / 35.75% / 39.35%
  // (England, Wales and NI bands; Scotland uses the same UK dividend rates). saBill uses the Personal
  // Allowance in the way that makes the whole bill smallest, like the dividend tax calculator.
  const withDividends = saBill({ year: '2026-27', profit: 0, otherIncome, dividends: annualDividend })
  const without = saBill({ year: '2026-27', profit: 0, otherIncome })
  const dividendTax = withDividends.dividendTax
  // Extra income tax on the other income: the £100,000 taper, or allowance moved to the dividends
  const otherTax = Math.max(0, withDividends.incomeTax - without.incomeTax)
  const moved = withDividends.allowanceMoved
  const tapered = withDividends.personalAllowance < without.personalAllowance
  const extraTax = dividendTax + otherTax
  const effectiveRate = annualDividend > 0 ? (extraTax / annualDividend) * 100 : 0

  return { balance, totalDividends, annualDividend, monthlyDividend, dividendTax, otherTax, moved, tapered, extraTax, effectiveRate, schedule: schedule.filter((_, i) => (i + 1) % 5 === 0 || i === 0 || i === years - 1) }
}

export default function DividendIncomeCalculator() {
  const [amount, setAmount] = useState('100000')
  const [divYield, setDivYield] = useState('4')
  const [growth, setGrowth] = useState('3')
  const [years, setYears] = useState('10')
  const [reinvest, setReinvest] = useState(true)
  const [other, setOther] = useState('35000')

  const a = Math.max(0, parseFloat(amount.replace(/[£,\s]/g, '')) || 0)
  const d = parseFloat(divYield) || 0
  const g = parseFloat(growth) || 0
  const y = parseInt(years) || 0
  const o = Math.max(0, parseFloat(other.replace(/[£,\s]/g, '')) || 0)
  const problem = divYield.trim() === '' || growth.trim() === ''
    ? 'Enter a dividend yield and capital growth to see the result. Either can be 0.'
    : y < 1 || y > 50
    ? 'Enter between 1 and 50 years.'
    : d < 0 || d > 30
      ? 'Enter a dividend yield between 0% and 30%.'
      : g < -50 || g > 30
        ? 'Enter capital growth between -50% and 30%.'
        : ''
  const result = useMemo(() => calculate(a, d, g, problem ? 1 : y, reinvest, o), [a, d, g, y, reinvest, o, problem])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Investment Amount</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Investment Amount" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Dividend Yield (%)</label><input type="number" min="0" max="15" step="0.1" value={divYield} onChange={(e) => setDivYield(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Dividend Yield (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Capital Growth (%)</label><input type="number" min="-5" max="15" step="0.5" value={growth} onChange={(e) => setGrowth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Capital Growth (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Other Taxable Income</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={other} onChange={(e) => setOther(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Other Taxable Income (salary, pension, rent)" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Years</label><input type="number" min="1" max="30" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Years" /><WholeYears value={years} /></div>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={reinvest} onChange={(e) => setReinvest(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Reinvest dividends (DRIP)</span></label>

      {problem && <p className="text-sm text-muted-foreground" role="status">{problem}</p>}

      {a > 0 && !problem && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-primary/10 p-5 text-center"><p className="text-sm text-muted-foreground">Annual Dividend Income</p><p className="text-2xl font-bold text-primary mt-1">{formatCurrency(result.annualDividend)}</p><p className="text-xs text-muted-foreground">{formatCurrency(result.monthlyDividend)}/month</p></div>
            <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-5 text-center"><p className="text-sm text-muted-foreground">Portfolio in {y} {y === 1 ? 'Year' : 'Years'}</p><p className="text-2xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.balance)}</p><p className="text-xs text-muted-foreground">Total dividends: {formatCurrency(result.totalDividends)}</p></div>
          </div>
          {other.trim() === ''
            ? <p className="text-sm text-muted-foreground" role="status">Enter your other taxable income to see the tax on dividends held outside an ISA. Type 0 if you have none.</p>
            : <div className="rounded-xl bg-muted/50 p-3 text-center text-sm">Estimated tax on year-one dividends outside an ISA, with {formatCurrency(o)} of other income: {formatCurrency(result.extraTax)}/year ({result.effectiveRate.toFixed(2)}% of the dividends) &middot; First £500 at 0%, then 10.75% / 35.75% / 39.35% by band (2026/27){result.otherTax > 0 && <> &middot; That is {formatCurrency(result.dividendTax)} of dividend tax and {formatCurrency(result.otherTax)} more income tax on your other income at England, Wales and NI rates, because {result.tapered && 'the dividends reduce your Personal Allowance'}{result.tapered && result.moved > 0 && ' and '}{result.moved > 0 && <>{formatCurrency(result.moved)} of your Personal Allowance is set against the dividends, which makes the whole bill smaller</>}</>}</div>}

          {result.schedule.length > 0 && (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Year</th><th className="text-right py-2 font-medium text-muted-foreground">Dividend</th><th className="text-right py-2 font-medium text-muted-foreground">Total Divs</th><th className="text-right py-2 font-medium text-muted-foreground">Portfolio</th></tr></thead>
              <tbody>{result.schedule.map(r => (
                <tr key={r.year} className="border-b border-border/50"><td className="py-1.5">{r.year}</td><td className="text-right tabular-nums">{formatCurrency(r.dividend)}</td><td className="text-right tabular-nums text-green-600">{formatCurrency(r.totalDivs)}</td><td className="text-right tabular-nums font-medium">{formatCurrency(r.balance)}</td></tr>
              ))}</tbody>
            </table></div>
          )}
          <p className="text-xs text-muted-foreground">The projection uses dividends before tax, which fits an ISA or pension. Outside a wrapper any tax due has to be paid from somewhere, so a reinvested portfolio would grow more slowly than shown.</p>
        </div>
      )}
    </div>
  )
}
