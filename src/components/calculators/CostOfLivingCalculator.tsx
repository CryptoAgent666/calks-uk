import { useState, useMemo } from 'react'
import { formatCurrency, ukIncomeTax, ukPersonalAllowance } from '@/utils'
import { AVERAGE_RENT, RENT, RENTS_MONTH } from '@/data/ons-rents'

// Prefilled monthly figures. Rent, council tax, energy and water are dated official averages; the rest are
// illustrative round figures for the user to overwrite.
const AVERAGES: Record<string, { label: string; avg: number }> = {
  rent: { label: 'Rent / Mortgage', avg: AVERAGE_RENT.uk }, // ONS average UK private rent
  council_tax: { label: 'Council Tax', avg: 199 }, // England average Band D 2026/27 £2,392 / 12
  energy: { label: 'Energy (gas + electric)', avg: 144 }, // Ofgem cap 1 Oct to 31 Dec 2026, £1,723 / 12
  water: { label: 'Water', avg: 53 }, // Water UK 2026/27 average bill £639 / 12
  broadband: { label: 'Broadband + Phone', avg: 45 },
  food: { label: 'Food & Groceries', avg: 300 }, // ONS average household, £69.20 a week, April 2022 to March 2025
  transport: { label: 'Transport / Car', avg: 250 },
  insurance: { label: 'Insurance (car, home, life)', avg: 120 },
  subscriptions: { label: 'Subscriptions (streaming etc.)', avg: 35 },
  clothing: { label: 'Clothing', avg: 50 },
  personal: { label: 'Personal Care', avg: 30 },
  social: { label: 'Social / Eating Out', avg: 150 },
  savings: { label: 'Savings / Investments', avg: 200 },
  other: { label: 'Other', avg: 100 },
}

// Scottish income tax 2026/27, as [top of band in taxable income, rate]. The bands sit on taxable income
// (after the Personal Allowance), so they move down when the allowance tapers above £100,000: starter to
// £3,967, basic to £16,956, intermediate to £31,092, higher to £62,430, advanced to £125,140, then top
// (gross limits £16,537, £29,526, £43,662, £75,000 and £125,140 with the full allowance).
const SCOTTISH_BANDS: [number, number][] = [[3_967, 0.19], [16_956, 0.20], [31_092, 0.21], [62_430, 0.42], [125_140, 0.45], [Infinity, 0.48]]

function scottishIncomeTax(gross: number): number {
  const taxable = Math.max(0, gross - ukPersonalAllowance(gross))
  let tax = 0
  let from = 0
  for (const [to, rate] of SCOTTISH_BANDS) {
    if (taxable > from) tax += (Math.min(taxable, to) - from) * rate
    from = to
  }
  return tax
}

// Annual take-home after income tax and employee NI (8% from £12,570 to £50,270, 2% above, UK-wide).
function annualTakeHome(gross: number, scotland: boolean): number {
  const tax = scotland ? scottishIncomeTax(gross) : ukIncomeTax(gross)
  let ni = 0
  if (gross > 12_570) { if (gross <= 50_270) ni = (gross - 12_570) * 0.08; else ni = (50_270 - 12_570) * 0.08 + (gross - 50_270) * 0.02 }
  return gross - tax - ni
}

// Typed money: "£1,200" and "1 200" read as 1200.
const amount = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

