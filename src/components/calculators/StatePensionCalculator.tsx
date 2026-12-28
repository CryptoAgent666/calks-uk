import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// 2026/27 (triple lock uprating)
const FULL_NEW_STATE_PENSION_WEEKLY = 241.30
// April 2027: +3.9% (Budget 2026). HM Treasury's explainer gives £13,036.40 a year for 2027/28.
const FULL_NEW_STATE_PENSION_WEEKLY_2027 = 250.70
const PENSION_TAX_ALLOWANCE_THRESHOLD_2027 = 13_036.4
const PENSION_TAX_ALLOWANCE_END_2027 = 13_319
const QUALIFYING_YEARS_FULL = 35
const QUALIFYING_YEARS_MIN = 10

/** What one qualifying year adds a week: 1/35 of the full rate, about £6.89. */
const PER_YEAR_WEEKLY = FULL_NEW_STATE_PENSION_WEEKLY / QUALIFYING_YEARS_FULL

// State Pension age by date of birth: gov.uk "State Pension age timetable", tables 4 and 5
// (Pensions Acts 2007, 2011 and 2014). Exact dates are in the State Pension age calculator.
function dobKey(dob: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob)
  // A half-typed year arrives as 0019 or 0196: not a date of birth yet
  return m && Number(m[1]) >= 1900 ? { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]), k: Number(m[1] + m[2] + m[3]) } : null
}
function pensionAgeLabel(dob: string): string {
  const b = dobKey(dob)
  if (!b) return 'Add date of birth'
  if (b.k < 19541006) return 'Reached'
  if (b.k < 19600406) return '66'
  if (b.k < 19610306) {
    // 66 and 1 month for births from 6 April 1960, then a month more for each month after that
    const n = (b.y - 1960) * 12 + b.mo - 4 + (b.d >= 6 ? 1 : 0)
    return `66 and ${n} month${n === 1 ? '' : 's'}`
  }
  if (b.k < 19770406) return '67'
  if (b.k < 19780406) return 'Between 67 and 68'
  return '68'
}
/** The first tax year that can still be added to a record: 2026/27. Roll it each April with the rates above. */
const CURRENT_TAX_YEAR = 2026
const taxYearLabel = (y: number) => `${y}/${String((y + 1) % 100).padStart(2, '0')}`
/**
 * Tax years left to add, from the current one to the one before the tax year State Pension age is
 * reached (that year is outside the "working life" of Pensions Act 2014 s2(4)). Null without a date
 * of birth; 0 once State Pension age falls in this tax year or earlier.
 */
function taxYearsLeft(dob: string): number | null {
  const b = dobKey(dob)
  if (!b) return null
  if (b.k < 19541006) return 0
  let spaTaxYear: number
  if (b.k >= 19770406 && b.k < 19780406) {
    // Fixed dates from 6 May 2044 (born 6 April 1977) to 6 March 2046, two months apart
    spaTaxYear = b.k < 19771006 ? 2044 : 2045
  } else {
    const extra = b.k >= 19600406 && b.k < 19610306 ? (b.y - 1960) * 12 + b.mo - 4 + (b.d >= 6 ? 1 : 0) : 0
    const months = (b.k < 19610306 ? 66 : b.k < 19770406 ? 67 : 68) * 12 + extra
    const total = b.y * 12 + (b.mo - 1) + months
    const year = Math.floor(total / 12)
    const month = (total % 12) + 1
    spaTaxYear = month > 4 || (month === 4 && b.d >= 6) ? year : year - 1
  }
  return Math.max(0, spaTaxYear - CURRENT_TAX_YEAR)
}
/** Men born before 6 April 1951 and women born before 6 April 1953 get the old basic State Pension. */
const mayBeOldSystem = (dob: string) => { const b = dobKey(dob); return !!b && b.k < 19530406 }
/** Born before 6 April 1951: the old system for men and women alike, so no new State Pension figure is right. */
const surelyOldSystem = (dob: string) => { const b = dobKey(dob); return !!b && b.k < 19510406 }

/**
 * Years / 35 of the full rate, or the weekly amount from the person's gov.uk forecast when given. The
 * forecast already allows for contracting out before April 2016, which a count of years cannot.
 */
