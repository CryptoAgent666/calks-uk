import WholeYears from '@/components/WholeYears'
import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type Hold = 'average' | 'strong' | 'weak'
type Basis = 'new' | 'today'

// Share of the new price left at the end of years 0 to 5: webuyanycar's published milestones
// (19%, 31%, 42%, 51% and 60% lost). From year 6 the car loses 15% of its value a year, Auto
// Express's rule of thumb for UK cars, which leaves about 25% at 8 years and 18% at 10. Motorway
// puts the loss at around 80% by years 8 to 10.
const AVERAGE_LEFT = [1, 0.81, 0.69, 0.58, 0.49, 0.40]
const LATER_YEARS = 0.85

// Share left at three years for models that hold value well or badly: the middle of the ten slowest
// (33 to 41% lost) and ten fastest (69 to 73% lost) depreciating cars in Auto Express forecasts from
// CDL data, November and December 2026. The loss is spread over the years as for the average car.
const LEFT_AT_3: Record<Hold, number> = { average: 0.58, strong: 0.62, weak: 0.29 }

// Average forecast for new cars on sale, three years and 36,000 miles (Auto Express, September 2026).
const TRADE_FORECAST_AT_3 = 0.46

// Motorway's mileage guide: about 20% off for every 20,000 miles. We count only miles above 10,000 a year, the yearly average it suggests.
const NORMAL_MILES = 10_000

function shareLeft(age: number, hold: Hold): number {
  const average = age <= 5 ? AVERAGE_LEFT[age] : AVERAGE_LEFT[5] * Math.pow(LATER_YEARS, age - 5)
  if (age <= 3) return 1 - ((1 - average) * (1 - LEFT_AT_3[hold])) / (1 - LEFT_AT_3.average)
  return (average * LEFT_AT_3[hold]) / LEFT_AT_3.average
}

const mileageFactor = (milesAYear: number, years: number) => Math.pow(0.8, (Math.max(0, milesAYear - NORMAL_MILES) * years) / 20_000)

function calculate(price: number, currentAge: number, yearsToProject: number, hold: Hold, basis: Basis, miles: number) {
  // A price paid today already allows for the miles on the clock, so only miles still to come count
  const valueAt = (age: number) => basis === 'new'
    ? price * shareLeft(age, hold) * mileageFactor(miles, age)
    : (price * shareLeft(age, hold)) / shareLeft(currentAge, hold) * mileageFactor(miles, age - currentAge)

  const schedule: { year: number; age: number; value: number; depreciation: number; totalLost: number }[] = []
  const currentValue = valueAt(currentAge)
  let previous = currentValue
  for (let y = 1; y <= yearsToProject; y++) {
    const age = currentAge + y
    const value = valueAt(age)
    schedule.push({ year: y, age, value, depreciation: previous - value, totalLost: price - value })
    previous = value
  }

  return { currentValue, schedule, totalDepreciation: price - previous, futureLoss: currentValue - previous }
}

