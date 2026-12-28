import { formatCurrency } from '@/utils'
import ShareRow, { useUrlParam } from '@/components/ShareRow'
import {
  ACCRUAL_RATE,
  BANK_HOLIDAYS,
  MAX_DAYS,
  STATUTORY_WEEKS,
  irregularAccrual,
  leaveYearShare,
  leaverBalance,
  niIrregularEntitlement,
  regularEntitlement,
  rolledUpHolidayPay,
  starterByMonths,
  starterEntitlement,
} from '@/data/holiday-entitlement'

const fieldClass =
  'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const selectClass =
  'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

type Mode = 'regular' | 'irregular'
type Span = 'year' | 'start' | 'leave'
type Nation = keyof typeof BANK_HOLIDAYS
type Frequency = 'weekly' | 'fortnightly' | 'four-weekly' | 'monthly'
const PERIODS: Record<Frequency, { n: number; label: string }> = {
  weekly: { n: 52, label: 'week' },
  fortnightly: { n: 26, label: 'fortnight' },
  'four-weekly': { n: 13, label: 'four weeks' },
  monthly: { n: 12, label: 'month' },
}

const num = (v: string) => parseFloat(v.replace(/[,£\s]/g, '')) || 0
const pick = <T extends string>(v: string, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback)
const isIso = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
const fmt = (n: number, dp = 1) => (Math.round(n * 10 ** dp) / 10 ** dp).toLocaleString('en-GB', { maximumFractionDigits: dp })
const longDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

function NumberField({ id, label, value, onChange, hint, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; hint?: string; placeholder?: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-2">{label}</label>
      <input id={id} type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={fieldClass} />
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  )
}

