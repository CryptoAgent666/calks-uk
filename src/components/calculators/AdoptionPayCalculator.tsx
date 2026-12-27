import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import {
  SPP_RATE as SAP_RATE,
  SPP_RATE_2027 as SAP_RATE_2027,
  LOWER_EARNINGS_LIMIT,
  LOWER_EARNINGS_LIMIT_2027,
  addWeeksIso,
  averageWeeklyEarnings,
  statutoryRateForWeek,
  type PayBasis,
} from '@/data/paternity-pay'

// Statutory Adoption Pay mirrors SMP: 6 weeks at 90% of average weekly earnings (AWE), then 33 weeks
// at the statutory rate or 90% of AWE if lower. Adoption leave runs up to 52 weeks (the final 13 unpaid).
// SAP shares its rate and threshold with SPP and ShPP, so the date rules come from the paternity-pay
// module, as on the shared parental pay calculators: 2026/27 £194.32 and £129 (gov.uk); 2027/28 proposed
// £201.11 and £133 (DWP "Proposed benefit and pension rates 2027 to 2028", 11 Nov 2026). Each pay week is
// paid at the rate for the date it starts; weeks starting on or after 6 April 2027 get the proposed rate
// until the Up-rating Order 2027 sets the actual day. The threshold that counts is the one in force at the
// end of the matching week (SSCBA 1992 s.171ZL(2)(d)), so £133 would apply where the matching week (Sunday
// to Saturday) ends on or after 6 April 2027. The calculator has no matching date, so it tests £129 and
// warns when earnings fall between the two thresholds.
const HIGHER_WEEKS = 6
const PAID_WEEKS = 39
// Default leave start: a Wednesday, so no pay week starts between 4 and 6 April 2027 and the split
// holds for any early-April change day (the maternity page uses the same date)
const DEFAULT_START = '2027-01-06'

