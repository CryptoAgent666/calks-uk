import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { CITIES, compareCities, RENTS_MONTH } from '@/data/ons-rents'

export default function CostOfLivingComparisonCalculator() {
  const [city1, setCity1] = useState('London')
  const [city2, setCity2] = useState('Manchester')
  const [salary, setSalary] = useState('40000')

  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => compareCities(city1, city2, s), [city1, city2, s])
  const cities = Object.keys(CITIES)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Current City</label><select value={city1} onChange={(e) => setCity1(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Current City">{cities.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Compare With</label><select value={city2} onChange={(e) => setCity2(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Compare With">{cities.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Current Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current Salary" /></div></div>
      </div>

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-2xl p-6 text-center ${result.difference > 0 ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}>
            {city1 === city2 ? (
              <p className="text-sm text-muted-foreground">Pick two different cities to compare</p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">{city2} is {Math.abs(result.pctDiff).toFixed(0)}% {result.difference > 0 ? 'more expensive' : 'cheaper'} than {city1}</p>
                <p className={`text-2xl font-bold mt-1 ${result.difference > 0 ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{result.difference > 0 ? '+' : ''}{formatCurrency(result.difference)}/month</p>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-border p-4">
              <p className="font-semibold text-sm mb-2">{city1}</p>
              <p className="text-xs text-muted-foreground">Rent: {formatCurrency(result.c1.rent)}</p>
              <p className="text-xs text-muted-foreground">Food: {formatCurrency(result.c1.food)}</p>
              <p className="text-xs text-muted-foreground">Transport: {formatCurrency(result.c1.transport)}</p>
              <p className="text-xs text-muted-foreground">Utilities: {formatCurrency(result.c1.utilities)}</p>
              <p className="text-sm font-bold mt-2">{formatCurrency(result.monthly1)}/mo</p>
            </div>
            <div className="rounded-xl border border-border p-4">
              <p className="font-semibold text-sm mb-2">{city2}</p>
              <p className="text-xs text-muted-foreground">Rent: {formatCurrency(result.c2.rent)}</p>
              <p className="text-xs text-muted-foreground">Food: {formatCurrency(result.c2.food)}</p>
              <p className="text-xs text-muted-foreground">Transport: {formatCurrency(result.c2.transport)}</p>
              <p className="text-xs text-muted-foreground">Utilities: {formatCurrency(result.c2.utilities)}</p>
              <p className="text-sm font-bold mt-2">{formatCurrency(result.monthly2)}/mo</p>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">Rent: average one-bedroom rent, ONS Price Index of Private Rents, {RENTS_MONTH}. Food, transport and utilities are this site&apos;s estimates.</p>

          {s > 0 && city1 !== city2 && (
            <div className="rounded-xl bg-primary/10 p-4 text-center">
              <p className="text-sm text-muted-foreground">Salary in {city2} that leaves the same take-home pay after these costs (this page&apos;s estimate)</p>
              <p className="text-2xl font-bold text-primary">{formatCurrency(result.equivalentSalary)}<wbr />/year</p>
              {result.targetNet > 0 ? (
                <p className="text-xs text-muted-foreground mt-2">Take-home of {formatCurrency(result.netNow)} in {city1} less {formatCurrency(result.annual1)} of these costs leaves {formatCurrency(result.leftAfterCosts)} a year; {city2} needs take-home of {formatCurrency(result.targetNet)} to leave the same after {formatCurrency(result.annual2)}. 2026/27 income tax (Scottish rates in Edinburgh and Glasgow) and employee National Insurance.</p>
              ) : (
                <p className="text-xs text-muted-foreground mt-2">Take-home of {formatCurrency(result.netNow)} in {city1} falls {formatCurrency(-result.leftAfterCosts)} short of {formatCurrency(result.annual1)} of these costs, more than the {formatCurrency(result.annual2)} they come to in {city2}, so any salary there leaves you no worse off on this basket.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
