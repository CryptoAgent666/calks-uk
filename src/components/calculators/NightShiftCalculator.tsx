import { useState, useMemo } from 'react'
import { useFigureFor } from '@/components/keep-typed'
import { formatCurrency } from '@/utils'
import ScottishToggle from '@/components/ScottishToggle'
import { incomeTaxFor, regionLabel, type TaxRegion } from '@/data/scottish-income-tax'
import { NMW_RATES, NMW_RATES_2027, NMW_2027_EFFECTIVE_FROM, gbp2 } from '@/data/minimum-wage'

// 2026/27 employee Class 1 NI (8% main rate, 2% above £50,270).
function employeeNI(pay: number) {
  if (pay <= 12_570) return 0
  if (pay <= 50_270) return (pay - 12_570) * 0.08
  return (50_270 - 12_570) * 0.08 + (pay - 50_270) * 0.02
}

const netPay = (gross: number, region: TaxRegion) => gross - incomeTaxFor(region, gross) - employeeNI(gross)

const DEFAULT_CONTRACT_HOURS = 37.5
const PREMIUM_PICKS: [string, string][] = [
  ['10', '10% (police)'],
  ['25', '25%'],
  ['30', '30% (NHS Bands 4-9)'],
  ['33.33', '33.33% (time + a third)'],
  ['50', '50% (time + a half)'],
  ['100', '100% (double time)'],
]

function calculate(baseSalary: number, contractHours: number, nightShifts: number, nightHours: number, premium: number, inPounds: boolean, region: TaxRegion) {
  const hourlyBase = baseSalary / (contractHours * 52)
  const nightRate = inPounds ? hourlyBase + premium : hourlyBase * (1 + premium / 100)
  const nightPremium = (nightRate - hourlyBase) * nightHours * nightShifts * 52
  const totalAnnual = baseSalary + nightPremium
  const monthlyExtra = nightPremium / 12
  // What the premium adds to take-home once income tax and employee NI come off.
  const extraNet = netPay(totalAnnual, region) - netPay(baseSalary, region)

  return { hourlyBase, nightRate, perShift: (nightRate - hourlyBase) * nightHours, nightPremium, totalAnnual, monthlyExtra, extraNet }
}

