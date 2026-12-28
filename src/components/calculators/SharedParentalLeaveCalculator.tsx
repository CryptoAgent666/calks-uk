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

// SMP / ShPP flat weekly rate (or 90% of AWE if lower) and the earnings threshold (lower earnings
// limit) needed for SMP / ShPP. They share the rate and threshold with SPP, so the date rules come
// from the paternity-pay module, as on the paternity calculator: 2026/27 £194.32 and £129
// (gov.uk/shared-parental-leave-and-pay); 2027/28 proposed £201.11 and £133 (DWP "Proposed benefit
// and pension rates 2027 to 2028", 11 Nov 2026). With a due date, the threshold is the one in force
// at the end of the relevant week (SI 2014/3051 reg. 30(1)(b)) and weeks starting after the April 2027
// uprating use the proposed rate. The exact day is set by the Up-rating Order 2027, not yet made.
const MAX_LEAVE_WEEKS = 52 // maternity leave + SPL across both parents
const MAX_PAID_WEEKS = 39 // SMP + ShPP across both parents
const COMPULSORY_MAT = 2 // first 2 weeks after birth, mother only, cannot be shared
const HIGHER_RATE_WEEKS = 6 // SMP only: first 6 weeks at 90% of AWE, no cap

const isIso = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

// motherWeeks = the mother's total weeks off (maternity leave plus any SPL she books),
// partnerWeeks = the partner's SPL. Weekly statutory pay is taken in order: the
// mother's weeks first, then the partner's, until the 39 paid weeks run out. With a due
// date, the mother's leave starts on it and the partner's follows hers, and each week is
// paid at the rate for the date it starts.
export function calculate(motherWeeks: number, partnerWeeks: number, weeklyPay1: number, weeklyPay2: number, due = '') {
  const dueOk = isIso(due)
  const LEL = dueOk ? ratesForDue(due).lel : LOWER_EARNINGS_LIMIT
  const mWeeks = Math.min(MAX_LEAVE_WEEKS, Math.max(COMPULSORY_MAT, Math.floor(motherWeeks)))
  const pWeeks = Math.min(Math.max(0, Math.floor(partnerWeeks)), MAX_LEAVE_WEEKS - mWeeks)
  const partnerCapped = Math.max(0, Math.floor(partnerWeeks)) > pWeeks

  const motherEligible = weeklyPay1 >= LEL
  const partnerEligible = weeklyPay2 >= LEL

  // Week n of the leave (0 = the due date) at the 2026/27 rate, or by its start date if known
  const rateForWeek = (n: number) => (dueOk ? statutoryRateForWeek(addWeeksIso(due, n)) : { rate: RATE_2026, proposed: false })
  let proposedWeeks = 0

  // Mother: SMP for her first 6 weeks at 90% of AWE, then the flat rate or 90% if lower
  const motherPaidWeeks = Math.min(mWeeks, MAX_PAID_WEEKS)
  let motherTotal = 0
  if (motherEligible) {
    for (let n = 0; n < motherPaidWeeks; n++) {
      if (n < HIGHER_RATE_WEEKS) { motherTotal += weeklyPay1 * 0.9; continue }
      const week = rateForWeek(n)
      motherTotal += Math.min(weeklyPay1 * 0.9, week.rate)
      if (week.proposed) proposedWeeks++
    }
  }

  // Partner: ShPP only, no 90% period, from whatever is left of the 39 weeks, after the mother's leave
  const partnerPaidWeeks = Math.min(pWeeks, MAX_PAID_WEEKS - motherPaidWeeks)
  let partnerTotal = 0
  if (partnerEligible) {
    for (let n = 0; n < partnerPaidWeeks; n++) {
      const week = rateForWeek(mWeeks + n)
      partnerTotal += Math.min(weeklyPay2 * 0.9, week.rate)
      if (week.proposed) proposedWeeks++
    }
  }

  const totalWeeksUsed = mWeeks + pWeeks
  const paidWeeks = (motherEligible ? motherPaidWeeks : 0) + (partnerEligible ? partnerPaidWeeks : 0)

  return {
    mWeeks, pWeeks, partnerCapped, motherEligible, partnerEligible,
    motherPaidWeeks: motherEligible ? motherPaidWeeks : 0,
    partnerPaidWeeks: partnerEligible ? partnerPaidWeeks : 0,
    motherTotal, partnerTotal, grandTotal: motherTotal + partnerTotal,
    totalWeeksUsed, paidWeeks, unpaidWeeks: totalWeeksUsed - paidWeeks,
    remainingWeeks: MAX_LEAVE_WEEKS - totalWeeksUsed,
    lel: LEL, proposedLel: LEL === LOWER_EARNINGS_LIMIT_2027, proposedWeeks, dueOk,
  }
}

