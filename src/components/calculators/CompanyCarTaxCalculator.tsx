import { formatCurrency } from '@/utils'
import ShareRow, { useUrlParam } from '@/components/ShareRow'
import {
  companyCarTax,
  RANGE_BANDS,
  TAX_YEARS,
  CAPITAL_CONTRIBUTION_CAP,
  type FuelType,
  type RangeKey,
  type TaxYearId,
} from '@/data/company-car-tax'
import type { TaxRegion } from '@/data/uk-paye'

const inputClass =
  'w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const plainInputClass =
  'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const selectClass =
  'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

function MoneyInput({ id, label, value, onChange, placeholder, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-2">{label}</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
        <input id={id} type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputClass} />
      </div>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  )
}

const num = (v: string) => parseFloat(v.replace(/[,£\s]/g, '')) || 0
const pick = <T extends string>(v: string, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback)
const FUELS: FuelType[] = ['petrol', 'diesel', 'diesel-nonrde2', 'hybrid', 'electric']
const YEAR_IDS = TAX_YEARS.map((t) => t.id) as TaxYearId[]
const RANGE_KEYS = RANGE_BANDS.map((b) => b.key) as RangeKey[]

export default function CompanyCarTaxCalculator() {
  const [listPrice, setListPrice] = useUrlParam('price', '35000')
  const [co2, setCo2] = useUrlParam('co2', '120')
  const [fuelRaw, setFuel] = useUrlParam('fuel', 'petrol')
  const [rangeRaw, setRange] = useUrlParam('range', '40-69')
  const [salary, setSalary] = useUrlParam('salary', '45000')
  const [regionRaw, setRegion] = useUrlParam('region', 'ruk')
  const [yearRaw, setYear] = useUrlParam('year', '2026-27')
  const [accessories, setAccessories] = useUrlParam('extras', '')
  const [contribution, setContribution] = useUrlParam('contrib', '')
  const [unavailable, setUnavailable] = useUrlParam('days', '')
  const [privateUse, setPrivateUse] = useUrlParam('paid', '')
  const [fuelFlag, setFuelFlag] = useUrlParam('freefuel', '0')
  const [sacrifice, setSacrifice] = useUrlParam('sacrifice', '')

  const fuel = pick<FuelType>(fuelRaw, FUELS, 'petrol')
  const range = pick<RangeKey>(rangeRaw, RANGE_KEYS, '40-69')
  const region = pick<TaxRegion>(regionRaw, ['ruk', 'scotland'], 'ruk')
  const year = pick<TaxYearId>(yearRaw, YEAR_IDS, '2026-27')
  const freeFuel = fuelFlag === '1'

  const lp = num(listPrice)
  // The CO2 figure is rounded down to a whole gram; electric cars are 0 whatever is typed
  const c = fuel === 'electric' ? 0 : Math.max(0, Math.floor(num(co2)))
  const base = {
    listPrice: lp,
    accessories: num(accessories),
    capitalContribution: num(contribution),
    co2: c,
    fuel,
    range,
    unavailableDays: num(unavailable),
    privateUsePayment: num(privateUse),
    freeFuel,
    salary: num(salary),
    region,
    sacrifice: num(sacrifice),
  }
  // Cheap arithmetic: recomputed on every render
  const r = companyCarTax({ ...base, year })
  const later = YEAR_IDS.filter((y) => y > year).map((y) => ({ y, label: TAX_YEARS.find((t) => t.id === y)!.label, res: companyCarTax({ ...base, unavailableDays: 0, year: y }) }))

  const needsRange = fuel !== 'electric' && c > 0 && c <= 50
  // Only an electric car is 0 g/km: a blank or 0 here would otherwise be taxed at the electric rate
  const needsCo2 = fuel !== 'electric' && c === 0
  // A blank salary is not a 0: it would show the car as free of tax
  const needsSalary = salary.trim() === ''
  // With days taken off, the tax and the salary given up belong to part of the year: no "a year" or true monthly figure
  const partYear = num(unavailable) > 0
  const yearLabel = TAX_YEARS.find((t) => t.id === year)!.label.replace(' (current)', '')
  const fuelUnknown = freeFuel && fuel !== 'electric' && c > 0 && r.fuelMultiplier === undefined

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <MoneyInput id="car-price" label="List price (P11D value)" value={listPrice} onChange={setListPrice} placeholder="35,000" hint="Price new, including VAT, delivery and options fitted at the start" />
        <div>
          <label htmlFor="car-fuel" className="block text-sm font-medium mb-2">Fuel type</label>
          <select id="car-fuel" value={fuel} onChange={(e) => setFuel(e.target.value)} className={selectClass}>
            <option value="petrol">Petrol (or self-charging hybrid)</option>
            <option value="diesel">Diesel meeting RDE2</option>
            <option value="diesel-nonrde2">Diesel not meeting RDE2 (+4%)</option>
            <option value="hybrid">Plug-in hybrid</option>
            <option value="electric">Fully electric (0 g/km)</option>
          </select>
        </div>
        {fuel !== 'electric' && (
          <div>
            <label htmlFor="car-co2" className="block text-sm font-medium mb-2">CO2 emissions (g/km)</label>
            <input id="car-co2" type="text" inputMode="numeric" value={co2} onChange={(e) => setCo2(e.target.value)} placeholder="120" className={plainInputClass} />
            <p className="text-xs text-muted-foreground mt-1">
              {fuel === 'hybrid' && c > 50
                ? 'Registered from 1 Jan 2025 with a Euro status other than 6d-ISC-FCM or 6e? It is taxed as 1 g/km: enter 1.'
                : 'As shown on the registration certificate (V5C)'}
            </p>
          </div>
        )}
        {needsRange && (
          <div>
            <label htmlFor="car-range" className="block text-sm font-medium mb-2">Electric-only range</label>
            <select id="car-range" value={range} onChange={(e) => setRange(e.target.value)} className={selectClass}>
              {RANGE_BANDS.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
            </select>
          </div>
        )}
        <MoneyInput id="car-salary" label="Your salary and other taxable pay" value={salary} onChange={setSalary} placeholder="45,000" hint="Before the car; used to find your tax rate on the benefit" />
        <div>
          <label htmlFor="car-region" className="block text-sm font-medium mb-2">Income tax rates</label>
          <select id="car-region" value={region} onChange={(e) => setRegion(e.target.value)} className={selectClass}>
            <option value="ruk">England, Wales or Northern Ireland</option>
            <option value="scotland">Scotland</option>
          </select>
        </div>
        <div>
          <label htmlFor="car-year" className="block text-sm font-medium mb-2">Tax year</label>
          <select id="car-year" value={year} onChange={(e) => setYear(e.target.value)} className={selectClass}>
            {TAX_YEARS.map((t) => <option key={t.id} value={t.id}>{t.label}{t.status === 'announced' ? ' (announced)' : ''}</option>)}
          </select>
        </div>
        <label htmlFor="car-freefuel" className="flex items-center gap-3 cursor-pointer sm:mt-8">
          <input id="car-freefuel" type="checkbox" checked={freeFuel} onChange={(e) => setFuelFlag(e.target.checked ? '1' : '0')} className="h-5 w-5 rounded border-border" />
          <span className="text-sm">My employer pays for fuel I use privately</span>
        </label>
      </div>

      <details className="rounded-xl border border-border p-4">
        <summary className="cursor-pointer text-sm font-medium">More options: extras, contributions, days without the car, salary sacrifice</summary>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <MoneyInput id="car-extras" label="Accessories added later" value={accessories} onChange={setAccessories} placeholder="0" />
          <MoneyInput id="car-contrib" label="Your capital contribution" value={contribution} onChange={setContribution} placeholder="0" hint={`Paid towards the car or accessories; up to ${formatCurrency(CAPITAL_CONTRIBUTION_CAP)} comes off the price`} />
          <div>
            <label htmlFor="car-days" className="block text-sm font-medium mb-2">Days the car was not available</label>
            <input id="car-days" type="text" inputMode="numeric" value={unavailable} onChange={(e) => setUnavailable(e.target.value)} placeholder="0" className={plainInputClass} />
            <p className="text-xs text-muted-foreground mt-1">Before you got it, after it went, or spells of 30 days or more</p>
          </div>
          <MoneyInput id="car-paid" label="You pay for private use" value={privateUse} onChange={setPrivateUse} placeholder="0" hint="What you must pay for private use in this tax year, paid by 6 July after it" />
          <MoneyInput id="car-sacrifice" label="Salary given up for the car in this tax year" value={sacrifice} onChange={setSacrifice} placeholder="0" hint="Only if the car comes through salary sacrifice" />
        </div>
      </details>

      {lp > 0 && needsCo2 && (
        <p className="rounded-xl border border-orange-500/40 bg-orange-500/10 p-4 text-sm" role="status">Enter the CO2 figure from the V5C to see the tax. If the car is fully electric, choose that as the fuel type.</p>
      )}

      {lp > 0 && !needsCo2 && needsSalary && (
        <p className="rounded-xl border border-orange-500/40 bg-orange-500/10 p-4 text-sm" role="status">The BiK rate is {r.percent}% and the taxable value of the car is {formatCurrency(r.taxableCar)}. Enter your salary and other taxable pay to see the tax. Type 0 if you have none.</p>
      )}

      {lp > 0 && !needsCo2 && !needsSalary && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-destructive/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Company car tax {yearLabel}</p>
            <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(r.employeeTax)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(r.monthlyTax)} a month {partYear ? 'if spread over the whole tax year' : 'through your tax code or payroll'}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">BiK rate</p><p className="text-lg font-bold">{r.percent}%</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Taxable value of the car</p><p className="text-lg font-bold">{formatCurrency(r.taxableCar)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Average tax rate on the benefit</p><p className="text-lg font-bold">{(r.marginalOnCar * 100).toFixed(1).replace(/\.0$/, '')}%</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Employer Class 1A NI (15%)</p><p className="text-lg font-bold">{formatCurrency(r.employerNI)}</p></div>
          </div>
          {r.fuelBenefit > 0 && (
            <p className="rounded-xl border border-border p-4 text-sm">
              Free fuel adds a fuel benefit of {formatCurrency(r.fuelBenefit)} ({formatCurrency(r.fuelMultiplier ?? 0)} x {r.percent}%), which costs you {formatCurrency(r.taxOnFuel)} of the tax above. You only escape it by paying back all private fuel by 6 July after the tax year.
            </p>
          )}
          {fuelUnknown && <p className="text-xs text-orange-600">The fuel benefit charge for {yearLabel} has not been set yet, so free fuel is left out of this year.</p>}
          {r.opra && r.taxableCar > r.carBenefit && (
            <p className="rounded-xl border border-orange-500/40 bg-orange-500/10 p-4 text-sm">
              Under salary sacrifice you are taxed on the higher of the normal benefit ({formatCurrency(r.carBenefit)}) and the salary given up ({formatCurrency(num(sacrifice))}){r.relevantAmount < num(sacrifice) ? <> less your capital contribution share and private-use payments ({formatCurrency(r.relevantAmount)})</> : null}, because the car emits more than 75 g/km.
            </p>
          )}
          {num(sacrifice) > 0 && (
            <p className="rounded-xl border border-border p-4 text-sm">
              Through salary sacrifice the car costs you about {formatCurrency(r.sacrificeNet)} {partYear ? 'of take-home pay in this tax year' : `a year (${formatCurrency(r.sacrificeNet / 12)} a month) of take-home pay`}: {formatCurrency(num(sacrifice))} of salary given up, less {formatCurrency(r.taxSaved)} income tax and {formatCurrency(r.niSaved)} NI saved, plus {formatCurrency(r.employeeTax)} tax on the benefit.
            </p>
          )}
          {later.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="text-left text-xs text-muted-foreground mb-2">The same car in later years, available all year, at today's salary and tax bands{partYear && (num(privateUse) > 0 || num(sacrifice) > 0) ? '. Private-use payments and salary given up are kept as you typed them, so for a full year clear the days above and enter a year\'s amounts' : ''}{freeFuel ? '; free fuel is left out once its charge is not yet set' : ''}</caption>
                <thead>
                  <tr className="border-b border-border text-left"><th className="py-2 font-medium">Tax year</th><th className="py-2 font-medium text-right">BiK rate</th><th className="py-2 font-medium text-right">Your tax</th></tr>
                </thead>
                <tbody>
                  {later.map(({ y, label, res }) => (
                    <tr key={y} className="border-b border-border/50"><td className="py-2">{label}{y === '2030-31' ? ' (announced)' : ''}</td><td className="py-2 text-right tabular-nums">{res.percent}%</td><td className="py-2 text-right tabular-nums">{formatCurrency(res.employeeTax)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            The benefit is the list price less up to £5,000 of your capital contributions, times the BiK rate, reduced for days without the car and for anything you pay for private use. Tax is worked out on your salary plus the benefit, so it can straddle two bands or the £100,000 allowance taper. Employers report the benefit on a P11D or through payroll; payrolling cars and fuel is due to become compulsory from 6 April 2027.
          </p>
          <ShareRow params={{ price: listPrice, co2, fuel, range, salary, region, year, extras: accessories, contrib: contribution, days: unavailable, paid: privateUse, freefuel: fuelFlag, sacrifice }} />
        </div>
      )}
    </div>
  )
}