function calculate(qualifyingYears: number, dob: string, forecastWeekly = 0) {
  const years = Math.min(Math.max(0, qualifyingYears), QUALIFYING_YEARS_FULL)
  const fromForecast = forecastWeekly > 0
  const byYears = years >= QUALIFYING_YEARS_MIN ? years * PER_YEAR_WEEKLY : 0
  const weeklyPension = fromForecast ? forecastWeekly : byYears
  const monthlyPension = weeklyPension * 52 / 12
  const annualPension = weeklyPension * 52

  // gov.uk: each year from April 2016 adds 1/35 of the full rate until the full rate is reached
  const yearsNeeded = fromForecast
    ? Math.max(0, Math.ceil((FULL_NEW_STATE_PENSION_WEEKLY - forecastWeekly) / PER_YEAR_WEEKLY - 1e-9))
    : QUALIFYING_YEARS_FULL - years

  // If every tax year left before State Pension age becomes a qualifying year
  const yearsLeft = taxYearsLeft(dob)
  const yearsAtSPA = Math.min(QUALIFYING_YEARS_FULL, years + (yearsLeft ?? 0))
  const weeklyAtSPA = fromForecast
    ? Math.max(forecastWeekly, Math.min(FULL_NEW_STATE_PENSION_WEEKLY, forecastWeekly + (yearsLeft ?? 0) * PER_YEAR_WEEKLY))
    : yearsAtSPA >= QUALIFYING_YEARS_MIN ? yearsAtSPA * PER_YEAR_WEEKLY : 0

  return {
    yearsLeft, yearsAtSPA, weeklyAtSPA,
    weeklyPension, monthlyPension, annualPension, yearsNeeded, fromForecast,
    pensionAge: pensionAgeLabel(dob), oldSystem: mayBeOldSystem(dob), oldForAll: surelyOldSystem(dob),
    percentFull: (weeklyPension / FULL_NEW_STATE_PENSION_WEEKLY) * 100,
    // Under 10 UK years: what they pay if years abroad bring the person up to the minimum
    abroadWeekly: !fromForecast && years > 0 && years < QUALIFYING_YEARS_MIN ? years * PER_YEAR_WEEKLY : 0,
  }
}

