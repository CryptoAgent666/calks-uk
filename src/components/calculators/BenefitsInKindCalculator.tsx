import { useEffect, useRef } from 'react'
import { formatCurrency } from '@/utils'
import ShareRow, { useUrlParam } from '@/components/ShareRow'
import { RANGE_BANDS, type FuelType, type RangeKey } from '@/data/company-car-tax'
import type { TaxRegion } from '@/data/uk-paye'
import {
  benefitsInKind,
  ratePct,
  LOAN_THRESHOLD,
  OFFICIAL_RATE_PCT,
  ACCOMMODATION_COST_THRESHOLD,
  VAN_BENEFIT,
  VAN_FUEL_BENEFIT,
  TRIVIAL_BENEFIT_LIMIT,
  STAFF_EVENT_LIMIT,
  type VanType,
} from '@/data/benefits-in-kind'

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

const gbp0 = (n: number) => '£' + Math.round(n).toLocaleString('en-GB')
const num = (v: string) => parseFloat(v.replace(/[,£%\s]/g, '')) || 0
const pick = <T extends string>(v: string, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback)
const FUELS: FuelType[] = ['petrol', 'diesel', 'diesel-nonrde2', 'hybrid', 'electric']
const RANGE_KEYS = RANGE_BANDS.map((b) => b.key) as RangeKey[]
type CarMode = 'none' | 'details' | 'value'

