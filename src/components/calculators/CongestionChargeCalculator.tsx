import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const CC_DAILY = 18.00 // standard daily charge (advance/same-day), from 2 January 2026
// No charge from Christmas Day to the New Year's Day bank holiday, so nobody can pay for more than 51 weeks
// (2027: 365 days less 8 = 357 = 51 x 7; 261 weekdays less 6 = 255 = 51 x 5)
const MAX_WEEKS = 51

// tfl.gov.uk/modes/driving/congestion-charge and .../discounts-and-exemptions (read 28 December 2026)
const PAYERS = [
  { id: 'standard', name: 'Petrol, diesel or hybrid', rate: CC_DAILY, fee: 0, note: 'Auto Pay is free, costs the same £18 and removes the risk of a penalty.' },
  { id: 'late', name: 'Paid in the 3 days after travel', rate: 21, fee: 0, note: 'Pay on the day, in advance or by Auto Pay and it is £18.' },
  { id: 'evcar', name: 'Electric car on Auto Pay', rate: 13.5, fee: 0, note: 'The 25% discount falls to 12.5% on 4 March 2030.' },
  { id: 'evvan', name: 'Electric van, HGV or quadricycle on Auto Pay', rate: 9, fee: 0, note: 'The 50% discount falls to 25% on 4 March 2030.' },
  { id: 'evno', name: 'Electric, not on Auto Pay', rate: CC_DAILY, fee: 0, note: 'Register for Auto Pay, which is free, and an electric car pays £13.50 and an electric van £9.' },
  { id: 'resident', name: 'Zone resident with the 90% discount', rate: 1.8, fee: 10, note: 'Includes the £10 yearly registration. From 1 March 2027 new applicants need an electric vehicle, unless they get a benefit such as Universal Credit or PIP.' },
  { id: 'badge', name: 'Blue Badge holder, registered with TfL', rate: 0, fee: 0, note: 'Register up to two vehicles with TfL for £10. Until TfL confirms it, you must pay the charge.' },
  { id: 'bike', name: 'Motorcycle or moped', rate: 0, fee: 0, note: 'Two-wheeled motorcycles and mopeds do not pay the Congestion Charge.' },
]

function calculate(daysPerWeek: number, weeksPerYear: number, payer: (typeof PAYERS)[number]) {
  const annualDays = daysPerWeek * weeksPerYear
  const annualCost = annualDays * payer.rate + (annualDays > 0 ? payer.fee : 0)
  return { annualCost, monthlyCost: annualCost / 12 }
}

export default function CongestionChargeCalculator() {
  const [days, setDays] = useState('5')
  const [weeks, setWeeks] = useState('48')
  const [payerId, setPayerId] = useState('standard')

  // Empty or 0 means 0 (no silent fallback to 48 weeks); clamp to the input ranges
  const d = Math.min(7, Math.max(0, parseFloat(days) || 0))
  const w = Math.min(MAX_WEEKS, Math.max(0, parseFloat(weeks) || 0))
  const payer = PAYERS.find((p) => p.id === payerId) ?? PAYERS[0]
  const result = useMemo(() => calculate(d, w, payer), [d, w, payer])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Days/Week in Zone</label><input type="number" min="0" max="7" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Days/Week in Zone" /></div>
        <div><label className="block text-sm font-medium mb-2">Weeks/Year</label><input type="number" min="0" max="51" value={weeks} onChange={(e) => setWeeks(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weeks/Year" /></div>
      </div>
      <div>
        <label htmlFor="cc-payer" className="block text-sm font-medium mb-2">Vehicle or discount</label>
        <select id="cc-payer" value={payerId} onChange={(e) => setPayerId(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
          {PAYERS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      <div className={`rounded-2xl p-6 text-center ${payer.rate === 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}>
        {payer.rate === 0 ? (
          <p className="text-lg font-bold text-green-700 dark:text-green-400">No charge</p>
        ) : (
          <><p className="text-sm text-muted-foreground">Annual Congestion Charge</p><p className="text-3xl font-bold text-destructive mt-1">{formatCurrency(result.annualCost)}</p><p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyCost)}/month &middot; £{payer.rate % 1 ? payer.rate.toFixed(2) : payer.rate}/day</p></>
        )}
        <p className="text-sm text-muted-foreground mt-2">{payer.note}</p>
      </div>
      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        <p>London Congestion Charge: £{CC_DAILY}/day, Mon-Fri 7am-6pm and Sat-Sun/bank holidays 12pm-6pm. No charge from Christmas Day to the New Year's Day bank holiday, so a year is counted as {MAX_WEEKS} weeks at most. £21 if you pay in the 3 days after travel, then a £180 penalty. Zone: central London (roughly within the Inner Ring Road).</p>
      </div>
    </div>
  )
}
