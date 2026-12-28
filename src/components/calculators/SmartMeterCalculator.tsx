import { useState } from 'react'
import { formatCurrency } from '@/utils'

const APPLIANCES = [
  // 24-hour average draw, not the compressor's running watts: 30 W x 24 h = 263 kWh a year
  { name: 'Fridge-Freezer (avg)', watts: 30, hours: 24, always: true },
  { name: 'Washing Machine', watts: 500, hours: 1, always: false },
  { name: 'Tumble Dryer', watts: 2500, hours: 0.5, always: false },
  { name: 'Dishwasher (average draw)', watts: 900, hours: 1, always: false },
  { name: 'Oven/Hob', watts: 2000, hours: 0.5, always: false },
  { name: 'Kettle', watts: 3000, hours: 0.1, always: false },
  { name: 'TV', watts: 100, hours: 4, always: false },
  { name: 'Laptop/PC', watts: 100, hours: 6, always: false },
  { name: 'Router', watts: 10, hours: 24, always: true },
  { name: 'Lighting (LED x10)', watts: 100, hours: 5, always: false },
  { name: 'Electric Shower', watts: 8500, hours: 0.15, always: false },
  { name: 'Heating (if electric)', watts: 2000, hours: 0, always: false },
  { name: 'Another appliance', watts: 1000, hours: 0, always: false },
]

// Blank is 0. Text that is not a plain number is null, so the row gets a message and not a wrong cost.
function amount(text: string) {
  const plain = text.replace(/\s/g, '').replace(/,(?=\d{3}(\D|$))/g, '')
  return plain === '' ? 0 : /^(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null
}

function calculate(appliances: { watts: number; hours: number }[], elecRate: number, standingCharge: number) {
  let dailyKwh = 0
  appliances.forEach(a => { dailyKwh += (a.watts * a.hours) / 1000 })
  const usageCost = dailyKwh * (elecRate / 100)
  const standingCost = standingCharge / 100
  const dailyCost = usageCost + standingCost
  return { dailyKwh, usageCost, standingCost, dailyCost, weeklyCost: dailyCost * 7, monthlyCost: dailyCost * 30.44, annualCost: dailyCost * 365 }
}

export default function SmartMeterCalculator() {
  // The typed text is kept: turning it into a number on each key press made "0.75" 24 hours and "1.5" 5 hours
  const [items, setItems] = useState(APPLIANCES.map(a => ({ name: a.name, watts: String(a.watts), hours: String(a.hours) })))
  const [rate, setRate] = useState('26.32')
  const [standing, setStanding] = useState('54.83')

  const r = amount(rate) ?? 0
  const sc = amount(standing)
  const rows = items.map(item => ({ watts: amount(item.watts), hours: amount(item.hours) }))
  const badRow = rows.findIndex(row => row.watts === null || row.hours === null || row.hours > 24)
  const problem = r <= 0 ? 'Enter your electricity rate in pence per kWh, above zero.'
    : sc === null ? 'Enter your standing charge in pence a day, or 0.'
    : badRow >= 0 ? `Check ${items[badRow].name}: enter the watts in figures, and from 0 to 24 hours a day.` : ''
  const result = calculate(rows.map(row => ({ watts: row.watts ?? 0, hours: row.hours ?? 0 })), r, sc ?? 0)

  const update = (i: number, field: 'watts' | 'hours', value: string) => setItems(prev => prev.map((item, idx) => idx === i ? { ...item, [field]: value } : item))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-4">
        <div><label className="block text-sm font-medium mb-2">Electricity Rate (p/kWh)</label><input type="number" min="0" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-48 rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Electricity Rate (p/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Standing Charge (p/day)</label><input type="number" min="0" step="0.1" value={standing} onChange={(e) => setStanding(e.target.value)} className="w-48 rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Standing Charge (p/day)" /></div>
      </div>
      <p className="text-xs text-muted-foreground">Rates start at the Ofgem cap average for Direct Debit, October to December 2026. Appliance rows show usage only.</p>

      <p className="text-xs text-muted-foreground">The rows are examples, so change them to match your home. For a kettle, TV or lamp, enter the watts on its label. A fridge, washing machine, dishwasher or dryer uses much less on average than its label watts, so work from the kWh on its energy label. That figure is for a year or for 100 cycles, as the label says, so divide it by 365 or by 100 first. Then enter the result as watts for 1 hour: 0.85 kWh is 850 watts.</p>

      <div className="space-y-2">
        {items.map((item, i) => (
          <div key={item.name} className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-xl border border-border p-3">
            <span className="text-sm font-medium w-full sm:w-36 shrink-0">{item.name}</span>
            <input type="text" inputMode="decimal" value={item.watts} onChange={(e) => update(i, 'watts', e.target.value)} aria-label={`${item.name} watts`} className="w-20 rounded-lg border border-input bg-background px-2 py-1.5 text-sm text-center font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
            <span className="text-xs text-muted-foreground">W</span>
            <input type="text" inputMode="decimal" value={item.hours} onChange={(e) => update(i, 'hours', e.target.value)} aria-label={`${item.name} hours per day`} className="w-20 rounded-lg border border-input bg-background px-2 py-1.5 text-sm text-center font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
            <span className="text-xs text-muted-foreground">hrs/day</span>
            <span className="text-sm font-medium ml-auto">£{(((rows[i].watts ?? 0) * (rows[i].hours ?? 0) / 1000) * (r / 100)).toFixed(2)}</span>
          </div>
        ))}
      </div>

      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}

      {!problem && <div className="rounded-2xl bg-primary/10 p-6 text-center animate-fade-in-up">
        <p className="text-sm text-muted-foreground">Estimated Daily Electricity Cost</p>
        <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.dailyCost)}</p>
        <p className="text-sm text-muted-foreground mt-1">{result.dailyKwh.toFixed(1)} kWh/day &middot; {formatCurrency(result.usageCost)} usage + {formatCurrency(result.standingCost)} standing charge</p>
        <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyCost)}/month &middot; {formatCurrency(result.annualCost)}/year, standing charge included</p>
      </div>}
    </div>
  )
}
