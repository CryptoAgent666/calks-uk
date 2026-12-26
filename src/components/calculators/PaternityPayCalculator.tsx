import { formatCurrency } from '@/utils'
import ShareRow, { useUrlParam } from '@/components/ShareRow'
import {
  AWE_SHARE,
  MAX_WEEKS,
  averageWeeklyEarnings,
  paternityDates,
  paternityPay,
  ratesForDue,
  SPP_RATE,
  SPP_RATE_2027,
  LOWER_EARNINGS_LIMIT,
  type PayBasis,
} from '@/data/paternity-pay'

const inputClass =
  'w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const fieldClass =
  'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const selectClass =
  'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

const num = (v: string) => parseFloat(v.replace(/[,£\s]/g, '')) || 0
const pick = <T extends string>(v: string, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback)
const isIso = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
const longDate = (iso: string) =>
  new Date(Date.parse(iso)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export default function PaternityPayCalculator() {
  const [pay, setPay] = useUrlParam('pay', '2500')
  const [basisRaw, setBasis] = useUrlParam('per', 'month')
  const [weeksRaw, setWeeks] = useUrlParam('weeks', '2')
  const [due, setDue] = useUrlParam('due', '')

  const basis = pick<PayBasis>(basisRaw, ['week', 'month', 'year'], 'month')
  const weeks = weeksRaw === '1' ? 1 : MAX_WEEKS
  const dueOk = isIso(due)
  const rates = dueOk ? ratesForDue(due) : { rate: SPP_RATE, lel: LOWER_EARNINGS_LIMIT, proposedRate: false, proposedLel: false }
  const dates = dueOk ? paternityDates(due) : null

  const amount = num(pay)
  const awe = averageWeeklyEarnings(amount, basis)
  const r = paternityPay(awe, weeks, rates.rate, rates.lel)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="spp-pay" className="block text-sm font-medium mb-2">Your usual gross pay</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
            <input id="spp-pay" type="text" inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} placeholder="2,500" className={inputClass} />
          </div>
          <p className="text-xs text-muted-foreground mt-1">Before tax, after any salary sacrifice; an average if it varies</p>
        </div>
        <div>
          <label htmlFor="spp-per" className="block text-sm font-medium mb-2">Paid per</label>
          <select id="spp-per" value={basis} onChange={(e) => setBasis(e.target.value)} className={selectClass}>
            <option value="week">Week</option>
            <option value="month">Month</option>
            <option value="year">Year</option>
          </select>
        </div>
        <div>
          <label htmlFor="spp-due" className="block text-sm font-medium mb-2">Baby's due date (optional)</label>
          <input id="spp-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className={fieldClass} />
          <p className="text-xs text-muted-foreground mt-1">For your deadlines and the right year's rate</p>
        </div>
        <div>
          <label htmlFor="spp-weeks" className="block text-sm font-medium mb-2">Weeks of paternity leave</label>
          <select id="spp-weeks" value={String(weeks)} onChange={(e) => setWeeks(e.target.value)} className={selectClass}>
            <option value="2">2 weeks</option>
            <option value="1">1 week</option>
          </select>
        </div>
      </div>

      {amount > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Statutory Paternity Pay for {r.weeks} week{r.weeks === 1 ? '' : 's'}</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(r.total)}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {r.eligible ? <>{formatCurrency(r.weekly)} a week before tax and NI{rates.proposedRate && ' (proposed 2027/28 rate)'}</> : 'No statutory pay: earnings under the threshold'}
            </p>
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Average weekly earnings{basis === 'month' ? ' (monthly pay x 12 / 52)' : basis === 'year' ? ' (yearly pay / 52)' : ''}</td><td className="text-right tabular-nums">{formatCurrency(awe)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">90% of average weekly earnings</td><td className="text-right tabular-nums">{formatCurrency(awe * AWE_SHARE)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Statutory weekly rate{rates.proposedRate && ' (proposed)'}</td><td className="text-right tabular-nums">{formatCurrency(rates.rate)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Paternity Pay a week (the lower of the two)</td><td className="text-right tabular-nums font-medium">{formatCurrency(r.weekly)}</td></tr>
              {r.eligible && <tr><td className="py-2 text-destructive">Drop in gross pay over {r.weeks} week{r.weeks === 1 ? '' : 's'}</td><td className="text-right tabular-nums text-destructive">{formatCurrency(r.totalDrop)}</td></tr>}
            </tbody>
          </table>

          {!r.eligible && (
            <p className="rounded-xl border border-orange-500/40 bg-orange-500/10 p-4 text-sm">
              Average weekly earnings below {formatCurrency(rates.lel)}{rates.proposedLel && ' (the proposed threshold for your due date)'} do not qualify for Statutory Paternity Pay. You can still take the leave, unpaid unless your employer pays more. Your employer must tell you why on form SPP1 within 28 days.
            </p>
          )}
          {r.ninetyPercentApplies && (
            <p className="text-sm text-muted-foreground">90% of your earnings ({formatCurrency(awe * AWE_SHARE)}) is below {formatCurrency(rates.rate)}, so you get the 90% figure.</p>
          )}

          {dates && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="text-left text-xs text-muted-foreground mb-2">Your dates (weeks run Sunday to Saturday)</caption>
                <tbody>
                  <tr className="border-b border-border/50"><td className="py-2">Qualifying week (15th week before the week the baby is due)</td><td className="text-right">{longDate(dates.qualifyingWeekStart)} to {longDate(dates.qualifyingWeekEnd)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-2">To get pay, you must have started with this employer by</td><td className="text-right">{longDate(dates.latestStartForPay)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-2">Tell your employer the due date by (if this has passed, tell them as soon as you can)</td><td className="text-right">{longDate(dates.noticeBy)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-2">Week the baby is due starts</td><td className="text-right">{longDate(dates.ewcStart)}</td></tr>
                  <tr className="border-b border-border/50"><td className="py-2">Leave must end by, in England, Scotland and Wales (if born on the due date)</td><td className="text-right">{longDate(dates.leaveEndsBy)}</td></tr>
                  <tr><td className="py-2">Leave must end by, in Northern Ireland</td><td className="text-right">{longDate(dates.leaveEndsByNI)}</td></tr>
                </tbody>
              </table>
            </div>
          )}

          {r.eligible && (
            <p className="rounded-xl border border-border p-4 text-sm">
              Your employer pays it through payroll and claims back {formatCurrency(r.employerReclaim)} (92%) from HMRC, or {formatCurrency(r.employerReclaimSmall)} (109%) if it qualifies for Small Employers' Relief.
            </p>
          )}

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            <p>Paternity leave is 1 or 2 weeks, taken together or as two separate weeks, any time from the birth until 52 weeks after it. The leave is a day-one right; the pay needs 26 weeks with your employer by the end of the qualifying week.</p>
            <p>Northern Ireland: the pay is the same, but the leave also needs 26 weeks with your employer, 2 weeks must be taken together, and they must end within 56 days of the birth.</p>
            {rates.proposedRate || rates.proposedLel ? (
              <p>Rates for your due date use the government's proposals for 2027/28: {formatCurrency(rates.rate)} a week{rates.proposedLel ? ` and a ${formatCurrency(rates.lel)} earnings threshold` : ''}. They are proposals until the uprating order is made.</p>
            ) : (
              <p>2026/27 rates: {formatCurrency(SPP_RATE)} a week or 90% of earnings if lower, with a {formatCurrency(LOWER_EARNINGS_LIMIT)} weekly earnings threshold{rates.lel < LOWER_EARNINGS_LIMIT ? ` (${formatCurrency(rates.lel)} for your due date, because the qualifying week was before 6 April 2026)` : ''}. Weeks taken after the April 2027 increase are expected to pay up to {formatCurrency(SPP_RATE_2027)}.</p>
            )}
          </div>
          <ShareRow params={{ pay, per: basis, weeks: String(weeks), due }} />
        </div>
      )}
    </div>
  )
}
