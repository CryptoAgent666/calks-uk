import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// SMP 2026/27
const SMP_RATE = 194.32 // per week (statutory rate)
const SMP_HIGHER_WEEKS = 6
const SMP_LOWER_WEEKS = 33
const SMP_HIGHER_RATE = 0.90 // 90% of average weekly earnings
const SMP_LEL = 129 // Lower Earnings Limit 2026/27: AWE below this means no SMP
// Proposed 2027/28 figures (DWP proposed benefit and pension rates 2027 to 2028, 11 Nov 2026),
// shown as a note only: SMP weeks starting after the April 2027 change are paid at the new
// rate, and the £133 limit applies where the expected week of childbirth starts on or after
// Sunday 18 July 2027 (LEL in force immediately before the 14th week before that week).
const SMP_RATE_2027 = 201.11
const SMP_LEL_2027 = 133
// Maternity Allowance 2026/27 (employed or recently stopped work): lower of the standard
// rate or 90% of AWE for up to 39 weeks. The employed test is 26 of the 66 weeks before
// the due week, earning at least £30 a week in any 13 of them.
const MA_RATE = 194.32
const MA_WEEKS = 39
const MA_MIN_WEEKLY_EARNINGS = 30

function maternityAllowance(weeklyPay: number) {
  if (weeklyPay < MA_MIN_WEEKLY_EARNINGS) return { maWeekly: 0, maTotal: 0 }
  const maWeekly = Math.round(Math.min(MA_RATE, weeklyPay * SMP_HIGHER_RATE) * 100) / 100
  return { maWeekly, maTotal: Math.round(maWeekly * MA_WEEKS * 100) / 100 }
}

// Self-employed: £27 a week with no Class 2 contributions in the 66 weeks, the standard rate with 13 or more
const MA_LOWEST = 27

type Job = 'long' | 'short' | 'self'
const JOBS: [Job, string][] = [['long', '26 weeks or more'], ['short', 'Under 26 weeks'], ['self', 'Self-employed']]

function calculate(weeklyPay: number, longEnough = true) {
  const eligible = longEnough && weeklyPay >= SMP_LEL
  if (!eligible) {
    return {
      eligible, weeklyPay, higherWeeklyRate: 0, lowerWeeklyRate: 0,
      first6Weeks: 0, next33Weeks: 0, totalSMP: 0,
      unpaidWeeks: 13, totalWeeksLeave: 52,
      ...maternityAllowance(weeklyPay),
    }
  }
  const higherWeeklyRate = weeklyPay * SMP_HIGHER_RATE
  const actualLowerRate = Math.min(weeklyPay * SMP_HIGHER_RATE, SMP_RATE) // 90% of AWE or SMP rate, whichever is lower

  const first6Weeks = higherWeeklyRate * SMP_HIGHER_WEEKS
  const next33Weeks = actualLowerRate * SMP_LOWER_WEEKS
  const totalSMP = first6Weeks + next33Weeks

  return {
    eligible, weeklyPay, higherWeeklyRate, lowerWeeklyRate: actualLowerRate,
    first6Weeks, next33Weeks, totalSMP,
    unpaidWeeks: 13, // 13 weeks unpaid
    totalWeeksLeave: 52,
    maWeekly: 0, maTotal: 0,
  }
}

