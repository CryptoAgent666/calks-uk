import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { EV_LOSS_PCT, EV_PUBLIC_RAPID_P, EV_PUBLIC_STANDARD_P, PETROL_P, ppm } from '@/data/fuel-prices'

function calculate(batteryKwh: number, currentPct: number, targetPct: number, homeRate: number, publicRate: number, efficiency: number, lossPct: number) {
  const kwhNeeded = batteryKwh * ((targetPct - currentPct) / 100)
  // You pay for the electricity that leaves the charger, not the part that reaches the battery.
  const kwhPaid = kwhNeeded / (1 - lossPct / 100)
  const homeCost = kwhPaid * (homeRate / 100)
  const publicCost = kwhPaid * (publicRate / 100)
  const rangeAdded = kwhNeeded * efficiency
  const costPerMileHome = rangeAdded > 0 ? homeCost / rangeAdded : null
  const costPerMilePublic = rangeAdded > 0 ? publicCost / rangeAdded : null
  // 7kW home charger time
  const hours7kw = kwhPaid / 7
  // 50kW rapid
  const hours50kw = kwhNeeded / 50

  return { kwhNeeded, kwhPaid, homeCost, publicCost, rangeAdded, costPerMileHome, costPerMilePublic, hours7kw, hours50kw }
}

export default function EVChargingCalculator() {
  const [battery, setBattery] = useState('60')
  const [current, setCurrent] = useState('20')
  const [target, setTarget] = useState('80')
  const [homeRate, setHomeRate] = useState('32.69')
  const [publicRate, setPublicRate] = useState(String(EV_PUBLIC_RAPID_P))
  const [efficiency, setEfficiency] = useState('3.5')
  const [loss, setLoss] = useState(String(EV_LOSS_PCT))

  const b = parseFloat(battery) || 0
  const c = Math.min(100, Math.max(0, parseFloat(current) || 0))
  const t = Math.min(100, Math.max(0, parseFloat(target) || 0))
  const l = Math.min(50, Math.max(0, parseFloat(loss) || 0))
  const pub = parseFloat(publicRate) || 0
  const result = useMemo(() => calculate(b, c, t, parseFloat(homeRate)||0, pub, Math.max(0, parseFloat(efficiency)||0), l), [b, c, t, homeRate, pub, efficiency, l])
  // An empty box is not a 0: ask for it. A typed 0% charge or 0% losses is a real answer.
  const missing = [[battery, 'battery size'], [current, 'current charge'], [target, 'target charge'], [loss, 'charging losses']]
    .filter(([text, name]) => (name === 'battery size' ? !(parseFloat(text) > 0) : Number.isNaN(parseFloat(text)))).map(([, name]) => name)
  const perMile = (v: number | null) => (v === null ? 'Enter mi/kWh for the cost per mile' : `${(v * 100).toFixed(1)}p/mile`)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Battery Size (kWh)</label><input type="number" min="10" max="200" value={battery} onChange={(e) => setBattery(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Battery Size (kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Current Charge (%)</label><input type="number" min="0" max="100" value={current} onChange={(e) => setCurrent(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Charge (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Target Charge (%)</label><input type="number" min="0" max="100" value={target} onChange={(e) => setTarget(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Target Charge (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Home Rate (p/kWh)</label><input type="number" min="0" step="0.1" value={homeRate} onChange={(e) => setHomeRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Home Rate (p/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Public Rate (p/kWh)</label><input type="number" min="0" step="1" value={publicRate} onChange={(e) => setPublicRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Public Rate (p/kWh)" />
          <div className="flex gap-2 mt-2">
            {[{ l: 'Standard', v: EV_PUBLIC_STANDARD_P }, { l: 'Rapid', v: EV_PUBLIC_RAPID_P }].map(o => (
              <button aria-pressed={pub === o.v} key={o.l} type="button" onClick={() => setPublicRate(String(o.v))} className={`flex-1 px-2 py-2.5 rounded-xl text-sm font-medium transition-colors border ${pub === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{o.l} {o.v}p</button>
            ))}
          </div>
        </div>
        <div><label className="block text-sm font-medium mb-2">Efficiency (mi/kWh)</label><input type="number" min="1" max="6" step="0.1" value={efficiency} onChange={(e) => setEfficiency(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Efficiency (mi/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Charging Losses (%)</label><input type="number" min="0" max="50" step="1" value={loss} onChange={(e) => setLoss(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Charging Losses (%)" /></div>
      </div>
      <p className="text-xs text-muted-foreground">Public prices are Zapmap&apos;s UK pay-as-you-go averages for November 2026: standard is up to 49 kW, rapid is 50 kW and faster. Losses are electricity you pay for that never reaches the battery: tests by the German motoring club ADAC found 5 to 7% on an 11 kW wallbox, 13 to 24% on a household socket and 1 to 10% in the car on a rapid charger. Use the miles per kWh on your car&apos;s display. An official (WLTP) figure already includes charging losses, so with it the cost per mile here comes out too high. The rapid time assumes a steady 50 kW, and charging slows down above about 80%.</p>

      {missing.length > 0 && <p className="text-sm text-muted-foreground">Enter the {missing.join(', ')} to see a cost.</p>}

      {missing.length === 0 && t <= c && (
        <p className="text-sm text-muted-foreground">Set the target charge above the current charge to see a cost.</p>
      )}

      {missing.length === 0 && result.kwhNeeded > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Home Charging Cost</p><p className="text-xl font-bold text-green-700 dark:text-green-400">{homeRate.trim() === '' ? 'Enter the home rate' : formatCurrency(result.homeCost)}</p><p className="text-xs text-muted-foreground">{homeRate.trim() !== '' && perMile(result.costPerMileHome)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Public Charging Cost</p><p className="text-xl font-bold">{publicRate.trim() === '' ? 'Enter the public rate' : formatCurrency(result.publicCost)}</p><p className="text-xs text-muted-foreground">{publicRate.trim() !== '' && perMile(result.costPerMilePublic)}</p></div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Electricity You Pay For</p><p className="text-lg font-bold">{result.kwhPaid.toFixed(1)} kWh</p><p className="text-xs text-muted-foreground">{result.kwhNeeded.toFixed(1)} kWh into the battery</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Range Added</p><p className="text-lg font-bold">{result.rangeAdded.toFixed(0)} mi</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">7kW Home</p><p className="text-lg font-bold">{result.hours7kw.toFixed(1)}h</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">50kW Rapid</p><p className="text-lg font-bold">{(result.hours50kw * 60).toFixed(0)} min</p></div>
          </div>
          <p className="text-xs text-muted-foreground">For comparison, a petrol car doing 40 mpg costs {ppm(40)} a mile in fuel at {PETROL_P}p a litre.</p>
        </div>
      )}
    </div>
  )
}
