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
// Life insurance with critical illness cover, level: the £100,000, 25-year quotes on the same page.
// Age 55 is extrapolated at the 45 to 50 rate of increase (x1.69 non-smoker, x1.61 smoker), as above.
const COMBINED_PER_100K: [number, number][] = [
  [20, 13.31], [25, 16.63], [30, 22.96], [35, 31.96], [40, 49.89], [45, 73.71], [50, 124.52], [55, 210.35],
]
const COMBINED_SMOKER_PER_100K: [number, number][] = [
  [20, 17.82], [25, 23.24], [30, 34.26], [35, 52.17], [40, 85.58], [45, 128.54], [50, 207.55], [55, 335.13],
]
type CoverType = 'level' | 'decreasing' | 'combined'
const TABLES: Record<CoverType, { nonSmoker: [number, number][]; smoker: [number, number][]; loading: string; name: string }> = {
  level: { nonSmoker: BASE_PER_100K, smoker: SMOKER_PER_100K, loading: '40-78', name: 'level critical illness' },
  decreasing: { nonSmoker: DECREASING_PER_100K, smoker: DECREASING_SMOKER_PER_100K, loading: '26-72', name: 'decreasing critical illness' },
  combined: { nonSmoker: COMBINED_PER_100K, smoker: COMBINED_SMOKER_PER_100K, loading: '34-74', name: 'level life and critical illness' },
}
const MAX_AGE = 55

function basePremium(age: number, isSmoker: boolean, type: CoverType = 'level') {
  const table = isSmoker ? TABLES[type].smoker : TABLES[type].nonSmoker
  const a = Math.min(Math.max(age, table[0][0]), MAX_AGE)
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

// Every published quote is for a 25-year term and no source gives prices by term, so the tool
// prices that term only. Do not scale it by an assumed factor.
const TERM = 25

function calculate(coverAmount: number, age: number, isSmoker: boolean, type: CoverType = 'level') {
  const monthlyPremium = (coverAmount / 100_000) * basePremium(age, isSmoker, type)
  const annualPremium = monthlyPremium * 12
  const totalPremiums = annualPremium * TERM

  return { monthlyPremium, annualPremium, totalPremiums, coverAmount }
}

export default function CriticalIllnessCalculator() {
  const [cover, setCover] = useState('200000')
  // How much cover: the reader's own debts and spending, less what they already have. No assumed amounts.
  const [debts, setDebts] = useState('')
  const [spend, setSpend] = useState('')
  const [months, setMonths] = useState('')
  const [have, setHave] = useState('')
  const money = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)
  const needStarted = money(debts) > 0 || money(spend) > 0
  const monthsMissing = money(spend) > 0 && money(months) === 0
  const need = Math.round(Math.max(0, money(debts) + money(spend) * money(months) - money(have)))
  const [age, setAge] = useState('35')
  // Published quotes cover ages 25 to 50, and the table is extended to 55
  const [smoker, setSmoker] = useState(false)
  const [type, setType] = useState<CoverType>('level')

  const c = parseFloat(cover.replace(/[£,\s]/g, '')) || 0
  const a = parseInt(age) || 0
  const ageOk = a >= 18 && a <= MAX_AGE
  const result = useMemo(() => calculate(c, a, smoker, type), [c, a, smoker, type])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Cover Amount</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={cover} onChange={(e) => setCover(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Cover Amount" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Your Age</label><input type="number" min="18" max="55" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your Age" /></div>
      </div>
      <details className="rounded-xl border border-border p-4">
        <summary className="cursor-pointer text-sm font-medium">Work out how much cover you need</summary>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label htmlFor="ci-debts" className="block text-sm font-medium mb-2">Mortgage and other debts to clear (£)</label><input id="ci-debts" type="text" inputMode="numeric" value={debts} onChange={(e) => setDebts(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          <div><label htmlFor="ci-spend" className="block text-sm font-medium mb-2">Monthly spending to cover (£)</label><input id="ci-spend" type="text" inputMode="numeric" value={spend} onChange={(e) => setSpend(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          <div><label htmlFor="ci-months" className="block text-sm font-medium mb-2">For how many months</label><input id="ci-months" type="text" inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          <div><label htmlFor="ci-have" className="block text-sm font-medium mb-2">Savings, sick pay and cover you already have (£)</label><input id="ci-have" type="text" inputMode="numeric" value={have} onChange={(e) => setHave(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">If the payout would clear your mortgage, leave the mortgage payment out of the monthly spending. For sick pay, count all you would get over those months, not one month of it.</p>
        {needStarted && monthsMissing && <p className="mt-3 text-sm text-muted-foreground" role="status">Enter how many months of spending you want covered.</p>}
        {needStarted && !monthsMissing && (need > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-3" role="status">
            <p className="text-sm">Cover to look for: <strong>{formatCurrency(need)}</strong></p>
            <button type="button" onClick={() => setCover(need.toLocaleString('en-GB'))} className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium">Price this amount</button>
          </div>
        ) : <p className="mt-3 text-sm text-muted-foreground" role="status">What you already have covers these amounts.</p>)}
      </details>
      <div>
        <label htmlFor="ci-type" className="block text-sm font-medium mb-2">Type of Cover</label>
        <select id="ci-type" value={type} onChange={(e) => setType(e.target.value as CoverType)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="level">Critical illness only, level: the payout stays the same</option>
          <option value="decreasing">Critical illness only, decreasing: for a repayment mortgage</option>
          <option value="combined">Life and critical illness together, level: pays once</option>
        </select>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={smoker} onChange={(e) => setSmoker(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I smoke or vape, or have in the last 12 months (uses the published smoker quotes, {TABLES[type].loading}% higher depending on age)</span></label>

      {!ageOk && <p className="text-sm text-destructive" role="alert">Enter an age from 18 to {MAX_AGE}. The published quotes stop at age 50, and we do not estimate past {MAX_AGE}: ask a broker for a quote.</p>}
      {ageOk && c <= 0 && <p className="text-sm text-destructive" role="alert">Enter the cover amount in pounds.</p>}

      {ageOk && c > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Estimated Monthly Premium, {TERM}-year term</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.monthlyPremium)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.annualPremium)}/year for {formatCurrency(c)} cover</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Total Premiums ({TERM} years)</p><p className="text-lg font-bold">{formatCurrency(result.totalPremiums)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Cover Amount</p><p className="text-lg font-bold">{formatCurrency(c)}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>{type === 'combined' ? 'This policy pays one lump sum, on death or on diagnosis of a specified condition, whichever comes first.' : 'Critical illness cover pays a lump sum if diagnosed with a specified condition (cancer, heart attack, stroke etc.).'} Premiums increase significantly with age and for smokers. Compare quotes from multiple providers.</p>
            <p className="mt-1">Estimates are based on published broker quotes for 25-year {TABLES[type].name} cover (iam insured, December 2026). {a > 50 ? 'Rates above age 50 are extrapolated, so treat this figure as rough.' : a < TABLES[type].nonSmoker[0][0] ? `The youngest published quote is for age ${TABLES[type].nonSmoker[0][0]}, so younger ages use that rate. Treat this figure as rough.` : 'Your own quote depends on your health, occupation and the insurer.'} Every published quote is for {TERM} years, so we do not price other terms: a shorter one usually costs less a month and a longer one more. This cover would end at age {a + TERM}, and each insurer sets a maximum age, so check yours allows it.</p>
          </div>
        </div>
      )}
    </div>
  )
}
