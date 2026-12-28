import { useState, useMemo } from 'react'
import { formatCurrency, typedNumber } from '@/utils'

// HMRC Approved Mileage Allowance Payments (AMAP) 2026/27
const CAR_FIRST_10K = 0.55 // 55p/mile — raised from 45p, announced 21 May 2026, backdated to 6 Apr 2026 (first change since 2011); made permanent at Budget 2026
const CAR_FIRST_10K_PAST = 0.45 // 45p/mile, 2011/12 to 2025/26, for claims for earlier years
const CAR_OVER_10K = 0.25 // 25p/mile for all of 2026/27 (unchanged since 2001)
const CAR_OVER_10K_2027 = 0.35 // planned from 6 April 2027 (Budget 2026, OOTLAR 2.7). Only used for the dated note; 2026/27 results stay at 25p
const MOTORCYCLE = 0.24 // 24p/mile
const BICYCLE = 0.20 // 20p/mile
const PASSENGER = 0.05 // 5p per passenger mile (each fellow employee carried, car or van only)

type Vehicle = 'car' | 'motorcycle' | 'bicycle'

// Class 1 NI disregard: the first-band rate for every business mile (55p for cars and vans, no 25p band),
// so NI is due only on payments above it (gov.uk increasing mileage rates policy paper, 17 June 2026).
// carFirst is the car rate of the chosen year.
const niFreeRate = (vehicle: Vehicle, carFirst: number) => (vehicle === 'car' ? carFirst : vehicle === 'motorcycle' ? MOTORCYCLE : BICYCLE)

/**
 * What the employer pays against the approved amount. Below it, the shortfall is Mileage Allowance
 * Relief (ITEPA s.231), a deduction from taxable pay; above it, the excess is taxable pay (s.229).
 */
function compareEmployer(miles: number, niRate: number, approved: number, pencePerMile: number) {
  const paid = miles * (pencePerMile / 100)
  const relief = Math.max(0, approved - paid)
  const taxableExcess = Math.max(0, paid - approved)
  const niable = Math.max(0, paid - miles * niRate)
  return { paid, relief, taxableExcess, niable }
}

function calculate(miles: number, vehicle: Vehicle, passengerMiles: number, carFirst: number) {
  let mileagePayment: number

  if (vehicle === 'car') {
    if (miles <= 10_000) {
      mileagePayment = miles * carFirst
    } else {
      mileagePayment = 10_000 * carFirst + (miles - 10_000) * CAR_OVER_10K
    }
  } else if (vehicle === 'motorcycle') {
    mileagePayment = miles * MOTORCYCLE
  } else {
    mileagePayment = miles * BICYCLE
  }

  const passengerPayment = vehicle === 'car' ? passengerMiles * PASSENGER : 0
  const total = mileagePayment + passengerPayment
  const total2027 = vehicle === 'car' && miles > 10_000
    ? 10_000 * CAR_FIRST_10K + (miles - 10_000) * CAR_OVER_10K_2027 + passengerPayment
    : total

  return { miles, mileagePayment, passengerPayment, total, total2027, monthly: total / 12 }
}

