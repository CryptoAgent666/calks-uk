import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const APPLIANCES = [
  { name: 'Kettle', watts: 3000, defaultHours: 0.17 },
  { name: 'Washing Machine', watts: 500, defaultHours: 1 },
  { name: 'Tumble Dryer', watts: 2500, defaultHours: 1 },
  { name: 'Dishwasher (average draw)', watts: 900, defaultHours: 1 },
  { name: 'Oven', watts: 2000, defaultHours: 1 },
  { name: 'Microwave', watts: 800, defaultHours: 0.25 },
  { name: 'TV (55")', watts: 100, defaultHours: 4 },
  { name: 'Laptop', watts: 65, defaultHours: 6 },
  { name: 'Desktop PC', watts: 300, defaultHours: 6 },
  { name: 'Games Console', watts: 150, defaultHours: 2 },
  // 24-hour average draw, not the compressor's running watts: 30 W x 24 h = 263 kWh a year (~£86 at 32.69p)
  { name: 'Fridge-Freezer (average draw)', watts: 30, defaultHours: 24 },
  { name: 'Electric Shower', watts: 8500, defaultHours: 0.17 },
  { name: 'Hair Dryer', watts: 2200, defaultHours: 0.17 },
  { name: 'Iron', watts: 2400, defaultHours: 0.25 },
  { name: 'Fan Heater', watts: 2000, defaultHours: 3 },
  { name: 'LED Light Bulb', watts: 10, defaultHours: 5 },
]

function calculate(watts: number, hoursPerDay: number, elecRate: number) {
  const kwhPerDay = (watts * hoursPerDay) / 1000
  const dailyCost = kwhPerDay * (elecRate / 100)
  return { kwhPerDay, dailyCost, weeklyCost: dailyCost * 7, monthlyCost: dailyCost * 30.44, annualCost: dailyCost * 365 }
}

export default function ElectricityCostCalculator() {
  const [watts, setWatts] = useState('2000')
  const [hours, setHours] = useState('1')
  const [rate, setRate] = useState('32.69')
  const [preset, setPreset] = useState('')

  const w = Math.max(0, parseFloat(watts) || 0)
  const h = Math.min(24, Math.max(0, parseFloat(hours) || 0))
  const r = Math.max(0, parseFloat(rate) || 0)
  const result = useMemo(() => calculate(w, h, r), [w, h, r])
  const hourPence = (w * r) / 1000

  const selectAppliance = (value: string) => {
    setPreset(value)
    const a = APPLIANCES[parseInt(value)]
    if (!a) return
    setWatts(a.watts.toString())
    setHours(a.defaultHours.toString())
  }

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium mb-2">Quick Select Appliance</label>
        <select value={preset} onChange={(e) => selectAppliance(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Quick Select Appliance">
          <option value="">-- Select an appliance --</option>
          {APPLIANCES.map((a, i) => <option key={a.name} value={i}>{a.name} ({a.watts}W)</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Power (Watts)</label><input type="number" min="0" max="20000" value={watts} onChange={(e) => { setWatts(e.target.value); setPreset('') }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Power (Watts)" /></div>
        <div><label className="block text-sm font-medium mb-2">Hours per Day</label><input type="number" min="0" max="24" step="0.25" value={hours} onChange={(e) => { setHours(e.target.value); setPreset('') }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Hours per Day" /></div>
        <div><label className="block text-sm font-medium mb-2">Electricity Rate (p/kWh)</label><input type="number" min="0" max="60" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Electricity Rate (p/kWh)" /></div>
      </div>

      <p className="text-xs text-muted-foreground">Used a few times a week? Add up the hours in a week and divide by 7: three hours a week is 0.43 hours a day.</p>

      {w > 0 && rate.trim() === '' && (
        <p className="text-center text-sm">Enter the price per kWh from your bill, in pence, to see the cost.</p>
      )}
      {w > 0 && r > 0 && (
        <p className="text-center text-sm">Each hour of use costs <strong>{hourPence >= 100 ? formatCurrency(hourPence / 100) : `${hourPence.toFixed(hourPence >= 1 ? 1 : 2)}p`}</strong></p>
      )}
      {w > 0 && h > 0 && rate.trim() !== '' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-fade-in-up">
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Daily</p><p className="text-lg font-bold">{formatCurrency(result.dailyCost)}</p><p className="text-xs text-muted-foreground">{result.kwhPerDay.toFixed(2)} kWh</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Weekly</p><p className="text-lg font-bold">{formatCurrency(result.weeklyCost)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Monthly</p><p className="text-lg font-bold">{formatCurrency(result.monthlyCost)}</p></div>
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Annual</p><p className="text-xl font-bold text-primary">{formatCurrency(result.annualCost)}</p></div>
        </div>
      )}
    </div>
  )
}
