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
  return m ? { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]), k: Number(m[1] + m[2] + m[3]) } : null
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
/** Men born before 6 April 1951 and women born before 6 April 1953 get the old basic State Pension. */
const mayBeOldSystem = (dob: string) => { const b = dobKey(dob); return !!b && b.k < 19530406 }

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

  return {
    weeklyPension, monthlyPension, annualPension, yearsNeeded, fromForecast,
    pensionAge: pensionAgeLabel(dob), oldSystem: mayBeOldSystem(dob),
    percentFull: (weeklyPension / FULL_NEW_STATE_PENSION_WEEKLY) * 100,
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
  const needsYears = years.trim() === '' && f === 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Qualifying NI Years</label>
          <input type="number" min="0" max="50" value={years} onChange={(e) => setYears(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Qualifying NI Years" />
          <p className="text-xs text-muted-foreground mt-1">Check your record at gov.uk/check-state-pension</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Date of Birth (for pension age)</label>
          <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Date of Birth (for pension age)" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="sp-forecast" className="block text-sm font-medium mb-2">Amount so far on your gov.uk forecast, £ a week (optional)</label>
          <input id="sp-forecast" type="text" inputMode="decimal" value={forecast} onChange={(e) => setForecast(e.target.value)} placeholder="Leave blank to use your years" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
          <p className="text-xs text-muted-foreground mt-1">Use this if you worked before April 2016. Most employees were contracted out at some point, through a workplace or personal pension, and get less than their years suggest. The forecast already allows for that, so do not take the COPE figure off it.</p>
        </div>
      </div>

      <div className="space-y-4 animate-fade-in-up">
        {needsYears && <p className="text-sm text-muted-foreground" role="status">Enter your qualifying years, or the amount on your forecast, to see your pension. Type 0 if you have no years yet.</p>}
        {!needsYears && <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Estimated Weekly State Pension</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.weeklyPension)}</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyPension)}/month &middot; {formatCurrency(result.annualPension)}/year</p>
        </div>}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {!needsYears && <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">% of Full Pension</p><p className="text-lg font-bold">{result.percentFull.toFixed(0)}%</p></div>}
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Full Pension</p><p className="text-lg font-bold">{formatCurrency(FULL_NEW_STATE_PENSION_WEEKLY)}/wk</p></div>
          {!needsYears && <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Years Still Needed</p><p className="text-lg font-bold">{Math.max(0, result.yearsNeeded)}</p></div>}
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Pension Age</p><p className="text-lg font-bold">{result.pensionAge}</p><a href="/calculator/state-pension-age-calculator/" className="text-xs text-primary underline">Exact date</a></div>
        </div>

        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          {result.oldSystem && <p className="text-foreground">Men born before 6 April 1951 and women born before 6 April 1953 are on the old basic State Pension, £184.90 a week in full for 2026/27, plus any additional pension. This calculator covers the new State Pension only.</p>}
          {result.fromForecast && <p>Based on your forecast, not on the number of years. Each further qualifying year adds about {formatCurrency(PER_YEAR_WEEKLY)} a week until you reach the full rate or State Pension age.</p>}
          <p>Full new State Pension: <span className="font-medium text-foreground">£{FULL_NEW_STATE_PENSION_WEEKLY.toFixed(2)}/week</span> (35 qualifying years, or more if you were contracted out)</p>
          <p>Minimum: <span className="font-medium text-foreground">10 qualifying years</span> to get any State Pension</p>
          <p>You can buy voluntary NI contributions to fill gaps in your record.</p>
          <p>From April 2027: <span className="font-medium text-foreground">£{FULL_NEW_STATE_PENSION_WEEKLY_2027.toFixed(2)}/week</span> for the full new State Pension (+3.9%). The figures above use the 2026/27 rate.</p>
          <p>Pension Tax Allowance, 6 April 2027 to 5 April 2030: above State Pension age, total income up to {formatCurrency(PENSION_TAX_ALLOWANCE_THRESHOLD_2027)} in 2027/28 in effect pays no income tax, tapering away by {formatCurrency(PENSION_TAX_ALLOWANCE_END_2027)}.</p>
        </div>
      </div>
    </div>
  )
}