export default function BenefitsInKindCalculator() {
  const [salary, setSalary] = useUrlParam('salary', '45000')
  const [regionRaw, setRegion] = useUrlParam('region', 'ruk')
  const [carModeRaw, setCarMode] = useUrlParam('car', 'none')
  const [listPrice, setListPrice] = useUrlParam('price', '35000')
  const [co2, setCo2] = useUrlParam('co2', '120')
  const [fuelRaw, setFuel] = useUrlParam('fuel', 'petrol')
  const [rangeRaw, setRange] = useUrlParam('range', '40-69')
  const [fuelFlag, setFuelFlag] = useUrlParam('freefuel', '0')
  const [carValue, setCarValue] = useUrlParam('carval', '')
  const [carFuelValue, setCarFuelValue] = useUrlParam('fuelval', '')
  const [vanRaw, setVan] = useUrlParam('van', 'none')
  const [vanFuelFlag, setVanFuelFlag] = useUrlParam('vanfuel', '0')
  const [medical, setMedical] = useUrlParam('medical', '1200')
  const [gym, setGym] = useUrlParam('gym', '')
  const [phone, setPhone] = useUrlParam('phone', '')
  const [other, setOther] = useUrlParam('other', '')
  const [loan, setLoan] = useUrlParam('loan', '')
  const [loanRate, setLoanRate] = useUrlParam('loanrate', '')
  const [accValue, setAccValue] = useUrlParam('accval', '')
  const [accCost, setAccCost] = useUrlParam('acccost', '')
  const [accRent, setAccRent] = useUrlParam('accrent', '')

  const region = pick<TaxRegion>(regionRaw, ['ruk', 'scotland'], 'ruk')
  const carMode = pick<CarMode>(carModeRaw, ['none', 'details', 'value'], 'none')
  const fuel = pick<FuelType>(fuelRaw, FUELS, 'petrol')
  const range = pick<RangeKey>(rangeRaw, RANGE_KEYS, '40-69')
  const van = pick<VanType>(vanRaw, ['none', 'van', 'zero'], 'none')
  const freeFuel = fuelFlag === '1'
  const vanFuel = vanFuelFlag === '1'
  // The CO2 figure is rounded down to a whole gram; electric cars are 0 whatever is typed
  const c = fuel === 'electric' ? 0 : Math.max(0, Math.floor(num(co2)))
  const needsRange = fuel !== 'electric' && c > 0 && c <= 50

  // Cheap arithmetic: recomputed on every render
  const r = benefitsInKind({
    salary: num(salary),
    region,
    car: carMode === 'details' ? { listPrice: num(listPrice), co2: c, fuel, range, freeFuel } : null,
    carValue: carMode === 'value' ? num(carValue) : 0,
    carFuelValue: carMode === 'value' ? num(carFuelValue) : 0,
    van,
    vanFuel,
    medical: num(medical),
    gym: num(gym),
    phone: num(phone),
    other: num(other),
    loanBalance: num(loan),
    loanRatePaid: num(loanRate),
    accommodationValue: num(accValue),
    accommodationCost: num(accCost),
    accommodationRent: num(accRent),
  })
  const noSalary = salary.trim() === '' && r.total > 0 // the salary sets the tax rate, so blank cannot stand for £0
  const accEntered = num(accValue) > 0 || num(accCost) > 0
  // As in the company car calculator: a blank CO2 box must not give a petrol car the electric rate
  const carAsk = carMode === 'none' ? '' : carMode === 'value' ? (carValue.trim() === '' ? 'Enter the car benefit from your P11D or payslip to see the tax.' : '') : num(listPrice) <= 0 ? 'Enter the list price of the car to see the tax.'
    : fuel !== 'electric' && c === 0 ? 'Enter the CO2 figure from the V5C to see the tax. If the car is fully electric, choose that as the fuel type.' : ''
  const anyEntered = r.total > 0 || r.loanBalance > 0 || van === 'zero' || accEntered
  // Open the loans panel when a shared link fills it; never close it while someone is typing
  const moreRef = useRef<HTMLDetailsElement>(null)
  const moreFilled = num(loan) > 0
  useEffect(() => {
    if (moreFilled && moreRef.current) moreRef.current.open = true
  }, [moreFilled])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <MoneyInput id="bik-salary" label="Your salary and other taxable pay" value={salary} onChange={setSalary} placeholder="45,000" hint="Before benefits, after any pension or other salary sacrifice" />
        <div>
          <label htmlFor="bik-region" className="block text-sm font-medium mb-2">Income tax rates</label>
          <select id="bik-region" value={region} onChange={(e) => setRegion(e.target.value)} className={selectClass}>
            <option value="ruk">England, Wales or Northern Ireland</option>
            <option value="scotland">Scotland</option>
          </select>
        </div>
      </div>

      <fieldset className="rounded-xl border border-border p-4 space-y-4">
        <legend className="px-1 text-sm font-semibold">Company car</legend>
        <select id="bik-car-mode" aria-label="Company car" value={carMode} onChange={(e) => setCarMode(e.target.value)} className={selectClass}>
          <option value="none">No company car</option>
          <option value="details">Work it out from the car</option>
          <option value="value">I know the taxable value (P11D or payslip)</option>
        </select>
        {carMode === 'details' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <MoneyInput id="bik-car-price" label="List price (P11D value)" value={listPrice} onChange={setListPrice} placeholder="35,000" hint="Price new, including VAT, delivery and options" />
            <div>
              <label htmlFor="bik-car-fuel" className="block text-sm font-medium mb-2">Fuel type</label>
              <select id="bik-car-fuel" value={fuel} onChange={(e) => setFuel(e.target.value)} className={selectClass}>
                <option value="petrol">Petrol (or self-charging hybrid)</option>
                <option value="diesel">Diesel meeting RDE2</option>
                <option value="diesel-nonrde2">Diesel not meeting RDE2 (+4%)</option>
                <option value="hybrid">Plug-in hybrid</option>
                <option value="electric">Fully electric (0 g/km)</option>
              </select>
            </div>
            {fuel !== 'electric' && (
              <div>
                <label htmlFor="bik-car-co2" className="block text-sm font-medium mb-2">CO2 emissions (g/km)</label>
                <input id="bik-car-co2" type="text" inputMode="numeric" value={co2} onChange={(e) => setCo2(e.target.value)} placeholder="120" className={plainInputClass} />
                {fuel === 'hybrid' && c > 50 && <p className="text-xs text-muted-foreground mt-1">Registered from 1 Jan 2025 with a Euro status other than 6d-ISC-FCM or 6e? It is taxed as 1 g/km: enter 1, then choose its electric range.</p>}
              </div>
            )}
            {needsRange && (
              <div>
                <label htmlFor="bik-car-range" className="block text-sm font-medium mb-2">Electric-only range</label>
                <select id="bik-car-range" value={range} onChange={(e) => setRange(e.target.value)} className={selectClass}>
                  {RANGE_BANDS.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
                </select>
              </div>
            )}
            {fuel !== 'electric' && (
              <label htmlFor="bik-car-freefuel" className="flex items-center gap-3 cursor-pointer sm:col-span-2">
                <input id="bik-car-freefuel" type="checkbox" checked={freeFuel} onChange={(e) => setFuelFlag(e.target.checked ? '1' : '0')} className="h-5 w-5 rounded border-border" />
                <span className="text-sm">My employer pays for fuel I use privately</span>
              </label>
            )}
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Capital contributions, days without the car, private-use payments and salary sacrifice are in the <a href="/calculator/company-car-tax-calculator/" className="text-primary underline">company car tax calculator</a>.
            </p>
          </div>
        )}
        {carMode === 'value' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <MoneyInput id="bik-car-value" label="Car benefit (cash equivalent)" value={carValue} onChange={setCarValue} placeholder="10,500" />
            <MoneyInput id="bik-car-fuel-value" label="Car fuel benefit" value={carFuelValue} onChange={setCarFuelValue} placeholder="0" />
          </div>
        )}
      </fieldset>

      <fieldset className="rounded-xl border border-border p-4 space-y-3">
        <legend className="px-1 text-sm font-semibold">Company van</legend>
        <select id="bik-van" aria-label="Company van" value={van} onChange={(e) => setVan(e.target.value)} className={selectClass}>
          <option value="none">No van</option>
          <option value="van">Van with private use ({gbp0(VAN_BENEFIT)})</option>
          <option value="zero">Zero-emission van (no charge)</option>
        </select>
        {van === 'van' && (
          <label htmlFor="bik-van-fuel" className="flex items-center gap-3 cursor-pointer">
            <input id="bik-van-fuel" type="checkbox" checked={vanFuel} onChange={(e) => setVanFuelFlag(e.target.checked ? '1' : '0')} className="h-5 w-5 rounded border-border" />
            <span className="text-sm">My employer pays for fuel I use privately ({gbp0(VAN_FUEL_BENEFIT)})</span>
          </label>
        )}
        <p className="text-xs text-muted-foreground">A double cab pick-up is usually taxed as a car: enter it under Company car. It is a van only if your employer bought, leased or ordered it before 6 April 2025 and it can carry 1 tonne or more.</p>
        <p className="text-xs text-muted-foreground">Used only for work and commuting, with no more than insignificant private use? There is no charge: choose No van. If several employees share a van, the charge is split between them; enter your share under other benefits instead.</p>
      </fieldset>

      <fieldset className="rounded-xl border border-border p-4">
        <legend className="px-1 text-sm font-semibold">Benefits taxed at what they cost your employer (a year)</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <MoneyInput id="bik-medical" label="Private medical (health) insurance" value={medical} onChange={setMedical} placeholder="0" hint="The yearly premium your employer pays, less anything you pay towards it" />
          <MoneyInput id="bik-gym" label="Gym membership" value={gym} onChange={setGym} placeholder="0" hint="A public gym; an on-site gym for all staff is tax free" />
          <MoneyInput id="bik-phone" label="Second mobile phone" value={phone} onChange={setPhone} placeholder="0" hint="One phone on your employer's contract is tax free" />
          <MoneyInput id="bik-other" label="Other benefits" value={other} onChange={setOther} placeholder="0" hint="Anything else your employer provides, at its cost" />
        </div>
      </fieldset>

      <details ref={moreRef} className="rounded-xl border border-border p-4">
        <summary className="cursor-pointer text-sm font-medium">Cheap or interest-free loan</summary>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <MoneyInput id="bik-loan" label="Loan from your employer" value={loan} onChange={setLoan} placeholder="0" hint="Average balance over the tax year" />
          <div>
            <label htmlFor="bik-loan-rate" className="block text-sm font-medium mb-2">Interest you pay on it (% a year)</label>
            <input id="bik-loan-rate" type="text" inputMode="decimal" value={loanRate} onChange={(e) => setLoanRate(e.target.value)} placeholder="0" className={plainInputClass} />
            <p className="text-xs text-muted-foreground mt-1">The official rate for 2026/27 is {OFFICIAL_RATE_PCT}%</p>
          </div>
        </div>
      </details>

      <fieldset className="rounded-xl border border-border p-4">
        <legend className="px-1 text-sm font-semibold">Living accommodation</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <MoneyInput id="bik-acc-value" label="Accommodation: annual value" value={accValue} onChange={setAccValue} placeholder="0" hint="Its old gross rateable value (ask payroll), or the rent your employer pays if higher. In Scotland, the 1985 value x 100/270" />
          <MoneyInput id="bik-acc-cost" label="What the property cost your employer" value={accCost} onChange={setAccCost} placeholder="0" hint={`Purchase price plus improvements. At ${gbp0(ACCOMMODATION_COST_THRESHOLD)} or less there is no extra charge, whatever it is worth now. If it cost more than that and your employer had owned it for 6 years or more when you moved in, enter its market value on that date instead`} />
          <MoneyInput id="bik-acc-rent" label="Rent you pay for it (a year)" value={accRent} onChange={setAccRent} placeholder="0" />
        </div>
        <p className="text-xs text-muted-foreground mt-3">Leave blank if you need the home to do your job, or it is customary in it, as for a pub manager. Put heating, repairs, furniture and other bills your employer pays under Other benefits.</p>
      </fieldset>

      {carAsk && <p className="text-sm text-muted-foreground" role="status">{carAsk}</p>}
      {anyEntered && !carAsk && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-destructive/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Tax on your benefits, 2026/27</p>
            {noSalary ? <p className="text-sm text-muted-foreground mt-1" role="status">Enter your salary to see the tax. It decides the rate your benefits are taxed at.</p> : <>
            <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(r.tax)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(r.monthlyTax)} a month through your tax code or payroll</p>
            </>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Taxable value of benefits</p><p className="text-lg font-bold">{formatCurrency(r.total)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Your average tax rate on them</p><p className="text-lg font-bold">{noSalary ? 'n/a' : r.total > 0 ? ratePct(r.averageRate) : '0%'}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Employer Class 1A NI (15%)</p><p className="text-lg font-bold">{formatCurrency(r.employerNI)}</p></div>
          </div>

          {r.items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="text-left text-xs text-muted-foreground mb-2">Taxable value of each benefit for the year</caption>
                <tbody>
                  {r.items.map((it) => (
                    <tr key={it.id} className="border-b border-border/50"><td className="py-2">{it.label}</td><td className="py-2 text-right tabular-nums">{formatCurrency(it.value)}</td></tr>
                  ))}
                  <tr className="font-semibold"><td className="py-2">Total</td><td className="py-2 text-right tabular-nums">{formatCurrency(r.total)}</td></tr>
                </tbody>
              </table>
            </div>
          )}

          {!noSalary && r.slices.length > 0 && (
            <div className="rounded-xl border border-border p-4 text-sm space-y-2">
              <p className="font-medium">How the tax is worked out</p>
              <p className="text-muted-foreground">
                Salary {formatCurrency(r.salary)} plus benefits {formatCurrency(r.total)} makes {formatCurrency(r.income)}. The tax is the income tax on that, less the tax on your salary alone, so the benefits are taxed at the rates they fall into:
              </p>
              <ul className="space-y-1">
                {r.slices.map((s, k) => (
                  <li key={k} className="flex justify-between gap-3">
                    <span>{formatCurrency(s.amount)} at {ratePct(s.rate)}{s.taper ? ' (Personal Allowance taper)' : s.rate === 0 ? ' (inside your Personal Allowance)' : ''}</span>
                    <span className="tabular-nums">{formatCurrency(s.tax)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {r.allowanceLost > 0 && (
            <p className="rounded-xl border border-orange-500/40 bg-orange-500/10 p-4 text-sm">
              Your benefits count towards the £100,000 limit, so they cut your Personal Allowance from {formatCurrency(r.allowanceBefore)} to {formatCurrency(r.allowanceAfter)}. That is why part of them is taxed at {region === 'scotland' ? '67.5%' : '60%'}. A pension contribution can bring the allowance back: see the <a href="/calculator/sixty-percent-tax-trap-calculator/" className="text-primary underline">60% tax trap calculator</a>.
            </p>
          )}
          {!noSalary && r.total > 0 && ((r.income > 60_000 && r.salary < 80_000) || (r.income > 100_000 && r.salary <= 100_000)) && (
            <p className="rounded-xl border border-border p-4 text-sm">
              If you have children: {r.income > 60_000 && r.salary < 80_000 ? 'benefits also count for the High Income Child Benefit Charge, which runs from £60,000 to £80,000 of income. ' : ''}{r.income > 100_000 && r.salary <= 100_000 ? (r.income > 60_000 && r.salary < 80_000 ? 'Your' : 'your') + ' benefits take you over £100,000, where Tax-Free Childcare stops, and in England the funded hours for working parents as well. ' : ''}That cost is not in the figure above.
            </p>
          )}
          {r.loanExempt && (
            <p className="rounded-xl border border-border p-4 text-sm">
              No charge on the loan: all your cheap loans together must stay at {gbp0(LOAN_THRESHOLD)} or less throughout the tax year. If they go over at any point, interest at {OFFICIAL_RATE_PCT}% on the whole balance is taxable, not just the part above {gbp0(LOAN_THRESHOLD)}.
            </p>
          )}
          {van === 'zero' && <p className="text-sm text-muted-foreground">A zero-emission van has no van benefit charge and no van fuel charge.</p>}
          {r.total === 0 && <p className="text-sm text-muted-foreground">Nothing taxable, so no tax and no Class 1A.</p>}

          <p className="text-xs text-muted-foreground">
            You pay no National Insurance on benefits; your employer pays Class 1A at 15%. A bill in your own name that your employer pays (a phone or gym contract you signed) goes through payroll with Class 1 NI instead. Tax free, so leave out: one phone on your employer's contract, trivial gifts up to {gbp0(TRIVIAL_BENEFIT_LIMIT)}, staff parties up to {gbp0(STAFF_EVENT_LIMIT)} a head, employer pension contributions and cycle to work. Employers report benefits on a P11D by 6 July after the tax year, and HMRC collects the tax through your tax code. Payrolling is due to become compulsory for cars, vans, fuel and medical insurance from 6 April 2027, and for most other benefits from 6 April 2028.
          </p>
          {!noSalary && <ShareRow params={{ salary, region, car: carMode, ...(carMode === 'details' ? { price: listPrice, co2, fuel, range, freefuel: fuelFlag } : {}), ...(carMode === 'value' ? { carval: carValue, fuelval: carFuelValue } : {}), van, vanfuel: van === 'van' ? vanFuelFlag : '', medical: medical.trim() || '0', gym, phone, other, loan, loanrate: loanRate, accval: accValue, acccost: accCost, accrent: accRent }} />}
        </div>
      )}
    </div>
  )
}
