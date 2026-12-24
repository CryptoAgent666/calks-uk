import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import {
  LOWER_EARNINGS_LIMIT,
  SPP_RATE as RATE_2026,
  SPP_RATE_2027 as RATE_2027,
  LOWER_EARNINGS_LIMIT_2027,
  addWeeksIso,
  ratesForDue,
  statutoryRateForWeek,
} from '@/data/paternity-pay'

// ShPP is the statutory weekly rate or 90% of average weekly earnings (AWE) if lower, and AWE
// below the lower earnings limit means no ShPP. ShPP shares its rate and threshold with SMP and
// SPP, so the date rules come from the paternity-pay module, as on the paternity calculator:
// 2026/27 £194.32 and £129 (gov.uk); 2027/28 proposed £201.11 and £133 (DWP "Proposed benefit and
// pension rates 2027 to 2028", 11 Nov 2026). With a due date, the threshold is the one in force at
// the end of the relevant week (SI 2014/3051 reg. 30(1)(b)), and weeks starting after the April 2027
// uprating use the proposed rate. The exact day is set by the Up-rating Order 2027, not yet made.
const PAY_WEEKS = 39 // SMP/MA pay period that can be converted
const LEAVE_WEEKS = 52 // maternity leave period that can be converted
const COMPULSORY_MATERNITY_WEEKS = 2 // mother must take at least 2 weeks after the birth

const isIso = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

/**
 * One parent's ShPP. With a due date, the shared leave is taken to follow straight on from the
 * maternity weeks used, counted from the due date, and each week is paid at the rate for its start.
 */
export function calculate(salary: number, weeksOff: number, maternityWeeksUsed: number, due = '') {
  const dueOk = isIso(due)
  const lel = dueOk ? ratesForDue(due).lel : LOWER_EARNINGS_LIMIT
  const weeklyPay = salary / 52
  const used = Math.min(Math.max(maternityWeeksUsed, COMPULSORY_MATERNITY_WEEKS), PAY_WEEKS)
  const paidPool = PAY_WEEKS - used // at most 37
  const leavePool = LEAVE_WEEKS - used // at most 50
  const leaveWeeks = Math.min(Math.max(weeksOff, 0), leavePool)
  const eligible = weeklyPay >= lel
  const paidWeeks = eligible ? Math.min(leaveWeeks, paidPool) : 0
  const unpaidWeeks = leaveWeeks - paidWeeks
  const leaveStart = dueOk ? addWeeksIso(due, used) : null

  let total = 0
  let proposedWeeks = 0
  for (let i = 0; i < paidWeeks; i++) {
    const week = leaveStart ? statutoryRateForWeek(addWeeksIso(leaveStart, i)) : { rate: RATE_2026, proposed: false }
    total += Math.min(weeklyPay * 0.9, week.rate)
    if (week.proposed) proposedWeeks++
  }
  const weeklyRate = eligible ? Math.min(weeklyPay * 0.9, RATE_2026) : 0
  const weeklyRate2027 = eligible ? Math.min(weeklyPay * 0.9, RATE_2027) : 0
  const salaryLoss = weeklyPay * leaveWeeks - total

  return {
    weeklyPay, weeklyRate, weeklyRate2027, eligible, paidPool, leavePool, leaveWeeks, paidWeeks, unpaidWeeks,
    total, salaryLoss, lel, proposedLel: lel === LOWER_EARNINGS_LIMIT_2027, proposedWeeks, leaveStart, dueOk,
  }
}

const longDate = (iso: string) =>
  new Date(Date.parse(iso)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export default function SharedParentalPayCalculator() {
  const [salary, setSalary] = useState('35000')
  const [weeks, setWeeks] = useState('6')
  const [matWeeks, setMatWeeks] = useState('2')
  const [due, setDue] = useState('')

  const s = parseFloat(salary.replace(/[£,\s]/g, '')) || 0
  const w = parseInt(weeks) || 0
  const m = parseInt(matWeeks) || 2
  const result = useMemo(() => calculate(s, w, m, due), [s, w, m, due])
  const allProposed = result.paidWeeks > 0 && result.proposedWeeks === result.paidWeeks
  const someProposed = result.proposedWeeks > 0 && !allProposed

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Annual Salary</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Salary" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Weeks ShPL</label><input type="number" min="1" max="50" value={weeks} onChange={(e) => setWeeks(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weeks ShPL" /></div>
        <div><label className="block text-sm font-medium mb-2">Maternity Weeks Used</label><input type="number" min="2" max="39" value={matWeeks} onChange={(e) => setMatWeeks(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Maternity Weeks Used" /></div>
      </div>
      <div className="max-w-sm"><label htmlFor="shpp-due" className="block text-sm font-medium mb-2">Baby's due date (optional)</label><input id="shpp-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /><p className="text-xs text-muted-foreground mt-1">For the right year's rate and earnings threshold (£{result.lel} a week{result.proposedLel ? ', proposed' : ''})</p></div>

      {s > 0 && w > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Total ShPP</p><p className="text-xl font-bold text-primary">{formatCurrency(result.total)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Weekly Rate</p><p className="text-lg font-bold">{formatCurrency(allProposed ? result.weeklyRate2027 : result.weeklyRate)}</p>{someProposed && <p className="text-xs text-muted-foreground">then {formatCurrency(result.weeklyRate2027)}</p>}</div>
            <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-xs text-muted-foreground">Salary Loss</p><p className="text-lg font-bold text-destructive">{formatCurrency(result.salaryLoss)}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            <p>Leave: <span className="font-medium text-foreground">{result.leaveWeeks} weeks</span> &middot; paid: <span className="font-medium text-foreground">{result.paidWeeks} weeks</span> &middot; unpaid: <span className="font-medium text-foreground">{result.unpaidWeeks} weeks</span></p>
            <p>After {Math.min(Math.max(m, 2), 39)} weeks of maternity leave and pay, up to {result.leavePool} weeks of leave and {result.paidPool} weeks of ShPP are left for both parents to share.</p>
            {w > result.leavePool && <p className="text-orange-600">Only {result.leavePool} weeks of shared leave are available, so the extra weeks are not counted.</p>}
            {!result.eligible && <p className="text-orange-600">Average weekly earnings of {formatCurrency(result.weeklyPay)} are below the £{result.lel} lower earnings limit{result.proposedLel ? ' (the proposed threshold for your due date)' : ''}, so no ShPP is payable (the leave itself can still be taken).</p>}
            {result.dueOk && result.leaveStart && result.paidWeeks > 0 && (
              <p>
                Dates assume the shared leave starts on {longDate(result.leaveStart)}, straight after the maternity weeks.
                {result.proposedWeeks === 0 && ' All paid weeks fall before the April 2027 uprating.'}
                {someProposed && ` ${result.paidWeeks - result.proposedWeeks} paid week${result.paidWeeks - result.proposedWeeks === 1 ? '' : 's'} before the April 2027 uprating, then ${result.proposedWeeks} at the proposed 2027/28 rate.`}
                {allProposed && ' All paid weeks fall after the April 2027 uprating, at the proposed 2027/28 rate.'}
              </p>
            )}
            {result.proposedLel && <p>The proposed £{LOWER_EARNINGS_LIMIT_2027} threshold applies because the baby is due in or after the week starting 18 July 2027.</p>}
            {!result.dueOk && <p>Figures use the 2026/27 rate of {formatCurrency(RATE_2026)}. Add the due date to pay weeks after the April 2027 uprating at the proposed {formatCurrency(RATE_2027)}; the exact day of that change is not yet set.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
