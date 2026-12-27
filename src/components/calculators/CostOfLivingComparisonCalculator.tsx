import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { NMW_RATES } from '@/data/minimum-wage'
import { CITIES, compareCities, ENERGY_PERIOD, RENTS_MONTH, type CityCosts, type OwnCosts } from '@/data/ons-rents'

// A blank box keeps the average. A typed 0 counts as 0, for a home with no rent or a walk to work.
const typed = (v: string) => { const n = parseFloat(v.replace(/[£,\s]/g, '')); return Number.isFinite(n) ? Math.max(0, n) : undefined }
const FULL_TIME_NLW = Math.round(NMW_RATES['21plus'].rate * 37.5 * 52)
const BLANK = { rent: '', transport: '' }
const LINES: [string, keyof Omit<CityCosts, 'scotland'>][] = [['Rent', 'rent'], ['Food', 'food'], ['Transport', 'transport'], ['Energy and water', 'utilities'], ['Council Tax', 'council']]

export default function CostOfLivingComparisonCalculator() {
  const [city1, setCity1] = useState('London')
  const [city2, setCity2] = useState('Manchester')
  const [salary, setSalary] = useState('40000')

  const [own1, setOwn1] = useState(BLANK)
  const [own2, setOwn2] = useState(BLANK)

  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => {
    const own = (o: typeof BLANK): OwnCosts => ({ rent: typed(o.rent), transport: typed(o.transport) })
    return compareCities(city1, city2, s, own(own1), own(own2))
  }, [city1, city2, s, own1, own2])
  const cities = Object.keys(CITIES)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Current City</label><select value={city1} onChange={(e) => { setCity1(e.target.value); setOwn1(BLANK) }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Current City">{cities.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Compare With</label><select value={city2} onChange={(e) => { setCity2(e.target.value); setOwn2(BLANK) }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Compare With">{cities.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Current Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Salary" /></div></div>
      </div>

      <div>
        <p className="text-sm font-medium mb-2">Your own monthly costs (optional)</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {([[city1, own1, setOwn1], [city2, own2, setOwn2]] as const).map(([name, own, setOwn], i) => (
            <div key={i} className="grid grid-cols-2 items-end gap-3">
              {([['rent', 'Rent or mortgage'], ['transport', 'Travel']] as const).map(([key, label]) => (
                <div key={key}><label htmlFor={`colc-${key}-${i}`} className="block text-xs text-muted-foreground mb-1">{label}, {name}</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id={`colc-${key}-${i}`} type="text" inputMode="numeric" value={own[key]} onChange={(e) => setOwn({ ...own, [key]: e.target.value })} placeholder={String(CITIES[name][key])} className="w-full rounded-xl border border-input bg-background pl-7 pr-2 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div></div>
              ))}
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-1">Blank uses the averages below. Families and owners should type their own housing cost, because the average is for a one-bedroom rented home.</p>
      </div>

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-2xl p-6 text-center ${result.difference > 0 ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}>
            {city1 === city2 ? (
              <p className="text-sm text-muted-foreground">Pick two different cities to compare</p>
            ) : Math.abs(result.difference) < 0.5 ? (
              <p className="text-sm text-muted-foreground">These costs come to the same in {city1} and {city2}</p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">{city2} is {Math.abs(result.pctDiff).toFixed(0)}% {result.difference > 0 ? 'more expensive' : 'cheaper'} than {city1}</p>
                <p className={`text-2xl font-bold mt-1 ${result.difference > 0 ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{result.difference > 0 ? '+' : ''}{formatCurrency(result.difference)}/month</p>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            {([[city1, result.c1, result.monthly1], [city2, result.c2, result.monthly2]] as const).map(([name, c, total], i) => (
              <div key={i} className="min-w-0 rounded-xl border border-border p-4 break-words">
                <p className="font-semibold text-sm mb-2">{name}</p>
                {LINES.map(([label, key]) => <p key={key} className="text-xs text-muted-foreground">{label}: {formatCurrency(c[key])}</p>)}
                <p className="text-sm font-bold mt-2">{formatCurrency(total)}/mo</p>
              </div>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">Where the averages come from. Rent: average one-bedroom rent, ONS, {RENTS_MONTH}. Food: average household spending in the region or nation, ONS, 2022/23 to 2024/25. Transport: a Zones 1-2 monthly Travelcard in London, and 40 bus journeys at £2 elsewhere, the 2027 fare cap in England. The cap does not cover Edinburgh, Glasgow or Cardiff, so type your own travel cost there. Energy: the Ofgem cap for a typical home, {ENERGY_PERIOD}, the same in every city. Water: the local company&apos;s average bill (band B charge in Scotland). Council Tax: band B, 2026/27, before the 25% discount for one adult.</p>

          {s > 0 && city1 !== city2 && (
            <div className="rounded-xl bg-primary/10 p-4 text-center">
              <p className="text-sm text-muted-foreground">Salary in {city2} that leaves the same take-home pay after these costs (this page&apos;s estimate)</p>
              <p className="text-2xl font-bold text-primary">{formatCurrency(Math.round(result.equivalentSalary))}<wbr />/year</p>
              {result.targetNet > 0 && result.leftAfterCosts < 0 ? (
                <p className="text-xs text-muted-foreground mt-2">Take care with this figure. Take-home of {formatCurrency(result.netNow)} in {city1} is {formatCurrency(-result.leftAfterCosts)} a year short of {formatCurrency(result.annual1)} of these costs. This salary only keeps the same shortfall in {city2}, where the costs are {formatCurrency(result.annual2)}, so it would not pay for them. If you spend less than these averages, for example because you share a home, type your own rent and travel above.</p>
              ) : result.targetNet > 0 ? (
                <p className="text-xs text-muted-foreground mt-2">Take-home of {formatCurrency(result.netNow)} in {city1} less {formatCurrency(result.annual1)} of these costs leaves {formatCurrency(result.leftAfterCosts)} a year; {city2} needs take-home of {formatCurrency(result.targetNet)} to leave the same after {formatCurrency(result.annual2)}. 2026/27 income tax (Scottish rates in Edinburgh and Glasgow) and employee National Insurance.</p>
              ) : (
                <p className="text-xs text-muted-foreground mt-2">Take-home of {formatCurrency(result.netNow)} in {city1} falls {formatCurrency(-result.leftAfterCosts)} short of {formatCurrency(result.annual1)} of these costs, more than the {formatCurrency(result.annual2)} they come to in {city2}, so any salary there leaves you no worse off on this basket.</p>
              )}
              {result.targetNet > 0 && result.equivalentSalary < FULL_TIME_NLW && <p className="text-xs text-muted-foreground mt-2">That is below full-time pay on the National Living Wage ({formatCurrency(FULL_TIME_NLW)} a year for 37.5 hours a week), the legal minimum from age 21.</p>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