export default function CostOfLivingCalculator() {
  // Held as typed text, so a 0 and part-typed decimals such as "0." stay in the field.
  const [costs, setCosts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {}
    Object.entries(AVERAGES).forEach(([k, v]) => { init[k] = String(v.avg) })
    return init
  })
  const [salary, setSalary] = useState('35000')
  const [partner, setPartner] = useState('')
  const [scotland, setScotland] = useState(false)

  const totalMonthly = Object.values(costs).reduce((s, v) => s + amount(v), 0)
  const totalAnnual = totalMonthly * 12

  // Take-home after income tax and employee NI only (no pension, student loan or other deductions)
  // Each person is taxed on their own salary, so the second one is worked out separately and added.
  const monthlyTakeHome = (annualTakeHome(amount(salary), scotland) + annualTakeHome(amount(partner), scotland)) / 12
  const surplus = monthlyTakeHome - totalMonthly

  const update = (key: string, value: string) => setCosts(prev => ({ ...prev, [key]: value }))

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Annual Gross Salary</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Gross Salary" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Partner&apos;s Gross Salary (if any)</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={partner} onChange={(e) => setPartner(e.target.value)} placeholder="0" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Partner's Annual Gross Salary" /></div>
        </div>
        <div>
          <p id="col-tax-region" className="block text-sm font-medium mb-2">Where do you pay income tax?</p>
          <div role="group" aria-labelledby="col-tax-region" className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={!scotland} onClick={() => setScotland(false)} className={`px-3 py-3 rounded-xl text-sm font-medium border ${!scotland ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>England, Wales &amp; NI</button>
            <button type="button" aria-pressed={scotland} onClick={() => setScotland(true)} className={`px-3 py-3 rounded-xl text-sm font-medium border ${scotland ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border'}`}>Scotland</button>
          </div>
        </div>
      </div>

      <h3 className="text-sm font-semibold">Monthly Expenses</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {Object.entries(AVERAGES).map(([key, info]) => (
          <div key={key} className="flex items-center gap-2">
            <label htmlFor={`col-${key}`} className="text-sm text-muted-foreground w-40 shrink-0">{info.label}</label>
            <div className="relative flex-1"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">£</span>
              <input id={`col-${key}`} type="text" inputMode="decimal" value={costs[key]} onChange={(e) => update(key, e.target.value)} className="w-full rounded-lg border border-input bg-background pl-7 pr-2 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={`${info.label} (monthly £)`} /></div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Prefilled for a whole household, so overwrite them with your own bills. Rent: ONS UK average, {RENTS_MONTH} ({RENT.uk}). Council Tax: England average Band D, 2026/27 (£2,392 a year). Energy: Ofgem cap, October to December 2026 (£1,723 a year). Water: Water UK average, 2026/27 (£639 a year). Food: ONS average household, £69.20 a week over the three years to March 2025. The other lines are illustrative round figures. In Scotland, water and sewerage are charged on the Council Tax bill, so if you type the whole bill, put 0 for water. In Northern Ireland, put your rates in the Council Tax line and 0 for water, because homes there have no separate water bill.</p>

      <div className="space-y-4 animate-fade-in-up">
        <div className={`rounded-2xl p-6 text-center ${surplus >= 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}>
          <p className="text-sm text-muted-foreground">Monthly {surplus >= 0 ? 'Surplus' : 'Shortfall'}</p>
          <p className={`text-3xl font-bold mt-1 ${surplus >= 0 ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatCurrency(Math.abs(surplus))}</p>
          <p className="text-sm text-muted-foreground mt-1">Take-home{scotland ? ' (Scottish income tax)' : ''}: {formatCurrency(monthlyTakeHome)}/month &middot; Expenses: {formatCurrency(totalMonthly)}/month</p>
          <p className="text-xs text-muted-foreground mt-2">Take-home is after income tax and National Insurance only. Pension and student loan payments also come out of most pay, so add yours to the Other line. Benefits are not included.</p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Monthly Costs</p><p className="text-lg font-bold">{formatCurrency(totalMonthly)}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Annual Costs</p><p className="text-lg font-bold">{formatCurrency(totalAnnual)}</p></div>
          <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">% of Take-Home</p><p className="text-lg font-bold">{monthlyTakeHome > 0 ? `${((totalMonthly / monthlyTakeHome) * 100).toFixed(0)}%` : '–'}</p></div>
        </div>
      </div>
    </div>
  )
}
