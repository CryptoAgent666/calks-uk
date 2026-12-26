import WholeYears from '@/components/WholeYears'
import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type Hold = 'average' | 'strong' | 'weak'
type Basis = 'new' | 'today'

// Share of value lost in years 1 to 3. Average is this site's own curve (48% after three years).
// Strong (37%) and weak (69%) follow the ten slowest (33 to 42%) and ten fastest (69 to 73%)
// depreciating cars in Auto Express forecasts from CDL data, November and December 2026.
const FIRST_THREE: Record<Hold, number[]> = {
  average: [0.25, 0.18, 0.15],
  strong: [0.15, 0.14, 0.14],
  weak: [0.42, 0.28, 0.26],
}

function calculate(price: number, currentAge: number, yearsToProject: number, hold: Hold, basis: Basis) {
  // Indicative UK depreciation curve: a declining rate each year, applied to the
  // value at the start of that year. About 48% is lost after 3 years and 59%
  // after 5; from year 11 the car loses 4% a year.
  const depRates = [...FIRST_THREE[hold], 0.12, 0.10, 0.08, 0.07, 0.06, 0.05, 0.05]

  const schedule: { year: number; age: number; value: number; depreciation: number; totalLost: number }[] = []
  let value = price

  // Calculate value at current age, unless the price entered is already today's
  for (let y = 0; basis === 'new' && y < currentAge; y++) {
    const rate = y < depRates.length ? depRates[y] : 0.04
    value *= (1 - rate)
  }
  const currentValue = value

  // Project forward
  for (let y = 1; y <= yearsToProject; y++) {
    const age = currentAge + y
    const rate = age - 1 < depRates.length ? depRates[age - 1] : 0.04
    const dep = value * rate
    value -= dep
    schedule.push({ year: y, age, value, depreciation: dep, totalLost: price - value })
  }

  return { currentValue, schedule, totalDepreciation: price - (schedule[schedule.length - 1]?.value || currentValue) }
}

export default function CarDepreciationCalculator() {
  const [price, setPrice] = useState('25000')
  const [age, setAge] = useState('0')
  const [project, setProject] = useState('5')
  const [hold, setHold] = useState<Hold>('average')
  const [basis, setBasis] = useState<Basis>('new')

  const p = Math.max(0, parseFloat(price.replace(/[£,\s]/g, '')) || 0)
  const a = Math.min(20, Math.max(0, parseInt(age) || 0))
  const typedYears = parseInt(project)
  const wantedYears = Number.isNaN(typedYears) ? 5 : typedYears // only a blank box falls back to 5
  const pr = Math.min(15, Math.max(1, wantedYears))
  const result = useMemo(() => calculate(p, a, pr, hold, basis), [p, a, pr, hold, basis])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">{basis === 'new' ? 'Price When New' : 'Price Today'}</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label={basis === 'new' ? 'Price When New' : 'Price Today'} /></div></div>
        <div><label className="block text-sm font-medium mb-2">Current Age (years)</label><input type="number" min="0" max="20" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Age (years)" /><WholeYears value={age} used={a} /></div>
        <div><label className="block text-sm font-medium mb-2">Project Forward (years)</label><input type="number" min="1" max="15" value={project} onChange={(e) => setProject(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Project Forward (years)" /><WholeYears value={project} used={pr} /></div>
        <div><label htmlFor="cd-basis" className="block text-sm font-medium mb-2">The Price Is</label><select id="cd-basis" value={basis} onChange={(e) => setBasis(e.target.value as Basis)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"><option value="new">What it cost new</option><option value="today">What it costs today (used)</option></select></div>
        <div><label htmlFor="cd-hold" className="block text-sm font-medium mb-2">How the Model Holds Its Value</label><select id="cd-hold" value={hold} onChange={(e) => setHold(e.target.value as Hold)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"><option value="average">Average</option><option value="strong">Well (about 63% left at 3 years)</option><option value="weak">Badly (about 31% left at 3 years)</option></select></div>
      </div>

      {p > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Current Value</p><p className="text-xl font-bold text-primary">{formatCurrency(result.currentValue)}</p></div>
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Total Depreciation</p><p className="text-xl font-bold text-destructive">{formatCurrency(result.totalDepreciation)}</p></div>
          </div>
          <p className="text-xs text-muted-foreground">Projecting {pr} {pr === 1 ? 'year' : 'years'} forward from age {a}{wantedYears !== pr || (parseInt(age) || 0) !== a ? ' (ages are limited to 0-20 and projections to 1-15 years)' : ''}. Each year the car loses a declining share of its value: {FIRST_THREE[hold].map((r) => `${Math.round(r * 100)}%`).join(', ')}, 12% and 10% in years 1 to 5, then 8%, 7%, 6%, 5% and 5%, and 4% a year after that. This is a model, not a valuation. Some electric cars lose about 70% in three years while others keep 60%, so look up the exact model before you buy.</p>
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