export default function StatePensionCalculator() {
  const [years, setYears] = useState('25')
  const [dob, setDob] = useState('')
  const [forecast, setForecast] = useState('')

  const y = parseInt(years) || 0
  const f = parseFloat(forecast.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(y, dob, f), [y, dob, f])
  // A blank box is not a 0: ask for the years unless the forecast replaces them
  const needsYears = years.trim() === '' && f === 0 && !result.oldForAll
  const showAmounts = !needsYears && !result.oldForAll

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Qualifying NI Years</label>
          <input type="number" min="0" max="50" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Qualifying NI Years" />
          <p className="text-xs text-muted-foreground mt-1">Check your record at gov.uk/check-state-pension</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Date of Birth (for pension age and years left)</label>
          <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Date of Birth (for pension age and years left)" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="sp-forecast" className="block text-sm font-medium mb-2">Amount so far on your gov.uk forecast, £ a week (optional)</label>
          <input id="sp-forecast" type="text" inputMode="decimal" value={forecast} onChange={(e) => setForecast(e.target.value)} placeholder="Leave blank to use your years" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
          <p className="text-xs text-muted-foreground mt-1">Use this if you worked before April 2016. Most employees were contracted out at some point, through a workplace or personal pension, and get less than their years suggest. The forecast already allows for that, so do not take the COPE figure off it.</p>
        </div>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        {needsYears && <p className="text-sm text-muted-foreground" role="status">Enter your qualifying years, or the amount on your forecast, to see your pension. Type 0 if you have no years yet.</p>}
        {showAmounts && <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Estimated Weekly State Pension</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.weeklyPension)}</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyPension)}/month &middot; {formatCurrency(result.annualPension)}/year</p>
          {result.oldSystem && <p className="text-sm text-foreground mt-2">This is for a man. A woman born on this date is on the old State Pension: see the note below.</p>}
        </div>}

        {!result.oldForAll && <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {!needsYears && <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">% of Full Pension</p><p className="text-lg font-bold">{result.percentFull.toFixed(0)}%</p></div>}
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Full Pension</p><p className="text-lg font-bold">{formatCurrency(FULL_NEW_STATE_PENSION_WEEKLY)}/wk</p></div>
          {!needsYears && <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Years Still Needed</p><p className="text-lg font-bold">{Math.max(0, result.yearsNeeded)}</p></div>}
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Pension Age</p><p className="text-lg font-bold">{result.pensionAge}</p><a href="/calculator/state-pension-age-calculator/" className="text-xs text-primary underline">Exact date</a></div>
        </div>}

        {!needsYears && !result.oldSystem && result.yearsLeft !== null && result.yearsNeeded > 0 && (
          <div className="rounded-xl border border-primary/40 p-4 text-sm space-y-1">
            {result.yearsLeft === 0
              ? <p>You reach State Pension age in this tax year or have already reached it, so working longer adds no more years. Filling past gaps can still raise the amount, and so can delaying your claim (1% for every 9 weeks).</p>
              : <>
                  <p>If you add {result.yearsLeft === 1 ? `one more year (${taxYearLabel(CURRENT_TAX_YEAR)})` : `every year from ${taxYearLabel(CURRENT_TAX_YEAR)} to ${taxYearLabel(CURRENT_TAX_YEAR + result.yearsLeft - 1)} (${result.yearsLeft} years)`} before State Pension age: <strong>{formatCurrency(result.weeklyAtSPA)} a week</strong>{result.fromForecast ? '' : `, on ${result.yearsAtSPA} years`}, at today's rate.</p>
                  {result.yearsLeft < result.yearsNeeded && <p>That is {result.yearsNeeded - result.yearsLeft} year{result.yearsNeeded - result.yearsLeft === 1 ? '' : 's'} short of the full rate. The only way to add years is to fill past gaps: see the <a href="/calculator/voluntary-ni-calculator/" className="text-primary underline">voluntary NI calculator</a>.</p>}
                </>}
          </div>
        )}

        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          {result.oldSystem && <p className="text-foreground">Men born before 6 April 1951 and women born before 6 April 1953 are on the old basic State Pension, £184.90 a week in full for 2026/27, plus any additional pension. This calculator covers the new State Pension only. Your award letter shows what you get.</p>}
          {showAmounts && result.abroadWeekly > 0 && <p className="text-foreground">Under 10 years normally pays nothing. If you have also paid into the state pension of an EEA country, Switzerland or another country with a UK social security agreement, those years can count towards the 10. You are then paid for your UK years: about {formatCurrency(result.abroadWeekly)} a week for {y}. Time lived in Canada, New Zealand or (before 5 April 2001) Australia may add to the amount too.</p>}
          {!result.oldForAll && <>
          {result.fromForecast && <p>Based on your forecast, not on the number of years. Each further qualifying year adds about {formatCurrency(PER_YEAR_WEEKLY)} a week until you reach the full rate or State Pension age.</p>}
          <p>Full new State Pension: <span className="font-medium text-foreground">£{FULL_NEW_STATE_PENSION_WEEKLY.toFixed(2)}/week</span> (35 qualifying years, or more if you were contracted out)</p>
          <p>Minimum: <span className="font-medium text-foreground">10 qualifying years</span> to get any State Pension (years abroad can count towards them)</p>
          <p>You can buy voluntary NI contributions to fill gaps in your record.</p>
          <p>From April 2027: <span className="font-medium text-foreground">£{FULL_NEW_STATE_PENSION_WEEKLY_2027.toFixed(2)}/week</span> for the full new State Pension (+3.9%). The figures above use the 2026/27 rate.</p>
          </>}
          <p>Pension Tax Allowance, 6 April 2027 to 5 April 2030: above State Pension age, total income up to {formatCurrency(PENSION_TAX_ALLOWANCE_THRESHOLD_2027)} in 2027/28 in effect pays no income tax, tapering away by {formatCurrency(PENSION_TAX_ALLOWANCE_END_2027)}.</p>
        </div>
      </div>
    </div>
  )
}
