import { useState } from 'react'
import { formatCurrency } from '@/utils'

// Middle (median) prices paid through Go.Compare, summer 2026: £22 for a single trip
// policy and £59 for annual multi-trip cover. Starting figures only: the reader types their own.
const MEDIAN_SINGLE = 22
const MEDIAN_ANNUAL = 59
// Common limit on the length of each trip under an annual policy (Confused.com, July 2026).
const USUAL_TRIP_LIMIT = 31

// Average price on Confused.com by age, all trip types and policies together, April 2026.
const BY_AGE = [
  { age: '17 to 24', none: 23.60, medical: 33.14 },
  { age: '25 to 34', none: 25.92, medical: 42.63 },
  { age: '35 to 44', none: 28.41, medical: 49.67 },
  { age: '45 to 54', none: 31.67, medical: 56.03 },
  { age: '55 to 64', none: 36.79, medical: 70.98 },
  { age: 'Over 65', none: 65.15, medical: 134.45 },
]

/** NaN for a blank box, so that blank and a typed 0 stay different. */
const num = (v: string) => {
  const n = parseFloat(v.replace(/[£,\s]/g, ''))
  return Number.isFinite(n) ? Math.max(0, n) : NaN
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const moneyClass = 'w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function TravelInsuranceCalculator() {
  const [trips, setTrips] = useState('2')
  const [single, setSingle] = useState(String(MEDIAN_SINGLE))
  const [annual, setAnnual] = useState(String(MEDIAN_ANNUAL))
  const [longest, setLongest] = useState('14')
  const [limit, setLimit] = useState(String(USUAL_TRIP_LIMIT))
  const [ageRow, setAgeRow] = useState('2')
  const [medical, setMedical] = useState(false)

  const n = Math.floor(num(trips))
  const s = num(single)
  const a = num(annual)
  const days = num(longest)
  const max = num(limit)
  const ready = n >= 1 && s > 0 && a > 0
  const tooLong = days > 0 && max > 0 && days > max
  // A trip over the limit needs its own policy with either choice, so its price cancels out
  const compared = tooLong ? n - 1 : n
  const singles = compared * s
  const diff = singles - a // above 0: annual costs less
  const same = Math.abs(diff) < 0.005
  const firstTrip = Math.floor(a / s + 1e-9) + 1 // first number of trips at which annual costs less

  const row = BY_AGE[Number(ageRow)]
  const average = medical ? row.medical : row.none

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <p className="text-sm font-semibold">Single trip policies or one annual policy?</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div><label htmlFor="ti-trips" className="block text-sm font-medium mb-2">Trips in the next 12 months</label><input id="ti-trips" type="number" min="1" step="1" value={trips} onChange={(e) => setTrips(e.target.value)} className={inputClass} /></div>
          <div><label htmlFor="ti-single" className="block text-sm font-medium mb-2">Single trip quote, each trip</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="ti-single" type="text" inputMode="decimal" value={single} onChange={(e) => setSingle(e.target.value)} className={moneyClass} /></div></div>
          <div><label htmlFor="ti-annual" className="block text-sm font-medium mb-2">Annual policy quote</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="ti-annual" type="text" inputMode="decimal" value={annual} onChange={(e) => setAnnual(e.target.value)} className={moneyClass} /></div></div>
          <div><label htmlFor="ti-longest" className="block text-sm font-medium mb-2">Longest trip (days)</label><input id="ti-longest" type="number" min="1" value={longest} onChange={(e) => setLongest(e.target.value)} className={inputClass} /></div>
          <div><label htmlFor="ti-limit" className="block text-sm font-medium mb-2">Annual policy limit per trip (days)</label><input id="ti-limit" type="number" min="1" value={limit} onChange={(e) => setLimit(e.target.value)} className={inputClass} /></div>
        </div>
        <p className="text-xs text-muted-foreground">Starting prices are the middle prices paid through Go.Compare in summer 2026. Type your own quotes, both for the same people, places and cover.</p>

        {ready ? (
          <div className="space-y-3 animate-fade-in-up">
            <div className="rounded-2xl bg-primary/10 p-6 text-center">
              <p className="text-sm text-muted-foreground">{n} {n === 1 ? 'trip' : 'trips'} in 12 months</p>
              <p className="text-2xl font-bold text-primary mt-1">{same ? 'Both cost the same' : diff > 0 ? `Annual costs ${formatCurrency(diff)} less` : `Single trip cover costs ${formatCurrency(-diff)} less`}</p>
              <p className="text-sm text-muted-foreground mt-1">{formatCurrency(singles)} for single trip cover, {formatCurrency(a)} for the annual policy{tooLong && ', leaving out the longest trip'}</p>
              <p className="text-sm text-muted-foreground mt-1">At these prices annual cover costs less from trip {firstTrip.toLocaleString('en-GB')}{tooLong && ' within its limit'}</p>
            </div>
            {tooLong && (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
                <p className="font-medium">The annual policy would not cover your longest trip.</p>
                <p className="mt-1">{days} days is over its limit of {max} days for each trip. You need a single trip or long-stay policy for that trip with either choice, so the comparison leaves it out. If other trips are over the limit too, take them off the number of trips. Or ask for a higher limit and compare that price.</p>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Enter at least one trip and both quotes to compare them.</p>
        )}
        <p className="text-xs text-muted-foreground">Annual cover protects you against cancelling only from its start date. If a trip is already booked, start the policy on the day you buy it, not the day you travel.</p>
      </div>

      <div className="space-y-4">
        <p className="text-sm font-semibold">What travellers of your age pay</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label htmlFor="ti-age" className="block text-sm font-medium mb-2">Age</label><select id="ti-age" value={ageRow} onChange={(e) => setAgeRow(e.target.value)} className={inputClass}>{BY_AGE.map((r, i) => <option key={r.age} value={i}>{r.age}</option>)}</select></div>
          <label className="flex items-center gap-3 cursor-pointer sm:mt-7"><input type="checkbox" checked={medical} onChange={(e) => setMedical(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Medical condition to declare</span></label>
        </div>
        <div className="rounded-xl bg-muted/50 p-4 text-center">
          <p className="text-2xl font-bold">{formatCurrency(average)}</p>
          <p className="text-sm text-muted-foreground mt-1">Average on Confused.com for age {row.age.toLowerCase()}, {medical ? 'with a declared medical condition' : 'no medical conditions'}, April 2026</p>
        </div>
        <p className="text-xs text-muted-foreground">An average of single trip and annual policies to all destinations, not a quote. Trips that include the USA, longer trips and serious conditions cost more. Many policies have an upper age limit, often lower for annual cover.</p>
      </div>
    </div>
  )
}