export default function SharedParentalLeaveCalculator() {
  const [motherWeeks, setMotherWeeks] = useState('26')
  const [partnerWeeks, setPartnerWeeks] = useState('10')
  const [pay1, setPay1] = useState('600')
  const [pay2, setPay2] = useState('500')
  const [due, setDue] = useState('')

  const mw = parseInt(motherWeeks) || 0
  const pw = parseInt(partnerWeeks) || 0
  const p1 = parseFloat(pay1.replace(/[£,\s]/g, '')) || 0
  const p2 = parseFloat(pay2.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(mw, pw, p1, p2, due), [mw, pw, p1, p2, due])
  // Blank pay means "not entered", not "below the earnings limit". A typed 0 is a parent with no pay
  const ask = motherWeeks.trim() === ''
    ? 'Enter how many weeks of leave the mother takes to see the pay.'
    : pay1.trim() === '' || (pw > 0 && pay2.trim() === '')
      ? 'Enter the weekly pay of each parent who takes leave to see the figures. Use 0 for a parent with no pay.'
      : ''

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Mother's Total Leave (weeks)</label><input type="number" min="2" max="52" value={motherWeeks} onChange={(e) => setMotherWeeks(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Mother's Total Leave (weeks)" /><p className="text-xs text-muted-foreground mt-1">Maternity leave plus any SPL she takes, minimum 2</p></div>
        <div><label className="block text-sm font-medium mb-2">Partner's SPL (weeks)</label><input type="number" min="0" max="50" value={partnerWeeks} onChange={(e) => setPartnerWeeks(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Partner's SPL (weeks)" /></div>
        <div><label className="block text-sm font-medium mb-2">Mother's Weekly Pay</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={pay1} onChange={(e) => setPay1(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Mother's Weekly Pay" /></div></div>
        <div><label className="block text-sm font-medium mb-2">Partner's Weekly Pay</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span><input type="text" inputMode="numeric" value={pay2} onChange={(e) => setPay2(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Partner's Weekly Pay" /></div></div>
      </div>
      <div className="max-w-sm"><label htmlFor="spl-due" className="block text-sm font-medium mb-2">Baby's due date (optional)</label><input id="spl-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /><p className="text-xs text-muted-foreground mt-1">For the right year's rate and earnings threshold (£{result.lel} a week{result.proposedLel ? ', proposed' : ''})</p></div>

      {ask ? <p className="text-sm text-muted-foreground" role="status">{ask}</p> : <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Total Statutory Pay (SMP + ShPP)</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.grandTotal)}</p>
          <p className="text-sm text-muted-foreground mt-1">{result.totalWeeksUsed} of 52 weeks used &middot; {result.paidWeeks} paid &middot; {result.unpaidWeeks} unpaid &middot; {result.remainingWeeks} unused</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Mother's Pay</p><p className="text-lg font-bold">{formatCurrency(result.motherTotal)}</p><p className="text-xs text-muted-foreground">{result.mWeeks} weeks &middot; {result.motherPaidWeeks} paid</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Partner's Pay</p><p className="text-lg font-bold">{formatCurrency(result.partnerTotal)}</p><p className="text-xs text-muted-foreground">{result.pWeeks} weeks &middot; {result.partnerPaidWeeks} paid</p></div>
        </div>
        <p className="text-sm text-muted-foreground">These figures assume each parent has been with the same employer for at least 26 weeks by the end of the 15th week before the due date. A parent who started the job later, or who is self-employed, gets no SMP or ShPP, though the mother may get Maternity Allowance.</p>
        {(result.partnerCapped || !result.motherEligible || (result.pWeeks > 0 && !result.partnerEligible)) && (
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            {result.partnerCapped && <p>The partner's leave has been cut to {result.pWeeks} weeks, because the two of you cannot take more than 52 weeks in total.</p>}
            {!result.motherEligible && <p>The mother's average pay is below £{result.lel} a week, so she gets no Statutory Maternity Pay. She may qualify for Maternity Allowance instead, which this calculator does not include. The partner's ShPP shown assumes she gets Maternity Allowance and ends it early: without SMP or Maternity Allowance there is no ShPP for either parent.</p>}
            {result.pWeeks > 0 && !result.partnerEligible && <p>The partner's average pay is below £{result.lel} a week, so their leave is unpaid (no ShPP).</p>}
          </div>
        )}
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          <p>Up to 52 weeks of leave and 39 weeks of statutory pay in total. The first 2 weeks after birth are compulsory maternity leave, so up to 50 weeks of leave and 37 weeks of ShPP can be shared. Only the mother's first 6 weeks of SMP are paid at 90% of earnings; after that, and for all ShPP, the rate is {formatCurrency(RATE_2026)} a week in 2026/27, or 90% of earnings if lower.</p>
          {result.dueOk ? (
            <p>
              Dates assume the mother's leave starts on the due date and the partner's follows hers.
              {result.proposedWeeks > 0 ? ` ${result.proposedWeeks} flat-rate week${result.proposedWeeks === 1 ? ' falls' : 's fall'} after the April 2027 uprating and use${result.proposedWeeks === 1 ? 's' : ''} the proposed ${formatCurrency(RATE_2027)}; the exact day of that change is not yet set.` : ' No flat-rate week falls after the April 2027 uprating.'}
              {result.lel < LOWER_EARNINGS_LIMIT && ` The earnings threshold is £${result.lel} a week, not £${LOWER_EARNINGS_LIMIT}, because the 15th week before the due week ended before 6 April 2026.`}
              {result.proposedLel && ` The proposed £${LOWER_EARNINGS_LIMIT_2027} threshold applies because the baby is due in or after the week starting 18 July 2027.`}
            </p>
          ) : (
            <p>Figures use 2026/27 rates. Add the due date to pay weeks after the April 2027 uprating at the proposed {formatCurrency(RATE_2027)} and to use the right earnings threshold.</p>
          )}
          <p>The partner's 2 weeks of Paternity Leave and Pay are separate from this pool. In England, Scotland and Wales they can be taken before or after shared leave. In Northern Ireland they must come first.</p>
        </div>
      </div>}
    </div>
  )
}
