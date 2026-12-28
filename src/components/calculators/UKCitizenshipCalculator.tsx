import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Naturalisation fees from 8 April 2026, unchanged on the 8 October 2026 table (Home Office
// fees table) and residence rules (gov.uk).
// Standard route: 5 years in the UK, ILR held for 12 months, no more than 450 days outside the
// UK in those 5 years and 90 in the last 12 months.
// Married to a British citizen: 3 years in the UK, ILR held (no 12-month wait), no more than 270
// days outside the UK in those 3 years and 90 in the last 12 months.
// Both routes also need the Life in the UK test and English at B1 or above, and presence in the
// UK exactly 5 (or 3) years before the Home Office receives the application. The Home Office decides.
// Form AN guidance: an application received on 5 January 2022 needs presence on 6 January 2017.
// Only whole days away count. Up to 480 days (300 on the 3-year route) and 100 days in the last
// 12 months are normally overlooked when everything else is met (gov.uk, form AN guidance).
const CITIZENSHIP_FEE = 1_709
const CEREMONY_FEE = 130
const LIFE_IN_UK_TEST = 50
// English test fees are set by each approved SELT provider, so none is added to the total.
const MAX_ABSENCE_LAST_12M = 90
const OVERLOOKED_LAST_12M = 100
const DAY_MS = 1000 * 60 * 60 * 24

type Route = 'standard' | 'spouse'
// Above "overlooked" and up to "ceiling" days, the Home Office wants home, family and estate here and
// "lived" years of residence ("livedLong" when more than "longOver" days). Above it, likely refusal.
const ROUTES: Record<Route, { label: string; years: number; maxAbsence: number; overlooked: number; ceiling: number; lived: number; longOver: number; livedLong: number; ilrWaitMonths: number }> = {
  standard: { label: 'Standard (5 years, ILR 12 months)', years: 5, maxAbsence: 450, overlooked: 480, ceiling: 900, lived: 7, longOver: 730, livedLong: 8, ilrWaitMonths: 12 },
  spouse: { label: 'British spouse/civil partner (3 yrs)', years: 3, maxAbsence: 270, overlooked: 300, ceiling: 540, lived: 4, longOver: 450, livedLong: 5, ilrWaitMonths: 0 },
}

const longDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

// Reads 'YYYY-MM-DD' as a local calendar date (new Date('YYYY-MM-DD') is UTC midnight, which
// shows the day before in time zones west of UTC).
export function parseLocalDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

export interface CitizenshipInputs {
  route: Route
  startDate: string // first day living in the UK
  ilrDate: string
  absenceDays: number
  absenceLast12: number
  hasLifeInUK: boolean
  hasEnglish: boolean
  illegalEntry: boolean
  badRecord: boolean
}

export function calculate(i: CitizenshipInputs, today: Date = new Date()) {
  const { route, absenceDays, absenceLast12, hasLifeInUK, hasEnglish } = i
  const rules = ROUTES[route]
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  let eligibleDate = ''
  let presentOn = ''
  let heldBy = ''
  let daysUntil = 0
  let waitOver = false

  const ilr = parseLocalDate(i.ilrDate)
  const start = parseLocalDate(i.startDate)
  const ready = !!ilr && !!start
  if (ilr && start) {
    const ilrRule = new Date(ilr.getFullYear(), ilr.getMonth() + rules.ilrWaitMonths, ilr.getDate())
    const homeRule = new Date(start.getFullYear() + rules.years, start.getMonth(), start.getDate() - 1)
    const eligDate = homeRule > ilrRule ? homeRule : ilrRule
    heldBy = homeRule > ilrRule ? `${rules.years} years of living in the UK` : rules.ilrWaitMonths ? '12 months of ILR or settled status' : 'the date of your ILR or settled status'
    waitOver = todayStart >= eligDate
    eligibleDate = longDate(eligDate)
    daysUntil = Math.max(0, Math.round((eligDate.getTime() - todayStart.getTime()) / DAY_MS))
    // The day the Home Office checks: the day after the application, back 5 (or 3) years
    const applyOn = waitOver ? todayStart : eligDate
    const next = new Date(applyOn.getFullYear(), applyOn.getMonth(), applyOn.getDate() + 1)
    presentOn = longDate(new Date(next.getFullYear() - rules.years, next.getMonth(), next.getDate()))
  }

  const absenceOk = absenceDays <= rules.maxAbsence && absenceLast12 <= MAX_ABSENCE_LAST_12M
  const absenceOverlooked = !absenceOk && absenceDays <= rules.overlooked && absenceLast12 <= OVERLOOKED_LAST_12M
  const characterRisk = i.illegalEntry || i.badRecord
  const blockers: string[] = []
  const rooted = 'the Home Office overlooks only if your home, family and much of your property are here'
  if (absenceDays > rules.ceiling) blockers.push(`you were away for more than ${rules.ceiling} days, so the application is likely to fail and the fee is not fully refunded`)
  else if (absenceDays > rules.overlooked) blockers.push(`you were away for more than ${rules.overlooked} days, which ${rooted} and you have lived in the UK for at least ${absenceDays > rules.longOver ? rules.livedLong : rules.lived} years`)
  else if (absenceLast12 > OVERLOOKED_LAST_12M) blockers.push(`you were away for more than ${OVERLOOKED_LAST_12M} days in the last 12 months, which ${rooted}`)
  if (!hasLifeInUK) blockers.push('you need to pass the Life in the UK test')
  if (!hasEnglish) blockers.push('you need to meet the English requirement (B1 or above)')
  const eligible = ready && waitOver && blockers.length === 0 && !characterRisk
  const totalCost = CITIZENSHIP_FEE + CEREMONY_FEE + (hasLifeInUK ? 0 : LIFE_IN_UK_TEST)

  return { ready, eligible, waitOver, eligibleDate, presentOn, heldBy, daysUntil, totalCost, absenceOk, absenceOverlooked, characterRisk, blockers, rules }
}

export default function UKCitizenshipCalculator() {
  const [route, setRoute] = useState<Route>('standard')
  const [startDate, setStartDate] = useState('')
  const [ilrDate, setIlrDate] = useState('')
  const [absence, setAbsence] = useState('30')
  const [absence12, setAbsence12] = useState('10')
  const [lifeInUK, setLifeInUK] = useState(true)
  const [english, setEnglish] = useState(true)
  const [illegalEntry, setIllegalEntry] = useState(false)
  const [badRecord, setBadRecord] = useState(false)

  const a = parseInt(absence) || 0
  const a12 = parseInt(absence12) || 0
  const daysMissing = absence.trim() === '' || absence12.trim() === '' // blank is not 0 days away
  const result = useMemo(() => calculate({ route, startDate, ilrDate, absenceDays: a, absenceLast12: a12, hasLifeInUK: lifeInUK, hasEnglish: english, illegalEntry, badRecord }),
    [route, startDate, ilrDate, a, a12, lifeInUK, english, illegalEntry, badRecord])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Route</label><select value={route} onChange={(e) => setRoute(e.target.value as Route)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Route">{Object.entries(ROUTES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <div><label htmlFor="cit-start" className="block text-sm font-medium mb-2">Date you started living in the UK</label><input id="cit-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        <div><label htmlFor="cit-ilr" className="block text-sm font-medium mb-2">ILR or settled status granted</label><input id="cit-ilr" type="date" value={ilrDate} onChange={(e) => setIlrDate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        <div><label className="block text-sm font-medium mb-2">Days Absent (last {result.rules.years} years)</label><input type="number" min="0" max="1825" value={absence} onChange={(e) => setAbsence(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Days Absent in Qualifying Period" /><p className="text-xs text-muted-foreground mt-1">Max {result.rules.maxAbsence} whole days in {result.rules.years} years. Leave out the days you left and came back.</p></div>
        <div><label className="block text-sm font-medium mb-2">Days Absent (last 12 months)</label><input type="number" min="0" max="366" value={absence12} onChange={(e) => setAbsence12(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Days Absent in Last 12 Months" /><p className="text-xs text-muted-foreground mt-1">Max {MAX_ABSENCE_LAST_12M} days</p></div>
      </div>
      <div className="space-y-3">
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={lifeInUK} onChange={(e) => setLifeInUK(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Passed the Life in the UK test (or exempt, for example 65 or over)</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={english} onChange={(e) => setEnglish(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">English at B1 or above proved (or exempt)</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={illegalEntry} onChange={(e) => setIllegalEntry(e.target.checked)} className="h-5 w-5 shrink-0 rounded border-border" /><span className="text-sm">I once entered the UK illegally, or came by small boat or hidden in a vehicle without the visa or ETA I needed</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={badRecord} onChange={(e) => setBadRecord(e.target.checked)} className="h-5 w-5 shrink-0 rounded border-border" /><span className="text-sm">I have a conviction, unpaid tax or NHS debt, illegal work or a past false statement to declare</span></label>
      </div>

      {!result.ready && <p className="rounded-2xl bg-muted/50 p-6 text-center text-sm text-muted-foreground">Enter both dates to see the earliest day you can apply. Holding ILR for a year is not enough by itself: you also need {result.rules.years} years of living in the UK.</p>}
      {result.ready && (
        <div className="space-y-4 animate-fade-in-up">
          <div data-result-main className={`rounded-2xl p-6 text-center ${result.eligible && !daysMissing ? 'bg-green-100 dark:bg-green-950' : 'bg-primary/10'}`}>
            {result.characterRisk ? (
              <><p className="text-lg font-bold text-primary">Get legal advice before you pay</p><p className="text-sm text-muted-foreground mt-1">{illegalEntry ? 'The Home Office normally refuses citizenship after illegal entry, however long ago it was. There are exceptions, for example for people who were trafficked.' : 'The Home Office weighs this under its good character rules and may refuse.'} The waiting time {result.waitOver ? 'has been over since' : 'ends on'} {result.eligibleDate}.{daysMissing && ' Enter your days absent to check them against the limits.'}</p></>
            ) : daysMissing ? (
              <><p className="text-lg font-bold text-primary">Enter your days absent</p><p className="text-sm text-muted-foreground mt-1">Fill in both day counts, or 0 if you were not away. The waiting time {result.waitOver ? 'has been over since' : 'ends on'} {result.eligibleDate}.</p></>
            ) : result.eligible ? (
              <><p className="text-lg font-bold text-green-800 dark:text-green-400">You meet the time rules checked here</p><p className="text-sm text-muted-foreground mt-1">Since {result.eligibleDate}. The Home Office decides.</p></>
            ) : result.waitOver ? (
              <><p className="text-lg font-bold text-primary">Not ready yet</p><p className="text-sm text-muted-foreground mt-1">The waiting time is over, but {result.blockers.join(', and ')}.</p></>
            ) : (
              <><p className="text-sm text-muted-foreground">Earliest date to apply</p><p className="text-2xl font-bold text-primary mt-1">{result.eligibleDate}</p><p className="text-sm text-muted-foreground mt-1">{result.daysUntil} days to go, set by {result.heldBy}.</p>{result.blockers.length > 0 && <p className="text-sm text-muted-foreground mt-1">Also, {result.blockers.join(', and ')}.</p>}</>
            )}
          </div>
          <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">If you apply {result.waitOver ? 'today' : 'on that date'}, you must have been in the UK on {result.presentOn}. Pick a later day if you were abroad. The {formatCurrency(CITIZENSHIP_FEE)} fee is not refunded if the Home Office refuses.</p>

          <div className="rounded-2xl bg-muted/50 p-6 text-center">
            <p className="text-sm text-muted-foreground">Total Cost</p>
            <p className="text-3xl font-bold mt-1">{formatCurrency(result.totalCost)}</p>
            {!english && <p className="text-sm text-muted-foreground mt-1">plus the English test fee, set by the test provider</p>}
          </div>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-border/50"><td className="py-2">Citizenship Application</td><td className="text-right tabular-nums">{formatCurrency(CITIZENSHIP_FEE)}</td></tr>
              <tr className="border-b border-border/50"><td className="py-2">Citizenship Ceremony</td><td className="text-right tabular-nums">{formatCurrency(CEREMONY_FEE)}</td></tr>
              {!lifeInUK && <tr className="border-b border-border/50"><td className="py-2">Life in the UK Test</td><td className="text-right tabular-nums">{formatCurrency(LIFE_IN_UK_TEST)}</td></tr>}
              {!english && <tr className="border-b border-border/50"><td className="py-2">English Test (B1, approved SELT)</td><td className="text-right">set by provider</td></tr>}
            </tbody>
          </table>

          {!daysMissing && <div className={`rounded-xl p-3 text-center text-sm ${result.absenceOk ? 'bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400' : 'bg-destructive/10 text-destructive'}`}>
            Absence: {a} / {result.rules.maxAbsence} days in {result.rules.years} years, {a12} / {MAX_ABSENCE_LAST_12M} in the last 12 months {result.absenceOk ? '(within limits)' : result.absenceOverlooked ? '(just over, but normally overlooked if you meet every other rule)' : '(over a limit)'}
          </div>}
          <p className="text-xs text-muted-foreground">This calculator does not check breaks in your right to be here, whether your ILR has lapsed through more than 2 years away (5 for EU settled status, 4 for Swiss citizens), or your plans to stay. The Home Office decides every case.</p>
        </div>
      )}
    </div>
  )
}
