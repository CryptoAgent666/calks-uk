import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { incomeTax, employeeNI } from '@/data/uk-paye'

// Tribunal limits 2026/27 (effective 6 April 2026, Employment Rights (Increase of Limits) Order 2026, SI 2026/310)
const WEEKLY_PAY_CAP = 751 // £751/week from 6 April 2026
const BASIC_AWARD_MAX = WEEKLY_PAY_CAP * 30 // max 30 weeks x cap
// ERA 1996 s.124 capped the compensatory award at the lower of £123,543 (2026/27) and 52 weeks' gross
// pay. Employment Rights Act 2025 s.25(3) omits s.124, and SI 2026/559 regs 3-4 apply that (and the
// 6-month qualifying period in s.25(2)) wherever the effective date of termination (EDT) is on or
// after 1 January 2027, even if notice was given earlier. The caps below apply only to EDTs before then.
const COMPENSATORY_AWARD_CAP = 123_543
const COMPENSATORY_WEEKS_CAP = 52
const LOSS_OF_STATUTORY_RIGHTS = 500 // conventional sum for losing the protection that came with qualifying service
const QUALIFYING_MONTHS = { before: 24, after: 6 } as const // ERA 1996 s.108(1): 2 years, 6 months for EDTs from 1 Jan 2027

type Edt = 'after' | 'before'
type CapApplied = 'none' | 'weeks' | 'money'

/**
 * Take-home pay a week, estimated from gross weekly pay on an annual basis with the 2026/27 rUK
 * income tax bands and employee Class 1 NI, rounded to pence so the field and the sum agree.
 */
function estimateNetWeekly(grossWeekly: number): number {
  const annual = grossWeekly * 52
  const net = (annual - incomeTax(annual, 'ruk') - employeeNI(annual, 'annual')) / 52
  return Math.round(Math.max(0, net) * 100) / 100
}