export default function CarDepreciationCalculator() {
  const [price, setPrice] = useState('25000')
  const [age, setAge] = useState('0')
  const [project, setProject] = useState('5')
  const [hold, setHold] = useState<Hold>('average')
  const [basis, setBasis] = useState<Basis>('new')
  const [miles, setMiles] = useState('10000')

  const p = Math.max(0, parseFloat(price.replace(/[£,\s]/g, '')) || 0)
  const a = Math.min(20, Math.max(0, parseInt(age) || 0))
  const typedYears = parseInt(project)
  const wantedYears = Number.isNaN(typedYears) ? 5 : typedYears // only a blank box falls back to 5
  const pr = Math.min(15, Math.max(1, wantedYears))
  const typedMiles = parseFloat(miles.replace(/[,\s]/g, ''))
  const m = Number.isNaN(typedMiles) ? NORMAL_MILES : Math.min(100_000, Math.max(0, typedMiles)) // a blank box counts as 10,000
  const result = useMemo(() => calculate(p, a, pr, hold, basis, m), [p, a, pr, hold, basis, m])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">{basis === 'new' ? 'Price When New' : 'Price Today'}</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label={basis === 'new' ? 'Price When New' : 'Price Today'} /></div></div>
        <div><label className="block text-sm font-medium mb-2">Current Age (years)</label><input type="number" min="0" max="20" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Age (years)" /><WholeYears value={age} used={a} /></div>
        <div><label className="block text-sm font-medium mb-2">Project Forward (years)</label><input type="number" min="1" max="15" value={project} onChange={(e) => setProject(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Project Forward (years)" /><WholeYears value={project} used={pr} /></div>
        <div><label htmlFor="cd-basis" className="block text-sm font-medium mb-2">The Price Is</label><select id="cd-basis" value={basis} onChange={(e) => setBasis(e.target.value as Basis)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"><option value="new">What it cost new</option><option value="today">What it costs today (used)</option></select></div>
        <div><label htmlFor="cd-hold" className="block text-sm font-medium mb-2">How the Model Holds Its Value</label><select id="cd-hold" value={hold} onChange={(e) => setHold(e.target.value as Hold)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"><option value="average">Average (58% left at 3 years)</option><option value="strong">Well (about 62% left at 3 years)</option><option value="weak">Badly (about 29% left at 3 years)</option></select></div>
        <div><label htmlFor="cd-miles" className="block text-sm font-medium mb-2">Miles a Year</label><input id="cd-miles" type="text" inputMode="numeric" value={miles} onChange={(e) => setMiles(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
      </div>

      {p > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Current Value</p><p className="text-xl font-bold text-primary">{formatCurrency(result.currentValue)}</p></div>
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Total Depreciation</p><p className="text-xl font-bold text-destructive">{formatCurrency(result.totalDepreciation)}</p></div>
          </div>
          <p className="text-sm text-center">From here it loses {formatCurrency(result.futureLoss)} over {pr} {pr === 1 ? 'year' : 'years'}, about {formatCurrency(result.futureLoss / (pr * 12))} a month on average.</p>
          {basis === 'new' && hold === 'average' && a < 3 && <p className="rounded-xl bg-muted/50 p-3 text-sm">For a new car, trade forecasts are lower. Auto Express puts the average car on sale at 46% of its price after three years and 36,000 miles, or {formatCurrency(p * TRADE_FORECAST_AT_3)} here (43% for electric cars). That is a part-exchange value.</p>}
          <p className="text-xs text-muted-foreground">Projecting {pr} {pr === 1 ? 'year' : 'years'} forward from age {a}{wantedYears !== pr || (parseInt(age) || 0) !== a ? ' (ages are limited to 0-20 and projections to 1-15 years)' : ''}, at {m.toLocaleString('en-GB')} miles a year. The average car has 81%, 69%, 58%, 49% and 40% of its new price left after years 1 to 5 (webuyanycar), then loses 15% of its value a year. The settings for models that hold value well or badly are the middle of Auto Express&apos;s ten best and ten worst forecasts for new cars, where the average is 46% left. Miles above 10,000 a year take off about 20% for every 20,000. Fewer miles can add value, but the tool does not count that. This is a model, not a valuation. Some electric cars lose about 70% in three years while others keep 60%, so look up the exact model before you buy.</p>
          <div className="overflow-x-auto"><table className="w-full text-xs sm:text-sm">
            <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Age</th><th className="pl-2 text-right py-2 font-medium text-muted-foreground">Value</th><th className="pl-2 text-right py-2 font-medium text-muted-foreground">Year's Loss</th><th className="pl-2 text-right py-2 font-medium text-muted-foreground">Total Lost</th></tr></thead>
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">{a} (now)</td><td className="pl-2 text-right tabular-nums font-medium">{formatCurrency(result.currentValue)}</td><td></td><td className="pl-2 text-right tabular-nums text-destructive">{formatCurrency(p - result.currentValue)}</td></tr>
              {result.schedule.map(r => (
                <tr key={r.year} className="border-b border-border/50"><td className="py-2">{r.age}</td><td className="pl-2 text-right tabular-nums font-medium">{formatCurrency(r.value)}</td><td className="pl-2 text-right tabular-nums text-destructive">{formatCurrency(r.depreciation)}</td><td className="pl-2 text-right tabular-nums text-destructive">{formatCurrency(r.totalLost)}</td></tr>
              ))}
            </tbody>
          </table></div>
        </div>
      )}
    </div>
  )
}