export default function HolidayEntitlementCalculator() {
  const [modeRaw, setMode] = useUrlParam('mode', 'regular')
  const [days, setDays] = useUrlParam('days', '5')
  const [hours, setHours] = useUrlParam('hours', '37.5')
  const [contract, setContract] = useUrlParam('contract', '')
  const [spanRaw, setSpan] = useUrlParam('span', 'year')
  const [yearStart, setYearStart] = useUrlParam('leaveyear', '2026-01-01')
  const [date, setDate] = useUrlParam('date', '2026-07-01')
  const [joined, setJoined] = useUrlParam('joined', '')
  const [taken, setTaken] = useUrlParam('taken', '')
  const [dayPay, setDayPay] = useUrlParam('daypay', '')
  const [nationRaw, setNation] = useUrlParam('nation', 'england-wales')
  const [freqRaw, setFreq] = useUrlParam('freq', 'weekly')
  const [periodHours, setPeriodHours] = useUrlParam('phours', '30')
  const [periods, setPeriods] = useUrlParam('periods', '52')
  const [dayHours, setDayHours] = useUrlParam('dayhours', '7.5')
  const [periodPay, setPeriodPay] = useUrlParam('ppay', '')

  const mode = pick<Mode>(modeRaw, ['regular', 'irregular'], 'regular')
  const span = pick<Span>(spanRaw, ['year', 'start', 'leave'], 'year')
  const nation = pick<Nation>(nationRaw, Object.keys(BANK_HOLIDAYS) as Nation[], 'england-wales')
  const freq = pick<Frequency>(freqRaw, Object.keys(PERIODS) as Frequency[], 'weekly')
  const bh = BANK_HOLIDAYS[nation]

  // Regular pattern
  const d = Math.min(7, Math.max(0, num(days)))
  const reg = regularEntitlement(d, num(hours))
  // Holiday in the contract counts only where it beats the statutory minimum
  const contractDays = Math.min(366, Math.max(0, num(contract)))
  const useContract = contractDays > reg.days + 0.005 // 3 x 5.6 is 16.799999999999997
  const fullYear = useContract ? contractDays : reg.days
  const datesOk = isIso(yearStart) && isIso(date)
  const joinedOk = span === 'leave' && isIso(joined)
  const joinedLate = joinedOk && datesOk && joined > date
  const share = span !== 'year' && datesOk && !joinedLate ? leaveYearShare(yearStart, date, span, joinedOk ? joined : '') : null
  const joinedInYear = joinedOk && share !== null && Date.parse(joined) > share.from.getTime()
  const starter = share && span === 'start' ? starterEntitlement(fullYear, share.share) : null
  const leaver = share && span === 'leave' ? leaverBalance(fullYear, share.share, num(taken)) : null
  const shownDays = joinedLate ? 0 : starter ? starter.days : leaver ? leaver.balance : fullYear
  const heroLabel = joinedLate ? 'Check the dates' : starter ? 'Holiday for the rest of this leave year' : leaver ? (leaver.balance >= 0 ? 'Holiday owed when you leave' : 'Holiday taken beyond what you built up') : useContract ? 'Holiday a year in your contract' : 'Statutory holiday a year'

  const byMonths = starter ? starterByMonths(fullYear, yearStart, date) : null

  // Irregular hours / part-year
  const per = PERIODS[freq]
  const irr = irregularAccrual(num(periodHours), Math.min(per.n, Math.max(0, num(periods))), num(dayHours))
  const rolled = rolledUpHolidayPay(num(periodPay))
  const isNI = nation === 'northern-ireland'
  const ni = niIrregularEntitlement(num(periodHours), 52 / per.n, num(dayHours))

  // The days set the legal minimum, which no contract can go below; from 28 days up the contract always wins
  const ask = mode === 'regular'
    ? days.trim() === '' && contractDays < MAX_DAYS ? 'Enter the days you work a week to see your holiday.' : ''
    : !isNI && (periodHours.trim() === '' || periods.trim() === '') ? 'Enter your hours and the number of pay periods to see your holiday.' : ''

  const changeFreq = (v: string) => {
    setFreq(v)
    const f = pick<Frequency>(v, Object.keys(PERIODS) as Frequency[], 'weekly')
    setPeriods(String(PERIODS[f].n))
  }

  return (
    <div className="space-y-6">
      <div>
        <p id="hol-mode-label" className="block text-sm font-medium mb-2">How do you work?</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="group" aria-labelledby="hol-mode-label">
          {([
            { v: 'regular' as Mode, l: 'Same days each week' },
            { v: 'irregular' as Mode, l: 'Irregular hours or part of the year' },
          ]).map((o) => (
            <button type="button" key={o.v} aria-pressed={mode === o.v} onClick={() => setMode(o.v)} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${mode === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{o.l}</button>
          ))}
        </div>
      </div>

      {mode === 'regular' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <NumberField id="hol-days" label="Days worked a week" value={days} onChange={setDays} placeholder="5" />
          <NumberField id="hol-hours" label="Hours worked a week" value={hours} onChange={setHours} placeholder="37.5" hint="Optional, to see the entitlement in hours" />
          <NumberField id="hol-contract" label="Days a year in your contract, if more" value={contract} onChange={setContract} placeholder="33" hint="Optional. Include bank holidays you get off with pay" />
          <div>
            <label htmlFor="hol-span" className="block text-sm font-medium mb-2">Which leave year?</label>
            <select id="hol-span" value={span} onChange={(e) => setSpan(e.target.value)} className={selectClass}>
              <option value="year">A full leave year</option>
              <option value="start">I started part way through</option>
              <option value="leave">I am leaving part way through</option>
            </select>
          </div>
          <div>
            <label htmlFor="hol-nation" className="block text-sm font-medium mb-2">Where you work</label>
            <select id="hol-nation" value={nation} onChange={(e) => setNation(e.target.value)} className={selectClass}>
              {(Object.keys(BANK_HOLIDAYS) as Nation[]).map((k) => <option key={k} value={k}>{BANK_HOLIDAYS[k].label}</option>)}
            </select>
          </div>
          {span !== 'year' && (
            <>
              <div>
                <label htmlFor="hol-yearstart" className="block text-sm font-medium mb-2">Leave year starts on</label>
                <input id="hol-yearstart" type="date" value={yearStart} onChange={(e) => setYearStart(e.target.value)} className={fieldClass} />
                <p className="text-xs text-muted-foreground mt-1">From your contract; if it says nothing, the day you started</p>
              </div>
              <div>
                <label htmlFor="hol-date" className="block text-sm font-medium mb-2">{span === 'start' ? 'Your start date' : 'Your last day of employment'}</label>
                <input id="hol-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={fieldClass} />
              </div>
            </>
          )}
          {span === 'leave' && (
            <>
              <div>
                <label htmlFor="hol-joined" className="block text-sm font-medium mb-2">Date you started, if in this leave year</label>
                <input id="hol-joined" type="date" value={joined} onChange={(e) => setJoined(e.target.value)} className={fieldClass} />
                <p className="text-xs text-muted-foreground mt-1">Leave blank if you started before the leave year began</p>
              </div>
              <NumberField id="hol-taken" label="Days already taken this leave year" value={taken} onChange={setTaken} placeholder="0" hint="Include bank holidays you were given off" />
              <NumberField id="hol-daypay" label="Pay for one day (optional)" value={dayPay} onChange={setDayPay} placeholder="120" hint="Gross, to value the days owed" />
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="hol-freq" className="block text-sm font-medium mb-2">You are paid</label>
            <select id="hol-freq" value={freq} onChange={(e) => changeFreq(e.target.value)} className={selectClass}>
              <option value="weekly">Weekly</option>
              <option value="fortnightly">Fortnightly</option>
              <option value="four-weekly">Every four weeks</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <NumberField id="hol-phours" label={`Hours worked in a ${per.label}`} value={periodHours} onChange={setPeriodHours} placeholder="30" hint="If it varies, an average" />
          {!isNI && <NumberField id="hol-periods" label="Pay periods you work in the leave year" value={periods} onChange={setPeriods} placeholder={String(per.n)} hint={`Up to ${per.n}; fewer for term-time or seasonal work`} />}
          <NumberField id="hol-dayhours" label="Length of a typical working day (hours)" value={dayHours} onChange={setDayHours} placeholder="7.5" hint="Turns hours into days and sets the 28-day cap" />
          {!isNI && <NumberField id="hol-ppay" label={`Pay for those hours in a ${per.label} (optional)`} value={periodPay} onChange={setPeriodPay} placeholder="400" hint="Gross, to show rolled-up holiday pay" />}
          <div>
            <label htmlFor="hol-nation2" className="block text-sm font-medium mb-2">Where you work</label>
            <select id="hol-nation2" value={nation} onChange={(e) => setNation(e.target.value)} className={selectClass}>
              {(Object.keys(BANK_HOLIDAYS) as Nation[]).map((k) => <option key={k} value={k}>{BANK_HOLIDAYS[k].label}</option>)}
            </select>
          </div>
        </div>
      )}

      {ask ? (
        <p className="text-sm text-muted-foreground" role="status">{ask}</p>
      ) : mode === 'regular' ? (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">{heroLabel}</p>
            <p className="text-3xl font-bold text-primary mt-1">{joinedLate ? 'n/a' : `${fmt(Math.abs(shownDays), 2)} days`}</p>
            {reg.hoursPerDay > 0 && !joinedLate && <p className="text-sm text-muted-foreground mt-1">{fmt(Math.abs(shownDays) * reg.hoursPerDay)} hours at {fmt(reg.hoursPerDay, 2)} hours a day</p>}
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            {days.trim() !== '' && <p>
              Full leave year: {fmt(d, 2)} days x {STATUTORY_WEEKS} weeks = {fmt(d * STATUTORY_WEEKS, 2)} days
              {reg.capped ? <>, capped at <span className="font-medium text-foreground">{MAX_DAYS} days</span>.</> : '.'}
            </p>}
            {useContract && reg.days > 0 && <p>That is the legal minimum. The figures here use the {fmt(contractDays, 2)} days in your contract, which can set its own rules for the {fmt(contractDays - reg.days, 2)} extra days when you start or leave.</p>}
            {contractDays > 0 && contractDays < reg.days - 0.005 && <p>Your contract cannot give less than the legal minimum, so the figures here use {fmt(reg.days, 2)} days.</p>}
            {span !== 'year' && !datesOk && <p className="text-orange-600">Enter both dates to work out the part year.</p>}
            {joinedLate && <p className="text-orange-600">The date you started is after your last day. Check the two dates.</p>}
            {starter && share && (
              <>
                <p>
                  Your leave year runs {longDate(share.from)} to {longDate(share.to)}. Starting on {longDate(new Date(Date.parse(date)))} leaves {share.counted} of its {share.yearDays} days: {fmt(fullYear, 2)} x {share.counted}/{share.yearDays} = <span className="font-medium text-foreground">{fmt(starter.days, 2)} days</span>.
                </p>
                <p>In your first year leave builds up at one twelfth of a year's entitlement on the first day of each month, and your employer only has to let you take what has built up so far. That rule rounds a fraction up to the next half day (28 / 12 = 2.33 becomes 2.5); rounded the same way, {fmt(starter.days, 2)} days is {fmt(starter.rounded, 1)}.</p>
                {byMonths && <p>The gov.uk calculator counts months instead, with the month you start as a full one: {byMonths.months} of 12 months is <span className="font-medium text-foreground">{fmt(byMonths.days, 1)} days</span>{useContract && reg.days > 0 && <> (gov.uk itself shows {fmt(starterByMonths(reg.days, yearStart, date).days, 1)}, because it counts the legal minimum only)</>}. gov.uk lets an employer count the first month either way, so ask which one yours uses.</p>}
              </>
            )}
            {leaver && share && (
              <>
                <p>
                  {joinedInYear ? `From ${longDate(new Date(Date.parse(joined)))} to` : 'By'} {longDate(new Date(Date.parse(date)))} you have worked {share.counted} of the {share.yearDays} days in the leave year, so you have built up {fmt(fullYear, 2)} x {share.counted}/{share.yearDays} = {fmt(leaver.accrued, 2)} days. Less {fmt(num(taken), 2)} taken leaves <span className="font-medium text-foreground">{fmt(leaver.balance, 2)} days</span>.
                </p>
                {leaver.balance > 0 && num(dayPay) > 0 && (
                  <p>Paid in your final pay at {formatCurrency(num(dayPay))} a day: <span className="font-medium text-foreground">{formatCurrency(leaver.balance * num(dayPay))}</span> before tax and NI.</p>
                )}
                {leaver.balance < 0 && (
                  <p className="text-orange-600">You have taken more than you built up. Your employer can only take the difference back out of your final pay if your contract or a written agreement allows it.</p>
                )}
              </>
            )}
            <p>
              The statutory minimum can include bank holidays. {bh.label} has {bh.y2026} in 2026 and {bh.y2027} in 2027{nation === 'scotland' ? ' (2026 includes the extra 15 June holiday)' : ''}. If your employer gives them on top, your contract says so.
            </p>
          </div>
        </div>
      ) : isNI ? (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Statutory holiday a year in Northern Ireland</p>
            <p className="text-3xl font-bold text-primary mt-1">{STATUTORY_WEEKS} weeks</p>
            {ni.hours > 0 && <p className="text-sm text-muted-foreground mt-1">About {fmt(ni.hours)} hours{ni.days > 0 && <>, or {fmt(ni.days)} days of {fmt(num(dayHours), 2)} hours</>}</p>}
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            {ni.hours > 0 && <p>{fmt(ni.weekHours)} hours in an average working week x {STATUTORY_WEEKS} weeks = {fmt(ni.weekHours * STATUTORY_WEEKS)} hours{ni.capped && <>, capped at {MAX_DAYS} days ({fmt(ni.hours)} hours at your day length)</>}.</p>}
            <p>The Great Britain rule of 12.07% of the hours you work does not apply in Northern Ireland. The regulations there give {STATUTORY_WEEKS} weeks a year, with no reduction for weeks you do not work, except in the leave year you join or leave.</p>
            <p>If your pay varies, a week of holiday is paid at your average weekly pay over the last 12 weeks in which you were paid; weeks without pay are skipped. An employer in Northern Ireland cannot add holiday pay to the hourly rate (rolled-up holiday pay).</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Holiday you build up each {per.label}</p>
            <p className="text-3xl font-bold text-primary mt-1">{irr.perPeriod} hour{irr.perPeriod === 1 ? '' : 's'}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {fmt(num(periodHours), 2)} x 12.07% = {fmt(irr.perPeriodExact, 3)}, rounded to the nearest hour
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-xs text-muted-foreground">Over the leave year, same hours each {per.label}</p>
              <p className="text-lg font-bold">{fmt(irr.year)} hours</p>
              {irr.days > 0 && <p className="text-xs text-muted-foreground">{fmt(irr.days)} days of {fmt(num(dayHours), 2)} hours</p>}
              {irr.exactYear > 0 && <p className="text-xs text-muted-foreground mt-1">About {fmt(num(dayHours) > 0 ? Math.min(irr.exactYear, irr.capHours) : irr.exactYear)} hours if they vary a lot</p>}
            </div>
            <div className="rounded-xl bg-muted/50 p-4 text-center">
              <p className="text-xs text-muted-foreground">Rolled-up holiday pay</p>
              <p className="text-lg font-bold">{num(periodPay) > 0 ? formatCurrency(rolled) : 'n/a'}</p>
              <p className="text-xs text-muted-foreground">{num(periodPay) > 0 ? `a ${per.label}, if your employer uses it` : 'enter your pay to see it'}</p>
            </div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            <p>
              {irr.perPeriod} hours x {Math.round(Math.min(per.n, Math.max(0, num(periods))))} pay periods = {fmt(irr.roundedYear)} hours.
              {irr.capped && <> That is over the cap of {MAX_DAYS} days ({fmt(irr.capHours)} hours at your day length), so the year stops at <span className="font-medium text-foreground">{fmt(irr.year)} hours</span>.</>}
              {' '}Without the rounding, 12.07% of the {fmt(irr.hoursWorked)} hours you work would be {fmt(irr.exactYear)} hours. If your hours change a lot from one pay period to the next, the rounding goes up in some and down in others, so the total is usually closer to that second figure.
            </p>
            <p>
              Leave builds up on the last day of each pay period and can be taken from the next one. Rolled-up holiday pay, if used, is {(ACCRUAL_RATE * 100).toFixed(2)}% of your pay for the period, paid at the same time and shown as a separate line on the payslip; you then take the time off unpaid.
            </p>
          </div>
        </div>
      )}
      {!ask && <ShareRow
        params={
          mode === 'regular'
            ? { mode, days, hours: hours.trim() || '0', contract, span, leaveyear: yearStart, date, joined, taken, daypay: dayPay, nation }
            : { mode, freq, phours: periodHours, periods, dayhours: dayHours.trim() || '0', ppay: periodPay, nation }
        }
      />}
    </div>
  )
}
