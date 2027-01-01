import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const LED_LIFE_HOURS = 25000 // rated life of a quality LED

function calculate(oldWatts: number, newWatts: number, bulbs: number, hoursPerDay: number, elecRate: number, ledCost: number) {
  const oldKwhYear = (oldWatts * hoursPerDay * 365 * bulbs) / 1000
  const newKwhYear = (newWatts * hoursPerDay * 365 * bulbs) / 1000
  const savedKwh = oldKwhYear - newKwhYear
  const annualSaving = savedKwh * (elecRate / 100)
  const oldCostYear = oldKwhYear * (elecRate / 100)
  const newCostYear = newKwhYear * (elecRate / 100)
  const totalLedCost = ledCost * bulbs
  const paybackMonths = annualSaving > 0 ? (totalLedCost / annualSaving) * 12 : 0
  // Years a 25,000-hour LED lasts at this daily use, and the saving over that life
  const lifeYears = hoursPerDay > 0 ? LED_LIFE_HOURS / (hoursPerDay * 365) : 0
  const lifetimeSaving = annualSaving * lifeYears

  return { oldKwhYear, newKwhYear, savedKwh, annualSaving, oldCostYear, newCostYear, totalLedCost, paybackMonths, lifeYears, lifetimeSaving }
}

const pos = (v: string) => Math.max(0, parseFloat(v) || 0)

export default function LedSavingsCalculator() {
  const [oldW, setOldW] = useState('60')
  const [newW, setNewW] = useState('8')
  const [bulbs, setBulbs] = useState('10')
  const [hours, setHours] = useState('5')
  const [rate, setRate] = useState('32.69')
  const [cost, setCost] = useState('3')

  const result = useMemo(() => calculate(pos(oldW), pos(newW), Math.floor(pos(bulbs)), Math.min(24, pos(hours)), pos(rate), pos(cost)), [oldW, newW, bulbs, hours, rate, cost])

  const r = pos(rate)
  const h = Math.min(24, pos(hours))
  const ledGiven = pos(newW) > 0 // a blank or 0W LED would show the whole old cost as a saving
  const perDay = `${h} ${h === 1 ? 'hour' : 'hours'} a day`

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Old Bulb (Watts)</label><input type="number" min="0" value={oldW} onChange={(e) => setOldW(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Old Bulb (Watts)" /></div>
        <div><label className="block text-sm font-medium mb-2">LED Bulb (Watts)</label><input type="number" min="0" value={newW} onChange={(e) => setNewW(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="LED Bulb (Watts)" /></div>
        <div><label className="block text-sm font-medium mb-2">Number of Bulbs</label><input type="number" min="1" max="100" value={bulbs} onChange={(e) => setBulbs(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number of Bulbs" /></div>
        <div><label className="block text-sm font-medium mb-2">Hours/Day</label><input type="number" min="0" max="24" value={hours} onChange={(e) => setHours(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Hours/Day" /></div>
        <div><label className="block text-sm font-medium mb-2">Elec Rate (p/kWh)</label><input type="number" min="0" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Elec Rate (p/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">LED Cost Each (£)</label><input type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="LED Cost Each (£)" /></div>
      </div>

      {r === 0 && (
        <div className="rounded-xl border border-border p-4 text-center text-sm">Enter the price per kWh from your electricity bill, in pence, to see the cost and the saving.</div>
      )}
      {!ledGiven && r > 0 && pos(oldW) > 0 && (
        <div className="rounded-xl border border-border p-4 text-center text-sm">Enter the watts printed on the LED bulb to see the saving.</div>
      )}
      {ledGiven && result.annualSaving > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center">
            <p className="text-sm text-muted-foreground">Annual Saving</p>
            <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(result.annualSaving)}</p>
            <p className="text-sm text-muted-foreground mt-1">{result.savedKwh.toFixed(0)} kWh saved &middot; {cost.trim() === '' ? 'Enter the LED cost to see the payback' : `Payback: ${result.paybackMonths.toFixed(1)} months`}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.lifetimeSaving)} over a 25,000-hour LED life ({result.lifeYears.toFixed(1)} years at {perDay}), before the cost of the bulbs</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Old Cost/Year</p><p className="text-lg font-bold text-destructive">{formatCurrency(result.oldCostYear)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">LED Cost/Year</p><p className="text-lg font-bold">{formatCurrency(result.newCostYear)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">LED Purchase</p><p className="text-lg font-bold">{cost.trim() === '' ? 'Enter cost' : formatCurrency(result.totalLedCost)}</p></div>
          </div>
        </div>
      )}
      {(parseFloat(oldW) || 0) > 0 && (parseFloat(newW) || 0) >= (parseFloat(oldW) || 0) && (
        <div className="rounded-xl border border-border p-4 text-center text-sm text-muted-foreground">No saving: the new bulb uses as much power as the old one, or more.</div>
      )}
      {r > 0 && (
        <div>
          <p className="text-sm font-medium mb-2 break-words">What one bulb costs to run at {r}p per kWh</p>
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="border-b border-border text-left"><th className="py-2 font-medium">Bulb</th><th className="py-2 font-medium text-right">An hour</th><th className="py-2 font-medium text-right">24 hours</th>{h > 0 && <th className="py-2 font-medium text-right">A year, {perDay}</th>}</tr></thead>
            <tbody>
              {[3, 5, 8, 10, 15, 60, 100].map((w) => (
                <tr key={w} className="border-b border-border"><td className="py-2">{w}W {w < 60 ? 'LED' : 'old bulb'}</td><td className="py-2 text-right">{((w * r) / 1000).toFixed(2)}p</td><td className="py-2 text-right">{((w * 24 * r) / 1000).toFixed(2)}p</td>{h > 0 && <td className="py-2 text-right">{formatCurrency((w * h * 365 * r) / 100000)}</td>}</tr>
              ))}
            </tbody>
          </table></div>
        </div>
      )}
    </div>
  )
}