const isIso = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
const longDate = (iso: string) =>
  new Date(Date.parse(iso)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** The last day of a period of whole weeks that starts on `startIso`. */
const lastDay = (startIso: string, weeks: number) => new Date(Date.parse(addWeeksIso(startIso, weeks)) - 86_400_000).toISOString().slice(0, 10)

export function calculate(pay: number, startIso = '', basis: PayBasis = 'month') {
  if (pay <= 0) return null
  const awe = averageWeeklyEarnings(pay, basis)
  const dated = isIso(startIso)

  const higherWeekly = awe * 0.9
  const first6 = higherWeekly * HIGHER_WEEKS

  // Weeks 7 to 39, each at the lower of 90% of AWE and the statutory rate for the week it starts in
  let oldWeeks = 0
  let newWeeks = 0
  let firstNewWeek = 0
  for (let n = HIGHER_WEEKS + 1; n <= PAID_WEEKS; n++) {
    const proposed = dated ? statutoryRateForWeek(addWeeksIso(startIso, n - 1)).proposed : false
    if (proposed) {
      newWeeks++
      if (!firstNewWeek) firstNewWeek = n
    } else oldWeeks++
  }
  const oldWeekly = Math.min(higherWeekly, SAP_RATE)
  const newWeekly = Math.min(higherWeekly, SAP_RATE_2027)
  const oldTotal = oldWeekly * oldWeeks
  const newTotal = newWeekly * newWeeks
  const total = first6 + oldTotal + newTotal

  return {
    awe, higherWeekly, first6, oldWeeks, newWeeks, oldWeekly, newWeekly, oldTotal, newTotal, total, dated,
    lowerStart: dated ? addWeeksIso(startIso, HIGHER_WEEKS) : null,
    newStart: dated && firstNewWeek ? addWeeksIso(startIso, firstNewWeek - 1) : null,
    firstNewWeek,
    belowLEL: awe < LOWER_EARNINGS_LIMIT,
    betweenThresholds: awe >= LOWER_EARNINGS_LIMIT && awe < LOWER_EARNINGS_LIMIT_2027,
  }
}

export default function AdoptionPayCalculator() {
  const [pay, setPay] = useState('2,600')
  const [basis, setBasis] = useState<PayBasis>('month')
  const [start, setStart] = useState(DEFAULT_START)
  const [excluded, setExcluded] = useState(false)

  const p = parseFloat(pay.replace(/[£,\s]/g, '')) || 0
  const result = useMemo(() => calculate(p, start, basis), [p, start, basis])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="sap-pay" className="block text-sm font-medium mb-2">Gross pay</label>
          <div className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input id="sap-pay" type="text" inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Gross pay" />
          </div>
          <select value={basis} onChange={(e) => setBasis(e.target.value as PayBasis)} aria-label="Pay is per" className="rounded-xl border border-input bg-background px-3 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="week">a week</option>
            <option value="month">a month</option>
            <option value="year">a year</option>
          </select>
          </div>
          <p className="text-xs text-muted-foreground mt-1">Average pay in the 8 weeks before the matching week</p>
        </div>
        <div>
          <label htmlFor="sap-start" className="block text-sm font-medium mb-2">Adoption leave start date</label>
          <input id="sap-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Adoption leave start date" />
          <p className="text-xs text-muted-foreground mt-1">Up to 14 days before the child comes to live with you. Sets the rate for each pay week.</p>
        </div>
      </div>
      <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={excluded} onChange={(e) => setExcluded(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">I am adopting a stepchild or family member, adopting privately, or becoming a special guardian or kinship carer</span></label>

      {excluded && (
        <div className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
          These arrangements do not qualify for Statutory Adoption Leave or Pay, whatever your earnings. You may get support from your local council instead.
        </div>
      )}

      {!excluded && result && result.belowLEL && (
        <div className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
          Average weekly earnings of {formatCurrency(result.awe)} are below the £{LOWER_EARNINGS_LIMIT} Lower Earnings Limit, so Statutory Adoption Pay is not due. You may be able to get help through Universal Credit instead.
        </div>
      )}

      {!excluded && result && !result.belowLEL && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Total Statutory Adoption Pay (39 weeks)</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.total)}</p>
            <p className="text-sm text-muted-foreground mt-1">before tax and National Insurance</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 font-medium text-muted-foreground">Period</th>
                  <th className="text-right py-2 font-medium text-muted-foreground">Weekly</th>
                  <th className="text-right py-2 font-medium text-muted-foreground">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border/50">
                  <td className="py-2.5">Weeks 1–6 (90% of earnings)</td>
                  <td className="text-right py-2.5 tabular-nums">{formatCurrency(result.higherWeekly)}</td>
                  <td className="text-right py-2.5 tabular-nums font-medium">{formatCurrency(result.first6)}</td>
                </tr>
                {result.oldWeeks > 0 && (
                  <tr className="border-b border-border/50">
                    <td className="py-2.5">Weeks 7–{HIGHER_WEEKS + result.oldWeeks} ({formatCurrency(SAP_RATE)} or 90%)</td>
                    <td className="text-right py-2.5 tabular-nums">{formatCurrency(result.oldWeekly)}</td>
                    <td className="text-right py-2.5 tabular-nums font-medium">{formatCurrency(result.oldTotal)}</td>
                  </tr>
                )}
                {result.newWeeks > 0 && (
                  <tr className="border-b border-border/50">
                    <td className="py-2.5">Weeks {result.firstNewWeek}–{PAID_WEEKS} (proposed {formatCurrency(SAP_RATE_2027)} or 90%)</td>
                    <td className="text-right py-2.5 tabular-nums">{formatCurrency(result.newWeekly)}</td>
                    <td className="text-right py-2.5 tabular-nums font-medium">{formatCurrency(result.newTotal)}</td>
                  </tr>
                )}
                <tr>
                  <td className="py-2.5 text-muted-foreground">Weeks 40–52 (optional leave)</td>
                  <td className="text-right py-2.5 tabular-nums text-muted-foreground">Unpaid</td>
                  <td className="text-right py-2.5 tabular-nums text-muted-foreground">£0</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            {result.dated && result.lowerStart && (
              <p>
                Leave from {longDate(start)}: the statutory-rate weeks begin on {longDate(result.lowerStart)}, pay ends on {longDate(lastDay(start, PAID_WEEKS))} and the full 52 weeks of leave end on {longDate(lastDay(start, 52))}.
                {result.newWeeks === 0 && ' All of them fall before the April 2027 uprating.'}
                {result.oldWeeks > 0 && result.newWeeks > 0 && result.newStart && ` ${result.oldWeeks} week${result.oldWeeks === 1 ? '' : 's'} before the April 2027 uprating, then ${result.newWeeks} from ${longDate(result.newStart)} at the proposed 2027/28 rate.`}
                {result.oldWeeks === 0 && ' All of them fall after the April 2027 uprating, at the proposed 2027/28 rate.'}
                {result.newWeeks > 0 && ` The ${formatCurrency(SAP_RATE_2027)} rate is proposed, and the calculator assumes it applies to weeks starting on or after 6 April 2027; the Up-rating Order 2027 that sets the actual day has not been made yet.`}
              </p>
            )}
            <p>
              Tell your employer within 7 days of being matched, and give at least 28 days&apos; notice of when pay starts{result.dated ? `: ${longDate(addWeeksIso(start, -4))} for this start date` : ''}. If the child is placed less than 28 days after you are matched, the 28 days do not apply, so tell your employer as soon as you can. Overseas adoption and surrogacy have their own deadlines, listed below.
            </p>
            {!result.dated && <p>Figures use the 2026/27 rate of {formatCurrency(SAP_RATE)}. Add the leave start date to pay weeks after the April 2027 uprating at the proposed {formatCurrency(SAP_RATE_2027)}; the exact day of that change is not yet set.</p>}
            {result.betweenThresholds && <p className="text-orange-600">Your earnings clear the £{LOWER_EARNINGS_LIMIT} threshold but not the proposed £{LOWER_EARNINGS_LIMIT_2027}. If the week you are matched with the child ends on or after 6 April 2027, the higher threshold applies and no Statutory Adoption Pay would be due.</p>}
            <p>
              To qualify: 26 weeks with your employer by the matching week (UK adoptions) and average earnings at or above the
              Lower Earnings Limit in force at the end of the matching week: £{LOWER_EARNINGS_LIMIT} a week, or a proposed £{LOWER_EARNINGS_LIMIT_2027} if your matching week ends on or after 6 April 2027. Stepchild, family-member and private adoptions, special guardians and kinship carers do not qualify. Only one parent takes adoption leave — the other may qualify for{' '}
              <a href="/calculator/paternity-pay-calculator/" className="text-primary underline">paternity pay</a> or{' '}
              <a href="/calculator/shared-parental-pay-calculator/" className="text-primary underline">shared parental pay</a>.
              For overseas adoptions the 26 weeks count to when pay starts, and with a surrogate to the 15th week before the due date. Leave has no minimum service, so you can take it unpaid if you do not qualify for pay.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