export default function MileageAllowanceCalculator() {
  const [miles, setMiles] = useState('8,500')
  const [year, setYear] = useState<'current' | 'past'>('current')
  const [vehicle, setVehicle] = useState<Vehicle>('car')
  const [passengerMiles, setPassengerMiles] = useState('')
  const [employerPence, setEmployerPence] = useState('')

  const m = Math.max(0, typedNumber(miles, false))
  const pm = Math.max(0, typedNumber(passengerMiles, false))
  // Blank means "not entered": no comparison is shown. 0 means the employer pays nothing.
  const typedRate = Math.max(0, parseFloat(employerPence.replace(/[£,p\s]/g, '')) || 0)
  // A figure between 0 and 1 is a rate in pounds (0.45 is 45p)
  const ep = employerPence.trim() === '' ? null : typedRate < 1 ? Math.round(typedRate * 10_000) / 100 : typedRate
  const past = year === 'past'
  const carFirst = past ? CAR_FIRST_10K_PAST : CAR_FIRST_10K
  const firstPence = Math.round(carFirst * 100)
  const niRate = niFreeRate(vehicle, carFirst)
  const result = useMemo(() => calculate(m, vehicle, pm, carFirst), [m, vehicle, pm, carFirst])
  const cmp = ep === null ? null : compareEmployer(m, niRate, result.mileagePayment, ep)
  const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="mileage-year" className="block text-sm font-medium mb-2">Tax Year</label>
        <select id="mileage-year" value={year} onChange={(e) => setYear(e.target.value as 'current' | 'past')} className={inputClass}>
          <option value="current">2026/27</option>
          <option value="past">2022/23 to 2025/26 (earlier-year claim)</option>
        </select>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {([{v:'car' as Vehicle,l:'Car/Van',r:`${firstPence}p/25p`},{v:'motorcycle' as Vehicle,l:'Motorcycle',r:'24p'},{v:'bicycle' as Vehicle,l:'Bicycle',r:'20p'}]).map(o => (
          <button aria-pressed={vehicle === o.v} key={o.v} onClick={() => setVehicle(o.v)} className={`px-2 sm:px-4 py-3 rounded-xl text-sm text-left transition-colors border ${vehicle === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>
            <div className="font-medium">{o.l}</div>
            <div className={`text-xs ${vehicle === o.v ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{o.r} a mile</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="mileage-miles" className="block text-sm font-medium mb-2">Annual Business Miles</label>
          <input id="mileage-miles" type="text" inputMode="numeric" value={miles} onChange={(e) => setMiles(e.target.value)} placeholder="8,000" className={inputClass} />
        </div>
        {vehicle === 'car' && (
          <div>
            <label htmlFor="mileage-passenger-miles" className="block text-sm font-medium mb-2">Passenger miles (colleagues carried)</label>
            <input id="mileage-passenger-miles" type="text" inputMode="numeric" value={passengerMiles} onChange={(e) => setPassengerMiles(e.target.value)} placeholder="0" className={inputClass} />
            <p className="text-xs text-muted-foreground mt-1">Business miles with a fellow employee on board, counted per colleague: 100 miles with two colleagues is 200</p>
          </div>
        )}
        <div>
          <label htmlFor="mileage-employer-rate" className="block text-sm font-medium mb-2">Your employer pays (pence per mile, optional)</label>
          <input id="mileage-employer-rate" type="text" inputMode="decimal" value={employerPence} onChange={(e) => setEmployerPence(e.target.value)} placeholder="Leave blank to skip" className={inputClass} />
          <p className="text-xs text-muted-foreground mt-1">Enter 0 if your employer pays nothing for business miles</p>
        </div>
      </div>

      {m > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Total Mileage Allowance</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.total)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthly)}/month</p>
          </div>

          {vehicle === 'car' && m > 0 && (
            <div className="rounded-xl border border-border p-4 text-sm space-y-1">
              {m <= 10_000 ? (
                <p>{m.toLocaleString('en-GB')} miles x {firstPence}p = {formatCurrency(result.mileagePayment)}</p>
              ) : (
                <>
                  <p>First 10,000 miles x {firstPence}p = {formatCurrency(10_000 * carFirst)}</p>
                  <p>Remaining {(m - 10_000).toLocaleString('en-GB')} miles x 25p = {formatCurrency((m - 10_000) * CAR_OVER_10K)}</p>
                </>
              )}
              {result.passengerPayment > 0 && <p>Passenger allowance: {pm.toLocaleString('en-GB')} passenger miles x 5p = {formatCurrency(result.passengerPayment)} (only if your employer pays it; no tax relief otherwise)</p>}
            </div>
          )}

          {cmp && (
            <div className="rounded-xl border border-border p-4 text-sm space-y-1" role="status">
              <p>Your employer pays {formatCurrency(cmp.paid)} ({m.toLocaleString('en-GB')} miles x {ep}p) against the approved amount of {formatCurrency(result.mileagePayment)}.</p>
              {cmp.relief > 0 && (
                <p>You can claim <strong>{formatCurrency(cmp.relief)}</strong> of Mileage Allowance Relief. It comes off your taxable pay, so it saves {formatCurrency(cmp.relief * 0.2)} at the 20% basic rate or {formatCurrency(cmp.relief * 0.4)} at 40%. {cmp.relief > 2500 ? 'Job expenses of more than £2,500 in a tax year have to be claimed on a Self Assessment return.' : past ? 'Claim through HMRC\'s online service with a copy of your mileage log (the reason for each journey and its start and end postcodes).' : 'Claim through HMRC\'s online service with a copy of your mileage log (the reason for each journey and its start and end postcodes), or on your Self Assessment return if you file one.'} {past ? 'If you file tax returns, put 2025/26 in the return due by 31 January 2027, change your 2024/25 return by the same date, and write to HMRC for 2022/23 and 2023/24. Work out each year on its own. The 2022/23 year closes on 5 April 2027.' : vehicle === 'car' ? 'You can go back 4 tax years: choose the earlier years above, because the car rate was 45p.' : 'You can go back 4 tax years, and the rate was the same.'} Passenger miles do not count towards it.</p>
              )}
              {cmp.taxableExcess > 0 && (
                <p>The <strong>{formatCurrency(cmp.taxableExcess)}</strong> above the approved amount is taxable pay: your employer either adds it to your pay through payroll or reports it on a P11D. Class 1 National Insurance is due on {formatCurrency(cmp.niable)}, the part above {Math.round(niRate * 100)}p for every business mile.</p>
              )}
              {cmp.relief === 0 && cmp.taxableExcess === 0 && <p>That matches the approved amount: nothing to claim and nothing taxable.</p>}
            </div>
          )}
        </div>
      )}

      {vehicle === 'car' && past && <p className="text-xs text-muted-foreground">Rates shown are for 2022/23 to 2025/26: 45p for the first 10,000 miles in each tax year, then 25p.</p>}
      {vehicle === 'car' && !past && (
        <p className="text-xs text-muted-foreground">
          Rates shown are for 2026/27. The 55p rate is now permanent, and Budget 2026 plans to raise the rate above 10,000 miles from 25p to 35p from 6 April 2027.
          {m > 10_000 && ` The same ${m.toLocaleString('en-GB')} miles in 2027/28 would come to ${formatCurrency(result.total2027)}.`}
        </p>
      )}
    </div>
  )
}
