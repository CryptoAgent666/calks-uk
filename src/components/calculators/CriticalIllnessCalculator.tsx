import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Indicative monthly premiums per £100,000 of level stand-alone critical illness cover, 25-year term.
// Ages 25-50: twice the £50,000 non-smoker and smoker quotes published by iam insured (page updated
// 6 September 2026, tables labelled December 2026; checked 2 December 2026):
// https://iaminsured.co.uk/life-insurance/guides/average-cost-of-critical-illness-cover-uk/
// Age 55 is extrapolated at the same five-year rate of increase as 45 to 50 (x1.75 non-smoker, x1.60 smoker).
const BASE_PER_100K: [number, number][] = [
  [25, 17.56], [30, 22.42], [35, 31.58], [40, 45.74], [45, 67.24], [50, 117.44], [55, 205.12],
]
// Smokers paid 40-78% more on the same quotes, varying by age, so they get their own table
const SMOKER_PER_100K: [number, number][] = [
  [25, 24.66], [30, 35.20], [35, 52.62], [40, 78.56], [45, 119.74], [50, 191.16], [55, 305.18],
]
// Decreasing cover, the type sold for repayment mortgages: twice the £50,000, 25-year quotes on the same page.
// Age 55 is extrapolated at the 45 to 50 rate of increase (x1.50), as above.
const DECREASING_PER_100K: [number, number][] = [
  [25, 13.18], [30, 17.28], [35, 23.12], [40, 32.42], [45, 47.08], [50, 70.56], [55, 105.75],
]
const DECREASING_SMOKER_PER_100K: [number, number][] = [
  [25, 16.62], [30, 22.88], [35, 34.90], [40, 53.62], [45, 80.54], [50, 121.22], [55, 182.45],
]
const MIN_AGE = 25
const MAX_AGE = 55

function basePremium(age: number, isSmoker: boolean, decreasing = false) {
  const table = decreasing
    ? (isSmoker ? DECREASING_SMOKER_PER_100K : DECREASING_PER_100K)
    : (isSmoker ? SMOKER_PER_100K : BASE_PER_100K)
  const a = Math.min(Math.max(age, MIN_AGE), MAX_AGE)
  for (let i = 1; i < table.length; i++) {
    const [a1, p1] = table[i]
    if (a <= a1) {
      const [a0, p0] = table[i - 1]
      // Premiums rise by a roughly constant percentage each year, so interpolate on a log scale
      return p0 * Math.pow(p1 / p0, (a - a0) / (a1 - a0))
    }
  }
  return table[table.length - 1][1]
}

// The published quotes are all for a 25-year term, so this adjustment for other terms is
// our own assumption, not a quoted figure: 0.85 up to 15 years, rising to 1.0 at 20 years,
// level to 25 years, then rising to 1.2 at 40 years.
function termAdjustment(termYears: number) {
  if (termYears <= 15) return 0.85
  if (termYears < 20) return 0.85 + ((termYears - 15) / 5) * 0.15
  if (termYears <= 25) return 1
  return 1 + ((Math.min(termYears, 40) - 25) / 15) * 0.2
}

function calculate(coverAmount: number, age: number, termYears: number, isSmoker: boolean, decreasing = false) {
  const base = basePremium(age, isSmoker, decreasing)
  const termFactor = termAdjustment(termYears)

  const monthlyPremium = (coverAmount / 100_000) * base * termFactor
  const annualPremium = monthlyPremium * 12
  const totalPremiums = annualPremium * termYears

  return { monthlyPremium, annualPremium, totalPremiums, coverAmount }
}

export default function CriticalIllnessCalculator() {
  const [cover, setCover] = useState('200000')
  const [age, setAge] = useState('35')
  const [term, setTerm] = useState('25')
  const [smoker, setSmoker] = useState(false)
  const [decreasing, setDecreasing] = useState(false)

  const c = parseFloat(cover.replace(/[£,\s]/g, '')) || 0
  const parsedAge = parseInt(age)
  const parsedTerm = parseInt(term)
  const a = Number.isNaN(parsedAge) ? 35 : Math.max(parsedAge, 0)
  const t = Number.isNaN(parsedTerm) ? 25 : Math.min(Math.max(parsedTerm, 1), 40)
  const result = useMemo(() => calculate(c, a, t, smoker, decreasing), [c, a, t, smoker, decreasing])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Cover Amount</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={cover} onChange={(e) => setCover(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Cover Amount" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Your Age</label><input type="number" min="18" max="55" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your Age" /></div>
        <div><label className="block text-sm font-medium mb-2">Term (years)</label><input type="number" min="5" max="40" value={term} onChange={(e) => setTerm(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Term (years)" /></div>
      </div>
      <div>
        <label htmlFor="ci-type" className="block text-sm font-medium mb-2">Type of Cover</label>
        <select id="ci-type" value={decreasing ? 'decreasing' : 'level'} onChange={(e) => setDecreasing(e.target.value === 'decreasing')} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="level">Level: the payout stays the same</option>
          <option value="decreasing">Decreasing: for a repayment mortgage</option>
        </select>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={smoker} onChange={(e) => setSmoker(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Smoker (uses the published smoker quotes, {decreasing ? '26-72' : '40-78'}% higher depending on age)</span></label>

      {c > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Estimated Monthly Premium</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.monthlyPremium)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.annualPremium)}/year for {formatCurrency(c)} cover</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Total Premiums ({t} years)</p><p className="text-lg font-bold">{formatCurrency(result.totalPremiums)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Cover Amount</p><p className="text-lg font-bold">{formatCurrency(c)}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>Critical illness cover pays a lump sum if diagnosed with a specified condition (cancer, heart attack, stroke etc.). Premiums increase significantly with age and for smokers. Compare quotes from multiple providers.</p>
            <p className="mt-1">Estimates are based on published broker quotes for 25-year {decreasing ? 'decreasing' : 'level'} cover (iam insured, December 2026). {a > 50 ? 'Rates above age 50 are extrapolated and ages over 55 use the age-55 rate, so treat this figure as rough.' : a < MIN_AGE ? 'The youngest published quote is for age 25, so younger ages use that rate. Treat this figure as rough.' : 'Your own quote depends on your health, occupation and the insurer.'} The adjustment for terms other than 20 to 25 years (0.85 times up to 15 years, rising to 1.2 times at 40 years) is our own assumption, not a quoted figure. Each insurer sets a maximum age at which cover must end, so check that your age plus the term fits within it.</p>
          </div>
        </div>
      )}
    </div>
  )
}