function calculate(weeklyPay: number, netWeeklyPay: number, age: number, yearsService: number, weeksLostPay: number, edt: Edt) {
  const cappedPay = Math.min(weeklyPay, WEEKLY_PAY_CAP)
  const years = Math.min(yearsService, 20)

  // Basic award (same as statutory redundancy)
  let basicWeeks = 0
  for (let y = 0; y < years; y++) {
    // A year counts at the higher rate only if you were that age throughout it (ERA 1996 s162/s119),
    // so each year is judged by your age at its start
    const ageAtYear = age - (years - y)
    if (ageAtYear < 22) basicWeeks += 0.5
    else if (ageAtYear < 41) basicWeeks += 1
    else basicWeeks += 1.5
  }
  const basicAward = Math.min(basicWeeks * cappedPay, BASIC_AWARD_MAX)

  // Compensatory award: lost earnings NET of tax and NI (the award replaces take-home pay) plus loss
  // of statutory rights. For an EDT before 1 January 2027 it is capped at the LOWER of £123,543 and
  // 52 weeks' GROSS pay (a week's pay under ERA 1996 ss.220-229, not capped at £751); from that date
  // there is no cap.
  const lostEarnings = netWeeklyPay * weeksLostPay
  const uncappedCompensatory = lostEarnings + LOSS_OF_STATUTORY_RIGHTS
  const weeksCap = COMPENSATORY_WEEKS_CAP * weeklyPay
  const compensatoryAward = edt === 'before'
    ? Math.min(uncappedCompensatory, COMPENSATORY_AWARD_CAP, weeksCap)
    : uncappedCompensatory
  const capApplied: CapApplied =
    compensatoryAward >= uncappedCompensatory ? 'none' : weeksCap <= COMPENSATORY_AWARD_CAP ? 'weeks' : 'money'

  const totalAward = basicAward + compensatoryAward

  return { basicAward, basicWeeks, cappedPay, lostEarnings, uncappedCompensatory, weeksCap, compensatoryAward, capApplied, totalAward }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function EmploymentTribunalCalculator() {
  const [edtRaw, setEdt] = useState('after')
  const [pay, setPay] = useState('600')
  const [netPay, setNetPay] = useState<string | null>(null) // null = use the estimate from gross pay
  const [age, setAge] = useState('35')
  const [years, setYears] = useState('6')
  const [months, setMonths] = useState('0')
  const [lostWeeks, setLostWeeks] = useState('26')

  const edt: Edt = edtRaw === 'before' ? 'before' : 'after'
  const w = Math.max(0, parseFloat(pay) || 0)
  const netEstimate = estimateNetWeekly(w)
  const net = netPay === null || netPay === '' ? netEstimate : Math.max(0, parseFloat(netPay) || 0)
  const a = parseInt(age) || 0
  const y = Math.max(0, parseInt(years) || 0)
  const m = Math.min(11, Math.max(0, parseInt(months) || 0))
  const totalMonths = y * 12 + m
  const lw = Math.max(0, parseFloat(lostWeeks) || 0)
  const result = useMemo(() => calculate(w, net, a, y, lw, edt), [w, net, a, y, lw, edt])
  const qualifyingMonths = QUALIFYING_MONTHS[edt]
  const qualifies = totalMonths >= qualifyingMonths
  const noService = years.trim() === '' && m === 0 // not entered, which is not the same as 0 years
  const serviceText = `${y} ${y === 1 ? 'year' : 'years'}${m > 0 ? ` and ${m} ${m === 1 ? 'month' : 'months'}` : ''}`

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="col-span-2 sm:col-span-3">
          <label htmlFor="et-edt" className="block text-sm font-medium mb-2">Effective date of termination</label>
          <select id="et-edt" value={edt} onChange={(e) => setEdt(e.target.value)} className={inputClass}>
            <option value="after">On or after 1 January 2027</option>
            <option value="before">Before 1 January 2027</option>
          </select>
          <p className="text-xs text-muted-foreground mt-1">The last day of employment: the end of any notice worked or due, or the day you left if dismissed without notice. If you were not given the statutory notice you were owed (1 week after a month in the job, then 1 week for each full year from 2 to 12), add it to your service below.</p>
        </div>
        <div><label htmlFor="et-pay" className="block text-sm font-medium mb-2">Weekly pay (gross)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="et-pay" type="number" min="0" value={pay} onChange={(e) => setPay(e.target.value)} className={`${inputClass} px-8`} /></div></div>
        <div>
          <label htmlFor="et-net" className="block text-sm font-medium mb-2">Weekly take-home pay (net)</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input id="et-net" type="number" min="0" step="0.01" value={netPay ?? netEstimate.toFixed(2)} onChange={(e) => setNetPay(e.target.value)} className={`${inputClass} px-8`} /></div>
          <p className="text-xs text-muted-foreground mt-1">{netPay === null || netPay === '' ? 'Estimated from gross pay (2026/27 tax and NI, England, Wales or NI rates); type your own figure, with any lost employer pension contributions.' : <>Your figure. <button type="button" onClick={() => setNetPay(null)} className="underline">Use the estimate ({formatCurrency(netEstimate)})</button></>}</p>
        </div>
        <div><label htmlFor="et-age" className="block text-sm font-medium mb-2">Age</label><input id="et-age" type="number" min="16" max="75" value={age} onChange={(e) => setAge(e.target.value)} className={inputClass} /></div>
        <div><label htmlFor="et-years" className="block text-sm font-medium mb-2">Service: years</label><input id="et-years" type="number" min="0" max="50" value={years} onChange={(e) => setYears(e.target.value)} className={inputClass} /></div>
        <div><label htmlFor="et-months" className="block text-sm font-medium mb-2">and months</label><input id="et-months" type="number" min="0" max="11" value={months} onChange={(e) => setMonths(e.target.value)} className={inputClass} /></div>
        <div><label htmlFor="et-lost" className="block text-sm font-medium mb-2">Weeks of pay lost</label><input id="et-lost" type="number" min="0" max="260" value={lostWeeks} onChange={(e) => setLostWeeks(e.target.value)} className={inputClass} /></div>
      </div>

      <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Deadline to claim:</span> {edt === 'after'
            ? '6 months less one day from the day your employment ended, so a job that ended on 15 January 2027 has until 14 July 2027.'
            : '6 months less one day from the day your employment ended, if that was on or after 1 October 2026. Before that date it was 3 months less one day, so a job that ended on 30 September 2026 has until 29 December 2026.'} Tell Acas first: early conciliation pauses the clock if you start it in time. In Northern Ireland the limit is 3 months less one day, and you go to the Labour Relations Agency first.
      </p>

      {(w <= 0 || (a <= 0 && qualifies)) && <p className="text-sm text-muted-foreground" role="status">Enter your {w > 0 ? 'age' : a > 0 ? 'weekly pay' : 'age and weekly pay'} to see the estimate.</p>}
      {w > 0 && noService && <p className="text-sm text-muted-foreground" role="status">Enter your years of service to see the estimate. If it is under a year, enter 0 and fill in the months as well.</p>}

      {w > 0 && !noService && !qualifies && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm animate-fade-in-up" role="status">
          <p className="font-medium">Ordinary unfair dismissal needs {edt === 'before' ? '2 years\'' : '6 months\''} continuous service</p>
          <p className="mt-1 text-muted-foreground">With {serviceText} of service an ordinary unfair dismissal claim would fail before the merits are reached.{m === 0 && y * 12 + 11 >= qualifyingMonths && ' If you have also worked some months, enter them above, because they count.'} The qualifying period is 2 years where the effective date of termination is before 1 January 2027 and 6 months where it is on or after that date (Employment Rights Act 2025 s.25). Automatically unfair reasons (whistleblowing, pregnancy, trade union activity, asserting a statutory right) and discrimination claims have no minimum service.</p>
        </div>
      )}

      {w > 0 && a > 0 && qualifies && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Estimated Total Award</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalAward)}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Basic Award</p><p className="text-lg font-bold">{formatCurrency(result.basicAward)}</p><p className="text-xs text-muted-foreground">{result.basicWeeks} weeks x {formatCurrency(result.cappedPay)} gross</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Compensatory Award</p><p className="text-lg font-bold">{formatCurrency(result.compensatoryAward)}</p><p className="text-xs text-muted-foreground">{lw} {lw === 1 ? 'week' : 'weeks'} x {formatCurrency(net)} net = {formatCurrency(result.lostEarnings)} + {formatCurrency(LOSS_OF_STATUTORY_RIGHTS)} loss of statutory rights</p></div>
          </div>
          {result.capApplied !== 'none' && (
            <p className="text-sm text-muted-foreground" role="status">
              {result.capApplied === 'weeks'
                ? `Compensatory award capped at 52 weeks' gross pay, ${formatCurrency(result.weeksCap)}`
                : `Compensatory award capped at the 2026/27 limit of ${formatCurrency(COMPENSATORY_AWARD_CAP)}`}
              {' '}(uncapped loss {formatCurrency(result.uncappedCompensatory)}). The cap does not apply where the effective date of termination is on or after 1 January 2027.
            </p>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            <p>The basic award uses gross pay capped at £{WEEKLY_PAY_CAP}/week and at most 20 years' service, so it tops out at {formatCurrency(BASIC_AWARD_MAX)}. Lost earnings are compensated net of tax and NI. Where the effective date of termination is before 1 January 2027 the compensatory award is capped at the lower of £{COMPENSATORY_AWARD_CAP.toLocaleString('en-GB')} and 52 weeks' gross pay; on or after that date there is no cap (Employment Rights Act 2025 s.25). A tribunal can cut the award for contributory fault or a Polkey finding, and raise or reduce it by up to 25% where either side unreasonably failed to follow the Acas Code. Redundancy pay you have already had is taken off the basic award.</p>
            <p>England, Scotland and Wales. In Northern Ireland the qualifying period is 1 year, the week's pay limit £783 and the compensatory award cap £123,785.</p>
          </div>
        </div>
      )}
    </div>
  )
}