export default function MaternityPayCalculator() {
  const [weeklyPay, setWeeklyPay] = useState('600')
  const [job, setJob] = useState<Job>('long')

  const typed = parseFloat(weeklyPay.replace(/[£,\s]/g, '')) || 0
  const w = job === 'self' ? 0 : typed // earnings do not set the self-employed rate
  const result = useMemo(() => calculate(w, job === 'long'), [w, job])

  return (
    <div className="space-y-6">
      <div>
        <p className="block text-sm font-medium mb-2">Time with your employer by the 15th week before your due week</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {JOBS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={job === value} onClick={() => setJob(value)} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${job === value ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{label}</button>
          ))}
        </div>
      </div>
      {job === 'self' && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Maternity Allowance, self-employed ({MA_WEEKS} weeks)</p>
            <p className="text-3xl font-bold text-primary mt-1">Up to {formatCurrency(MA_RATE * MA_WEEKS)}</p>
            <p className="text-sm text-muted-foreground mt-1">{formatCurrency(MA_RATE)}/week if Class 2 National Insurance was paid, or counts as paid, for at least 13 of the 66 weeks before your due week. With none it is {formatCurrency(MA_LOWEST)}/week, {formatCurrency(MA_LOWEST * MA_WEEKS)} in all.</p>
          </div>
          <p className="text-sm text-muted-foreground">You must have been registered as self-employed for at least 26 of those 66 weeks. Class 2 counts as paid, at no cost, for a tax year in which your profits were £7,105 or more (£6,845 in 2025/26), but only once that year has ended. For other weeks you can pay it: £3.65 a week in 2026/27. HMRC refunds it if the year later counts as paid. After you claim, HMRC tells you how many weeks to pay for to get the full rate. Pay from a job in those 66 weeks counts too.</p>
          <p className="text-sm text-muted-foreground">Claim no later than 3 months after the date you want it to start. From April 2027 the full rate is due to rise to {formatCurrency(SMP_RATE_2027)} a week (proposed).</p>
        </div>
      )}
      {job !== 'self' && <div>
        <label className="block text-sm font-medium mb-2">Average Weekly Earnings (gross)</label>
        <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">£</span>
          <input type="text" inputMode="numeric" value={weeklyPay} onChange={(e) => setWeeklyPay(e.target.value)} placeholder="600" className="w-full rounded-xl border border-input bg-background px-8 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Average Weekly Earnings (gross)" /></div>
        <p className="text-xs text-muted-foreground mt-1">{job === 'short'
          ? 'For Maternity Allowance, use your average over the 13 weeks in which you earned most, out of the 66 weeks before your due week. Count every job you had in that time'
          : 'Your average over about 8 weeks, up to the last payday on or before the Saturday of the 15th week before your due week. Paid monthly: add the last 2 months’ pay up to then, divide by 2, multiply by 12 and divide by 52'}</p>
      </div>}

      {w > 0 && !result.eligible && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-orange-100 dark:bg-orange-950 p-6 text-center">
            <p className="text-lg font-bold text-orange-800 dark:text-orange-300">Not eligible for SMP</p>
            <p className="text-sm text-orange-700 dark:text-orange-400 mt-1">{job === 'short' ? 'SMP needs at least 26 weeks with the same employer, running into the 15th week before your due week, so it is £0.' : `Average weekly earnings of ${formatCurrency(w)} are below the ${formatCurrency(SMP_LEL)} Lower Earnings Limit, so Statutory Maternity Pay is £0.`} You may get Maternity Allowance instead.</p>
          </div>
          {result.maTotal > 0 ? (
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-sm text-muted-foreground">Estimated Maternity Allowance ({MA_WEEKS} weeks)</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(result.maTotal)}</p>
              <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.maWeekly)}/week: the lower of {formatCurrency(MA_RATE)} or 90% of your average weekly earnings</p>
            </div>
          ) : (
            <div className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">Maternity Allowance for employees needs earnings of at least {formatCurrency(MA_MIN_WEEKLY_EARNINGS)} a week in 13 of the 66 weeks before the due week. Check gov.uk/maternity-allowance for the self-employed and other routes.</div>
          )}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p>To get Maternity Allowance you must have been employed or self-employed for at least 26 of the 66 weeks before the week your baby is due, earning at least £30 a week in any 13 of those weeks. It is based on the 13 weeks in which you earned most, so you may get more than this if you earned more earlier in the 66 weeks. Claim on form MA1 no later than 3 months after the date you want it to start, or you can lose money.</p>
            <p className="mt-2">From April 2027 (proposed) the Maternity Allowance and SMP standard rate rises to {formatCurrency(SMP_RATE_2027)} a week, and the SMP earnings threshold to {formatCurrency(SMP_LEL_2027)} a week for babies due in or after the week starting 18 July 2027.</p>
          </div>
        </div>
      )}

      {w > 0 && result.eligible && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Total Statutory Maternity Pay (39 weeks)</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalSMP)}</p>
          </div>

          <table className="w-full text-sm">
            <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Period</th><th className="text-right py-2 font-medium text-muted-foreground">Weekly</th><th className="text-right py-2 font-medium text-muted-foreground">Total</th></tr></thead>
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2.5">Weeks 1-6 (90% of pay)</td><td className="text-right tabular-nums">{formatCurrency(result.higherWeeklyRate)}</td><td className="text-right tabular-nums font-medium">{formatCurrency(result.first6Weeks)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2.5">Weeks 7-39 (statutory or 90%)</td><td className="text-right tabular-nums">{formatCurrency(result.lowerWeeklyRate)}</td><td className="text-right tabular-nums font-medium">{formatCurrency(result.next33Weeks)}</td></tr>
              <tr className="border-b border-border/50 text-muted-foreground"><td className="py-2.5">Weeks 40-52 (unpaid)</td><td className="text-right tabular-nums">£0.00</td><td className="text-right tabular-nums">£0.00</td></tr>
              <tr className="font-semibold"><td className="py-2.5">Total SMP</td><td className="text-right"></td><td className="text-right tabular-nums text-primary">{formatCurrency(result.totalSMP)}</td></tr>
            </tbody>
          </table>

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Key facts:</p>
            <p>SMP is paid for up to 39 weeks if you have worked for the employer for at least 26 weeks by the 15th week before your due week and earn at least {formatCurrency(SMP_LEL)} a week on average.</p>
            <p>First 6 weeks: 90% of your average weekly earnings.</p>
            <p>Remaining 33 weeks: £{SMP_RATE}/week or 90% of AWE (whichever is lower).</p>
            <p>You can take up to 52 weeks maternity leave (last 13 weeks unpaid).</p>
            <p>From April 2027 (proposed): SMP weeks starting after the change are paid at {formatCurrency(SMP_RATE_2027)}/week, and the earnings threshold rises to {formatCurrency(SMP_LEL_2027)}/week if your baby is due in or after the week starting 18 July 2027. The figures above use 2026/27 rates.</p>
          </div>
        </div>
      )}
    </div>
  )
}
