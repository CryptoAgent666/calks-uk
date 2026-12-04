import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Monthly costs. Rent is the average rent for a one-bedroom home in the ONS Price Index of Private Rents,
// October 2026 (published 18 November 2026): London region, the local authority for the English and Welsh
// cities, and the Lothian and Greater Glasgow rental areas for Edinburgh and Glasgow. Food, transport and
// utilities are this site's own estimates. `scotland` switches the take-home sums to Scottish income tax.
const CITIES: Record<string, { rent: number; food: number; transport: number; utilities: number; scotland?: boolean }> = {
  'London': { rent: 1774, food: 400, transport: 170, utilities: 200 },
  'Manchester': { rent: 1010, food: 320, transport: 80, utilities: 160 },
  'Birmingham': { rent: 838, food: 310, transport: 75, utilities: 155 },
  'Edinburgh': { rent: 1038, food: 330, transport: 70, utilities: 170, scotland: true },
  'Bristol': { rent: 1239, food: 340, transport: 80, utilities: 165 },
  'Leeds': { rent: 784, food: 300, transport: 75, utilities: 150 },
  'Glasgow': { rent: 846, food: 310, transport: 70, utilities: 155, scotland: true },
  'Cardiff': { rent: 909, food: 300, transport: 65, utilities: 150 },
  'Newcastle': { rent: 819, food: 290, transport: 70, utilities: 145 },
  'Liverpool': { rent: 689, food: 290, transport: 65, utilities: 145 },
  'Sheffield': { rent: 694, food: 290, transport: 65, utilities: 145 },
  'Nottingham': { rent: 736, food: 300, transport: 70, utilities: 150 },
}

// 2026/27 income tax on taxable income (after the Personal Allowance, so the bands move down when the
// allowance tapers above £100,000). Each entry is [top of band in taxable income, rate].
// England, Wales and NI: basic £37,700, higher to £125,140, then additional.
// Scotland: starter to £3,967, basic to £16,956, intermediate to £31,092, higher to £62,430, advanced to
// £125,140, then top (gross limits £16,537, £29,526, £43,662, £75,000 and £125,140 with the full allowance).
const RUK_BANDS: [number, number][] = [[37_700, 0.20], [125_140, 0.40], [Infinity, 0.45]]
const SCOTTISH_BANDS: [number, number][] = [[3_967, 0.19], [16_956, 0.20], [31_092, 0.21], [62_430, 0.42], [125_140, 0.45], [Infinity, 0.48]]

function personalAllowance(gross: number): number {
  return gross <= 100_000 ? 12_570 : Math.max(0, 12_570 - Math.floor((gross - 100_000) / 2))
}

function incomeTax(gross: number, scotland: boolean): number {
  const taxable = Math.max(0, gross - personalAllowance(gross))
  let tax = 0
  let from = 0
  for (const [to, rate] of scotland ? SCOTTISH_BANDS : RUK_BANDS) {
    if (taxable > from) tax += (Math.min(taxable, to) - from) * rate
    from = to
  }
  return tax
}

// Employee Class 1 NI is UK-wide: 8% from £12,570 to £50,270, 2% above.
function employeeNI(gross: number): number {
  if (gross <= 12_570) return 0
  return (Math.min(gross, 50_270) - 12_570) * 0.08 + Math.max(0, gross - 50_270) * 0.02
}

function takeHome(gross: number, scotland: boolean): number {
  return gross - incomeTax(gross, scotland) - employeeNI(gross)
}

// Gross salary whose take-home equals the target. Take-home rises with gross and income tax plus NI never
// takes 50% or more of the whole salary, so twice the target plus £200,000 is always enough to bracket it.
function grossForTakeHome(target: number, scotland: boolean): number {
  if (target <= 0) return 0
  let lo = 0
  let hi = target * 2 + 200_000
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2
    if (takeHome(mid, scotland) < target) lo = mid
    else hi = mid
  }
  return Math.round(hi * 100) / 100
}

function calculate(city1: string, city2: string, salary: number) {
  const c1 = CITIES[city1]
  const c2 = CITIES[city2]
  if (!c1 || !c2) return null

  const monthly1 = c1.rent + c1.food + c1.transport + c1.utilities
  const monthly2 = c2.rent + c2.food + c2.transport + c2.utilities
  const difference = monthly2 - monthly1
  const pctDiff = monthly1 > 0 ? ((monthly2 - monthly1) / monthly1) * 100 : 0
  const annual1 = monthly1 * 12
  const annual2 = monthly2 * 12

  // Equivalent salary: the gross pay in the second city that leaves the same take-home pay after this
  // basket as the current salary does in the first city, with each city's income tax.
  const netNow = takeHome(salary, !!c1.scotland)
  const leftAfterCosts = netNow - annual1
  const targetNet = leftAfterCosts + annual2
  const equivalentSalary = city1 === city2 ? salary : grossForTakeHome(targetNet, !!c2.scotland)

  return { c1, c2, monthly1, monthly2, difference, pctDiff, equivalentSalary, annual1, annual2, netNow, leftAfterCosts, targetNet }
}

export default function CostOfLivingComparisonCalculator() {
  const [city1, setCity1] = useState('London')
  const [city2, setCity2] = useState('Manchester')
  const [salary, setSalary] = useState('40000')

  const s = parseFloat(salary.replace(/,/g,'')) || 0
  const result = useMemo(() => calculate(city1, city2, s), [city1, city2, s])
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
              <p className="text-sm font-bold mt-2">{formatCurrency(result.monthly1)}/month</p>
            </div>
            <div className="rounded-xl border border-border p-4">
              <p className="font-semibold text-sm mb-2">{city2}</p>
              <p className="text-xs text-muted-foreground">Rent: {formatCurrency(result.c2.rent)}</p>
              <p className="text-xs text-muted-foreground">Food: {formatCurrency(result.c2.food)}</p>
              <p className="text-xs text-muted-foreground">Transport: {formatCurrency(result.c2.transport)}</p>
              <p className="text-xs text-muted-foreground">Utilities: {formatCurrency(result.c2.utilities)}</p>
              <p className="text-sm font-bold mt-2">{formatCurrency(result.monthly2)}/month</p>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">Rent: average one-bedroom rent, ONS Price Index of Private Rents, October 2026. Food, transport and utilities are this site&apos;s estimates.</p>

          {s > 0 && city1 !== city2 && (
            <div className="rounded-xl bg-primary/10 p-4 text-center">
              <p className="text-sm text-muted-foreground">Salary in {city2} that leaves the same take-home pay after these costs (this page&apos;s estimate)</p>
              <p className="text-2xl font-bold text-primary">{formatCurrency(result.equivalentSalary)}/year</p>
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