export default function NightShiftCalculator() {
  const [salary, setSalary] = useState('28000')
  const [contractHours, setContractHours] = useState(String(DEFAULT_CONTRACT_HOURS))
  const [shifts, setShifts] = useState('3')
  const [hours, setHours] = useState('8')
  const [unit, setUnit] = useState<'pct' | 'gbp'>('pct')
  const [premium, setPremium] = useFigureFor(unit, (u) => (u === 'gbp' ? '2.35' : '25'))
  const [region, setRegion] = useState<TaxRegion>('ruk')

  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const chTyped = parseFloat(contractHours)
  const ch = chTyped > 0 ? Math.min(chTyped, 84) : DEFAULT_CONTRACT_HOURS // blank or 0 hours has no hourly rate
  const sh = Math.min(Math.max(parseFloat(shifts) || 0, 0), 7) // 3.5 shifts a week is a normal rota average
  const h = Math.min(Math.max(parseFloat(hours) || 0, 0), 24)
  const p = Math.max(0, parseFloat(premium.replace(/[£,\s]/g, '')) || 0)
  const inPounds = unit === 'gbp'
  const blank = premium.trim() === '' || hours.trim() === ''
  const extraHours = Math.round((sh * h - ch) * 100) / 100 // night hours beyond the contract
  const result = useMemo(() => calculate(s, ch, sh, h, p, inPounds, region), [s, ch, sh, h, p, inPounds, region])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 items-end">
        <div><label className="block text-sm font-medium mb-2">Base Annual Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Base Annual Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Contract Hours/Week</label><input type="number" min="1" max="60" step="0.5" value={contractHours} onChange={(e) => setContractHours(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Contract Hours/Week" /></div>
        <div><label className="block text-sm font-medium mb-2">Night Shifts/Week</label><input type="number" min="0" max="7" step="0.5" value={shifts} onChange={(e) => setShifts(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Night Shifts/Week" /></div>
        <div><label className="block text-sm font-medium mb-2">Premium Hours/Shift</label><input type="number" min="0" max="24" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Premium Hours/Shift" /></div>
        <div><label className="block text-sm font-medium mb-2">Premium is paid as</label><select value={unit} onChange={(e) => setUnit(e.target.value as 'pct' | 'gbp')} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Premium is paid as"><option value="pct">% of hourly pay</option><option value="gbp">£ per hour</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Night Premium ({inPounds ? '£ an hour' : '%'})</label><input type="number" min="0" max="200" step="any" value={premium} onChange={(e) => setPremium(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={inPounds ? 'Night premium in pounds an hour' : 'Night premium as a percentage'} /></div>
      </div>
      <p className="text-xs text-muted-foreground">Premium hours are only the hours your contract pays extra for. A 10pm to 6am shift is 8 hours, but if the premium runs from midnight to 6am, enter 6. In the NHS, if more than half of a weekday night shift falls between 8pm and 6am, the whole shift earns it, so enter all its hours. Leave out unpaid breaks. Full-time NHS hours are 37.5 a week, or 36 in Scotland since 1 April 2026, and police pay is worked out on 40.</p>
      <div className={inPounds ? 'hidden' : 'flex flex-wrap gap-2'}>
        {PREMIUM_PICKS.map(([pct, label]) => (
          <button aria-pressed={premium === pct} key={pct} type="button" onClick={() => setPremium(pct)} className={`px-3 py-2 rounded-xl text-sm border transition-colors ${premium === pct ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{label}</button>
        ))}
      </div>
      <ScottishToggle region={region} onChange={setRegion} />

      {s > 0 && sh > 0 && blank && <p className="text-sm text-muted-foreground" role="status">Enter the night premium and the premium hours in each shift to see what they add.</p>}
      {s > 0 && sh > 0 && !blank && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center">
            <p className="text-sm text-muted-foreground">Night Shift Premium</p>
            <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">+{formatCurrency(result.nightPremium)}/year</p>
            <p className="text-sm text-muted-foreground mt-1"><span className="whitespace-nowrap">+{formatCurrency(result.monthlyExtra)}/month</span> gross &middot; about <span className="whitespace-nowrap">+{formatCurrency(result.extraNet / 12)}/month</span> after income tax and NI</p>
            <p className="text-sm text-muted-foreground mt-1">+{formatCurrency(result.perShift)} for each night shift ({h} premium {h === 1 ? 'hour' : 'hours'})</p>
          </div>
          {Math.round(result.hourlyBase * 1e6) / 1e6 < NMW_RATES['21plus'].rate && (
            <p className="rounded-xl bg-destructive/10 p-3 text-sm">Your basic rate works out at {result.hourlyBase >= NMW_RATES['21plus'].rate - 0.005 ? 'just under ' : ''}{gbp2(result.hourlyBase)} an hour. If you are 21 or over, the minimum is {gbp2(NMW_RATES['21plus'].rate)} ({gbp2(NMW_RATES_2027['21plus'])} from {NMW_2027_EFFECTIVE_FROM}), day or night, and a night premium paid on top of an hourly rate does not count towards it. Check the salary and contract hours, then contact Acas if they are right.</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Base Hourly</p><p className="text-lg font-bold">{formatCurrency(result.hourlyBase)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Night Hourly</p><p className="text-lg font-bold">{formatCurrency(result.nightRate)}</p></div>
            <div className="rounded-xl bg-primary/10 p-3 text-center"><p className="text-xs text-muted-foreground">Total Annual</p><p className="text-lg font-bold text-primary">{formatCurrency(result.totalAnnual)}</p></div>
          </div>
          <div className="rounded-xl bg-muted/50 p-3 text-center text-sm">Premium after income tax and employee NI: {formatCurrency(result.extraNet)}/year (2026/27 rates for {regionLabel(region)}, before any pension or student loan)</div>
          {extraHours > 0 && <p className="rounded-xl bg-muted/50 p-3 text-sm">You entered {+(sh * h).toFixed(2)} premium hours a week, more than the {ch} hours in the contract. The figures add the premium on all of them, but not the basic pay for the extra {extraHours} {extraHours === 1 ? 'hour' : 'hours'}.</p>}
        </div>
      )}
    </div>
  )
}
