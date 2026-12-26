import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type Period = 'month' | 'year'

function calculate(fixedCosts: number, pricePerUnit: number, variableCostPerUnit: number, targetProfit: number, expectedUnits: number) {
  if (pricePerUnit <= variableCostPerUnit) return null
  // Rounding the margin and the small tolerance stop binary float noise pushing an exact answer up
  // a unit: £5.10 - £2.10 comes out as 2.9999999999999996, which would turn 300 units into 301.
  const contributionMargin = Math.round((pricePerUnit - variableCostPerUnit) * 1e6) / 1e6
  const unitsFor = (amount: number) => Math.max(0, Math.ceil(amount / contributionMargin - 1e-9))
  const breakEvenUnits = unitsFor(fixedCosts)
  const targetUnits = unitsFor(fixedCosts + targetProfit)
  const expectedProfit = expectedUnits * contributionMargin - fixedCosts
  // How far sales can fall before a loss, as a share of expected sales
  const safetyPct = expectedUnits > 0 ? ((expectedUnits - breakEvenUnits) / expectedUnits) * 100 : 0
  const breakEvenRevenue = breakEvenUnits * pricePerUnit
  const marginPct = (contributionMargin / pricePerUnit) * 100

  return { breakEvenUnits, breakEvenRevenue, contributionMargin, marginPct, targetUnits, targetRevenue: targetUnits * pricePerUnit, expectedProfit, safetyPct }
}

// Text that is not an amount ("13k") is NaN, so it gets a message and not a wrong answer
function money(text: string) {
  const plain = text.replace(/[£,\s]/g, '')
  return /^(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : NaN
}
const optional = (text: string) => (text.trim() === '' ? 0 : money(text))

function validationMessage(fixed: number, price: number, variable: number, target: number, expected: number) {
  if (!Number.isFinite(fixed) || fixed < 0) return 'Enter fixed costs in figures, such as 5,000, or 0.'
  if (!Number.isFinite(price) || price <= 0) return 'Enter a price per unit above zero.'
  if (!Number.isFinite(variable) || variable < 0) return 'Enter a variable cost per unit of zero or more.'
  if (variable >= price) return 'Price per unit must exceed variable cost per unit to break even.'
  if (!Number.isFinite(target)) return 'Enter the target profit in figures, or leave it blank.'
  if (!Number.isFinite(expected)) return 'Enter the units you expect to sell in figures, or leave it blank.'
  return null
}

export default function BreakEvenCalculator() {
  const [fixed, setFixed] = useState('5000')
  const [period, setPeriod] = useState<Period>('month')
  const [price, setPrice] = useState('25')
  const [variable, setVariable] = useState('10')
  const [target, setTarget] = useState('')
  const [expected, setExpected] = useState('')

  const f = money(fixed)
  const p = parseFloat(price)
  const v = parseFloat(variable)
  const goal = optional(target)
  const units = optional(expected)
  const message = validationMessage(f, p, v, goal, units)
  const result = useMemo(() => (message ? null : calculate(f, p, v, goal, units)), [message, f, p, v, goal, units])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Fixed Costs</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={fixed} onChange={(e) => setFixed(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Fixed Costs" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Fixed Costs Period</label><select value={period} onChange={(e) => setPeriod(e.target.value as Period)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Fixed Costs Period"><option value="month">Month</option><option value="year">Year</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Price per Unit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Price per Unit" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Variable Cost per Unit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="number" min="0" step="0.01" value={variable} onChange={(e) => setVariable(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Variable Cost per Unit" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Target Profit (optional)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="2,000" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Target Profit (optional)" /></div><p className="text-xs text-muted-foreground mt-1">Per {period}, before tax</p></div>
        <div><label className="block text-sm font-medium mb-2">Expected Sales (optional)</label><input type="text" inputMode="decimal" value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="400" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Expected Sales in units (optional)" /><p className="text-xs text-muted-foreground mt-1">Units per {period}</p></div>
      </div>
      <p className="text-xs text-muted-foreground">VAT-registered? Enter the price and costs without VAT, because the VAT you charge is not yours to keep. Not registered? Enter costs with the VAT you pay on them, because you cannot claim it back.</p>

      {result ? (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Break-Even Point</p>
            <p className="text-3xl font-bold text-primary mt-1">{result.breakEvenUnits.toLocaleString('en-GB')} units per {period}</p>
            <p className="text-sm text-muted-foreground mt-1">Revenue at that many whole units: {formatCurrency(result.breakEvenRevenue)} per {period}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Contribution Margin</p><p className="text-lg font-bold">{formatCurrency(result.contributionMargin)}/unit</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Margin %</p><p className="text-lg font-bold">{result.marginPct.toFixed(1)}%</p></div>
          </div>
          {goal > 0 && <p className="text-sm">To make {formatCurrency(goal)} profit per {period}: <span className="font-semibold">{result.targetUnits.toLocaleString('en-GB')} units</span>, or {formatCurrency(result.targetRevenue)} of sales.</p>}
          {units > 0 && <p className="text-sm">Selling {units.toLocaleString('en-GB')} units per {period} makes {result.expectedProfit < 0 ? 'a loss' : 'a profit'} of <span className="font-semibold">{formatCurrency(Math.abs(result.expectedProfit))}</span>. {result.safetyPct >= 1 ? `Margin of safety: sales can fall by ${Math.floor(result.safetyPct + 1e-9)}% before you make a loss.` : result.expectedProfit < 0 ? 'That is below the break-even point, so there is no margin of safety.' : 'That leaves little or no margin of safety.'}</p>}
        </div>
      ) : message && (
        <div className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">{message}</div>
      )}
    </div>
  )
}
