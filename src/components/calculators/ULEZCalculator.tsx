import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const ULEZ_DAILY = 12.50
const CC_DAILY = 18.00 // London Congestion Charge from 2 January 2026 (was £15); £21 if paid up to 3 days late
// Cleaner Vehicle Discount from 2 Jan 2026: electric cars on Auto Pay pay 25% less (12.5% from 4 Mar 2030)
const CC_EV_DISCOUNT = 0.25

function calculate(euroStandard: string, fuelType: string, daysInULEZ: number, inCongestionZone: boolean, daysInCC: number, hasAutoPay = true, weeks = 52) {
  const petrolCompliant = parseInt(euroStandard) >= 4
  const dieselCompliant = parseInt(euroStandard) >= 6
  const isCompliant = fuelType === 'electric' ? true : fuelType === 'petrol' ? petrolCompliant : dieselCompliant

  const ulezAnnual = isCompliant ? 0 : daysInULEZ * ULEZ_DAILY * weeks
  // TfL applies the Cleaner Vehicle Discount only to vehicles registered for Auto Pay; an EV paying day by day owes £18
  const ccDaily = fuelType === 'electric' && hasAutoPay ? CC_DAILY * (1 - CC_EV_DISCOUNT) : CC_DAILY
  // No Congestion Charge from Christmas Day to the New Year's Day bank holiday, so 51 weeks at most
  const ccAnnual = inCongestionZone ? daysInCC * ccDaily * Math.min(51, weeks) : 0

  const totalAnnual = ulezAnnual + ccAnnual
  const weeklyTotal = (isCompliant ? 0 : daysInULEZ * ULEZ_DAILY) + (inCongestionZone ? daysInCC * ccDaily : 0)

  return { isCompliant, ulezAnnual, ccAnnual, totalAnnual, weeklyTotal, ulezDaily: isCompliant ? 0 : ULEZ_DAILY, ccDaily }
}

export default function ULEZCalculator() {
  const [euro, setEuro] = useState('4')
  const [fuel, setFuel] = useState('petrol')
  const [days, setDays] = useState('5')
  const [cc, setCc] = useState(false)
  const [ccDays, setCcDays] = useState('3')
  const [autopay, setAutopay] = useState(true)
  const [weeks, setWeeks] = useState('52')

  const d = Math.min(7, Math.max(0, parseFloat(days) || 0))
  const cd = Math.min(7, Math.max(0, parseFloat(ccDays) || 0))
  const w = Math.min(52, Math.max(0, parseFloat(weeks) || 0))
  // The Congestion Charge zone is inside the ULEZ, so every day in it is a ULEZ day too
  const ulezDays = cc ? Math.max(d, cd) : d
  const result = useMemo(() => calculate(euro, fuel, ulezDays, cc, cd, autopay, w), [euro, fuel, ulezDays, cc, cd, autopay, w])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Fuel Type</label><select value={fuel} onChange={(e) => setFuel(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Fuel Type"><option value="petrol">Petrol</option><option value="diesel">Diesel</option><option value="electric">Electric</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Euro Standard</label><select value={euro} onChange={(e) => setEuro(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Euro Standard"><option value="3">Euro 3 (pre-2006)</option><option value="4">Euro 4 (2006-2011)</option><option value="5">Euro 5 (2011-2015)</option><option value="6">Euro 6 (2015+)</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Days/Week in ULEZ</label><input type="number" min="0" max="7" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Days/Week in ULEZ" /></div>
        <div><label className="block text-sm font-medium mb-2">Weeks/Year</label><input type="number" min="0" max="52" value={weeks} onChange={(e) => setWeeks(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Weeks/Year" /></div>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={cc} onChange={(e) => setCc(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Also enter Congestion Charge zone (£{result.ccDaily % 1 ? result.ccDaily.toFixed(2) : result.ccDaily}/day{fuel === 'electric' ? (autopay ? ' with the EV Auto Pay discount' : ' without Auto Pay') : ''})</span></label>
      {cc && <div><label className="block text-sm font-medium mb-2">Days/Week in CC Zone</label><input type="number" min="0" max="7" value={ccDays} onChange={(e) => setCcDays(e.target.value)} className="w-32 rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Days/Week in CC Zone" /></div>}
      {cc && fuel === 'electric' && <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={autopay} onChange={(e) => setAutopay(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Registered for Auto Pay (the 25% EV discount applies only on Auto Pay)</span></label>}

      <div className="space-y-4 animate-fade-in-up">
        <div className={`rounded-xl p-3 text-center text-sm font-medium ${result.isCompliant ? 'bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400' : 'bg-destructive/10 text-destructive'}`}>
          {result.isCompliant ? 'Your vehicle is ULEZ compliant — no daily charge' : `Not ULEZ compliant — £${ULEZ_DAILY.toFixed(2)}/day charge applies`}
        </div>
        <p className="text-sm text-muted-foreground text-center">This goes by the usual dates. Check the number plate free on <a href="https://tfl.gov.uk/modes/driving/check-your-vehicle/" target="_blank" rel="noopener" className="text-primary underline">TfL's vehicle checker</a> before you rely on it.</p>
        <div className="rounded-2xl bg-destructive/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Annual ULEZ + CC Cost</p>
          <p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(result.totalAnnual)}</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.weeklyTotal)}/week</p>
        </div>
        {result.totalAnnual > 0 && (
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">ULEZ</p><p className="text-lg font-bold">{formatCurrency(result.ulezAnnual)}/yr</p></div>
            {result.ccAnnual > 0 && <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Congestion Charge</p><p className="text-lg font-bold">{formatCurrency(result.ccAnnual)}/yr</p></div>}
          </div>
        )}
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          <p>ULEZ: £{ULEZ_DAILY.toFixed(2)}/day for non-compliant vehicles (petrol pre-Euro 4, diesel pre-Euro 6). Covers all of Greater London 24/7, every day except Christmas Day. A day runs from midnight to midnight, so a trip that crosses midnight is two charges. Congestion Charge: £{CC_DAILY}/day (£21 if paid up to 3 days late), Mon-Fri 7am-6pm and Sat-Sun/bank holidays 12pm-6pm, central London. There is no Congestion Charge from Christmas Day to the New Year's Day bank holiday, so a year counts 51 weeks of it at most. Electric cars registered for Auto Pay get a 25% discount (£{(CC_DAILY * (1 - CC_EV_DISCOUNT)).toFixed(2)}/day).</p>
        </div>
      </div>
    </div>
  )
}
