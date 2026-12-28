import { useState, useMemo } from 'react'

// Indefinite Leave to Remain, Immigration Rules as updated 10 December 2026, with the Skilled Worker changes in
// Statement of Changes HC 791 (laid 10 December 2026) for applications made on or after 27 January 2027.
// Skilled Worker: SW 21.1 is 5 years for applications before that date; from it, 10 years unless SW 23A.3 applies.
// SW 23A.3 rows: A care workers and B listed health and education jobs (both £25,000), C and D £50,271.
// SW 19.2(e): rows A, C, D and the part of B below RQF 6 get one 5-year application, within 28 days of completing
// the 5 years, or before the permission held on 27 January 2027 expires if the 5 years end during it.
// Other routes: HK 62.1, UKA 13.1, GT 11.1 and 11.2, INNF 18.1, SCU 15.1, MOR 14.1, E-ILRP.1.3, E-ILRPT.1.3, STP 3.1, LR 11.1.
// CR 3.1: no more than 180 days outside the UK in any 12-month period, on the routes Appendix Continuous Residence
// lists. It does not list Appendix FM or Appendix Settlement Protection.
const ILR_FEE = 3_226 // Home Office fee from 8 April 2026. None with refugee status or humanitarian protection.
const MAX_ABSENCE_12M = 180
const EARLY_APPLICATION_DAYS = 28
const NEW_RULES = new Date(2027, 0, 27)
const LAST_OLD_RULES_DAY = new Date(2027, 0, 26)

type Route = 'work' | 'bno' | 'gt3' | 'gt5' | 'innovator' | 'other5' | 'ancestry' | 'spouse' | 'parent' | 'refugee' | 'longres'
interface RouteInfo { name: string; yearsRequired: number; continuousResidenceAppendix: boolean; noFee?: boolean; startLabel: string; description: string }
const EARNED = 'The Home Office plans further changes for most routes under earned settlement. They are not in the rules yet and have no start date, so check gov.uk before you rely on a later date.'
const ROUTES: Record<Route, RouteInfo> = {
  work: { name: 'Skilled Worker or Health and Care', yearsRequired: 5, continuousResidenceAppendix: true, startLabel: 'Start Date on Qualifying Routes', description: 'If you apply by 26 January 2027, time on Global Talent, Innovator Founder, Scale-up and most Tier 1 routes counts together with Skilled Worker time. On the 5-year path after that, it counts only if you are paid £50,271 or more. Student, Graduate and dependant time does not count towards the 5 years. A partner who is your dependant needs 5 years in the UK as your partner, and can settle with you but not before you.' },
  bno: { name: 'Hong Kong BN(O)', yearsRequired: 5, continuousResidenceAppendix: true, startLabel: 'Start Date on Settlement Routes', description: '5 continuous years on routes that lead to settlement, with BN(O) as your latest permission. The government says BN(O) keeps its 5 years under earned settlement.' },
  gt3: { name: 'Global Talent (3 years)', yearsRequired: 3, continuousResidenceAppendix: true, startLabel: 'Start Date on Qualifying Routes', description: `For endorsement by the Royal Society, British Academy, Royal Academy of Engineering or UKRI, exceptional talent endorsement by Arts Council England or Tech Nation, or a listed prize. A dependent partner needs 5 years. ${EARNED}` },
  gt5: { name: 'Global Talent (promise, 5 years)', yearsRequired: 5, continuousResidenceAppendix: true, startLabel: 'Start Date on Qualifying Routes', description: `For exceptional promise endorsement by Arts Council England or Tech Nation. ${EARNED}` },
  innovator: { name: 'Innovator Founder', yearsRequired: 3, continuousResidenceAppendix: true, startLabel: 'Start Date as an Innovator Founder', description: `3 years as an Innovator Founder, with a letter from your endorsing body. A dependent partner needs 5 years. ${EARNED}` },
  other5: { name: 'Scale-up, Minister or Sportsperson', yearsRequired: 5, continuousResidenceAppendix: true, startLabel: 'Start Date on Qualifying Routes', description: `5 years on the Scale-up, T2 Minister of Religion or International Sportsperson route, or a mix of these with Skilled Worker, Global Talent and most Tier 1 time. ${EARNED}` },
  ancestry: { name: 'UK Ancestry', yearsRequired: 5, continuousResidenceAppendix: true, startLabel: 'Start Date on UK Ancestry', description: '5 years with permission on the UK Ancestry route. The government says this route keeps its 5 years under earned settlement.' },
  spouse: { name: 'Spouse or partner (5-year route)', yearsRequired: 5, continuousResidenceAppendix: false, startLabel: 'Start Date of Leave as a Partner', description: '5 years of continuous residence in the UK with leave as a partner. Fiancé(e) or proposed civil partner leave does not count, and nor does time with a former partner. On the 10-year partner route, use 10 years instead. Partners of British citizens keep a 5-year route under the government plans; partners of settled people who are not British are due to wait longer, with no date set.' },
  parent: { name: 'Parent (5-year route)', yearsRequired: 5, continuousResidenceAppendix: false, startLabel: 'Start Date of Leave as a Parent', description: '5 years of continuous residence with leave as a parent on the family route.' },
  refugee: { name: 'Refugee or humanitarian protection', yearsRequired: 5, continuousResidenceAppendix: false, noFee: true, startLabel: 'Start Date of Protection Status', description: 'At least 5 years with refugee status or humanitarian protection. The Home Office reviews whether you still need protection when you apply. The government plans longer waits for many refugees, with no start date yet.' },
  longres: { name: 'Long residence (10 years)', yearsRequired: 10, continuousResidenceAppendix: true, startLabel: 'Start Date of Lawful Residence', description: '10 years of continuous lawful residence, with no gaps in valid leave. Visitor, Short-term Student (English language), Seasonal Worker and Ukraine Scheme time does not count. If your current permission was granted on or after 11 April 2024 you also need 12 months on that route. The government has said this route will close. No date is set, so if you already qualify, do not put the application off.' },
}

// Skilled Worker only: which row of SW 23A.3 the job meets from 27 January 2027.
type Job = 'none' | 'high' | 'listed' | 'care' | 'below6'
const JOBS: Record<Job, { name: string; note: string }> = {
  none: { name: 'None of these', note: 'Most Skilled Workers. Applications made from 27 January 2027 need 10 years.' },
  high: { name: 'Paid £50,271 a year or more', note: 'Your sponsor must pay at least £50,271 and the going rate for your job code.' },
  listed: { name: 'Doctor, nurse, teacher (Table 3 job)', note: 'Every permission in the 5 years must be for jobs in Table 3 of Appendix Skilled Occupations. You need £25,000 and the pay scale rate for your job.' },
  care: { name: 'Care worker since before 12 May 2025', note: 'Codes 6135 and 6136, with your permission first applied for before 12 May 2025. You need a salary of £25,000 and £25,000 actually earned in the 12 months before you apply.' },
  below6: { name: 'Health or school support, Table 3a', note: 'For example nursing assistants, ambulance staff, dental nurses and teaching assistants. The whole 5 years must be in Table 3a jobs, first applied for before 12 May 2025. You need £25,000 and the pay scale rate.' },
}

// Parse the yyyy-mm-dd value as a local calendar date, so it cannot shift a day in any timezone.
function parseCalendarDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? new Date(+match[1], +match[2] - 1, +match[3]) : null
}
const plus = (d: Date, years: number, days = 0) => new Date(d.getFullYear() + years, d.getMonth(), d.getDate() + days)
const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export function calculate(route: Route, startDate: string, maxAbsence: number, job: Job = 'none', now = new Date()) {
  const start = parseCalendarDate(startDate)
  if (!start) return null
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const info = ROUTES[route]
  if (start > today) return { future: true as const }

  // The 28-day rule: CR 1.1(b) and, for a family visa, gov.uk. Appendix Settlement Protection has no such rule.
  const early = route === 'refugee' ? 0 : EARLY_APPLICATION_DAYS
  let years = info.yearsRequired
  let notice = ''
  if (route === 'work') {
    const fiveEnds = plus(start, 5)
    const fiveOpens = plus(start, 5, -early)
    const beforeChange = today <= LAST_OLD_RULES_DAY && fiveOpens <= LAST_OLD_RULES_DAY
    if (job === 'none' && !beforeChange) years = 10
    const lastDay = fmt(plus(start, 5, 28))
    const oneChance = fiveEnds < NEW_RULES
      ? 'You get one application on this basis: make it before the permission you held on 27 January 2027 expires.'
      : `You get one application on this basis. Make it by ${lastDay}, or, if you reach 5 years during the permission you held on 27 January 2027, before that permission expires. Miss it or be refused, and the 5-year path is lost.`
    if (beforeChange) {
      notice = `Apply by ${fmt(LAST_OLD_RULES_DAY)} to be decided under the present 5-year rule. Check your pay first: usually £41,700 or the going rate for your job, whichever is higher, with lower figures for listed health and education jobs, Immigration Salary List jobs and people sponsored since before 4 April 2024. ${job === 'none' ? (plus(start, 10, -early) > LAST_OLD_RULES_DAY ? `From 27 January 2027 your job needs 10 years, which would move your date to ${fmt(plus(start, 10, -early))}.` : 'From 27 January 2027 your job needs 10 years, and this start date already gives you that.') : `From 27 January 2027 the 5-year path has its own conditions. ${job === 'listed' ? '' : oneChance}`}`
    } else if (job === 'none') {
      notice = 'The Skilled Worker period is 10 years for applications made from 27 January 2027. It stays at 5 years only if you fit one of the other choices under "Your Job When You Apply". If time on other visas, such as Student or Graduate, gives you 10 years of lawful residence, check the "Long residence (10 years)" route too. It is still open, but the government says it will close.'
    } else if (job !== 'listed') notice = oneChance
    if ((job === 'care' || job === 'below6') && start >= new Date(2025, 4, 12)) {
      notice = `This choice needs a visa application made before 12 May 2025. If yours was made on or after that date, your wait is 10 years, and your date is ${fmt(plus(start, 10, -early))}. ${notice}`
    }
  }

  const qualifyingDate = plus(start, years)
  const earliest = plus(start, years, -early)
  const yearsOnRoute = (today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 365.25)
  // Only routes in Appendix Continuous Residence have the 180-day limit.
  const absenceOk = !info.continuousResidenceAppendix || maxAbsence <= MAX_ABSENCE_12M
  const daysToEarliest = Math.round((earliest.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

  return { future: false as const, canApplyNow: today >= earliest, years, early, notice, yearsOnRoute, daysToEarliest, qualifyingDate: fmt(qualifyingDate), earliestDate: fmt(earliest), absenceOk, info }
}

const fieldClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function ILRCalculator() {
  const [route, setRoute] = useState<Route>('work')
  const [job, setJob] = useState<Job>('none')
  const [start, setStart] = useState('')
  const [absence, setAbsence] = useState('30')

  const absenceDays = parseInt(absence) || 0
  const result = useMemo(() => calculate(route, start, absenceDays, job), [route, start, absenceDays, job])
  const info = ROUTES[route]
  const daysMissing = info.continuousResidenceAppendix && absence.trim() === '' // blank is not 0 days away
  const remaining = result && !result.future ? (result.daysToEarliest < 60 ? `${result.daysToEarliest} days to go` : `${(result.daysToEarliest / 365.25).toFixed(1)} years to go`) : ''

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">ILR Route</label><select value={route} onChange={(e) => setRoute(e.target.value as Route)} className={fieldClass} aria-label="ILR Route">{Object.entries(ROUTES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">{info.startLabel}</label><input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={fieldClass} aria-label={info.startLabel} /></div>
        {route === 'work' && (
          <div><label className="block text-sm font-medium mb-2">Your Job When You Apply</label><select value={job} onChange={(e) => setJob(e.target.value as Job)} className={fieldClass} aria-label="Your Job When You Apply">{Object.entries(JOBS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select><p className="text-xs text-muted-foreground mt-1">{JOBS[job].note}</p></div>
        )}
        {info.continuousResidenceAppendix ? (
          <div><label className="block text-sm font-medium mb-2">Most Days Absent in Any 12 Months</label><input type="number" min="0" max="366" value={absence} onChange={(e) => setAbsence(e.target.value)} className={fieldClass} aria-label="Most Days Absent in Any 12 Months" /></div>
        ) : (
          <div className="rounded-xl border border-border p-3 text-sm text-muted-foreground">The 180-day limit in Appendix Continuous Residence does not list this route, so no day count is asked for here.</div>
        )}
      </div>
      <p className="text-sm text-muted-foreground">Use the date your permission on a route that counts began, not the day you first came to the UK. If you arrived after that date, use your arrival date for a cautious answer.</p>

      {result?.future && <p className="rounded-xl border border-border p-4 text-sm">That start date is in the future. Enter the date your permission began.</p>}

      {result && !result.future && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-2xl p-6 text-center ${!result.absenceOk ? 'bg-destructive/10' : result.canApplyNow && !daysMissing ? 'bg-green-100 dark:bg-green-950' : 'bg-primary/10'}`}>
            {!result.absenceOk ? (
              <><p className="text-lg font-bold text-destructive">Continuous residence looks broken</p><p className="text-sm text-muted-foreground mt-1">More than {MAX_ABSENCE_12M} days outside the UK in a 12-month period normally restarts the qualifying period, so no date is shown. Count again from a start date that avoids that period, unless an exception applies.</p></>
            ) : daysMissing ? (
              <><p className="text-lg font-bold text-primary">Enter your days absent</p><p className="text-sm text-muted-foreground mt-1">Type the most days you were outside the UK in any 12 months, or 0 if you were not away. If you are within the {MAX_ABSENCE_12M}-day limit, your earliest application date is {result.earliestDate}.</p></>
            ) : result.canApplyNow ? (
              <><p className="text-lg font-bold text-green-800 dark:text-green-400">You have enough time to apply for ILR</p><p className="text-sm text-muted-foreground mt-1">Earliest application date: {result.earliestDate}. Qualifying period ends: {result.qualifyingDate}. {result.yearsOnRoute.toFixed(1)} years so far. The other requirements still apply.</p></>
            ) : (
              <><p className="text-sm text-muted-foreground">Earliest Application Date</p><p className="text-2xl font-bold text-primary mt-1">{result.earliestDate}</p><p className="text-sm text-muted-foreground mt-1">Qualifying period ends: {result.qualifyingDate}. {remaining}.</p></>
            )}
          </div>
          {result.absenceOk && result.notice && <p className="rounded-xl border-2 border-primary p-4 text-sm font-medium">{result.notice}</p>}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Required</p><p className="text-lg font-bold">{result.years} years</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">ILR Fee</p><p className="text-lg font-bold">{result.info.noFee ? 'None' : `£${ILR_FEE.toLocaleString('en-GB')}`}</p></div>
            {result.info.continuousResidenceAppendix ? (
              <div className={`rounded-xl p-3 text-center ${daysMissing ? 'bg-muted/50' : result.absenceOk ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">Absence Limit (any 12 months)</p><p className={`text-lg font-bold ${daysMissing ? '' : result.absenceOk ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{daysMissing ? 'Not entered' : `${absenceDays}/${MAX_ABSENCE_12M} days`}</p></div>
            ) : (
              <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Absence Limit</p><p className="text-lg font-bold">No set days</p></div>
            )}
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            <p>{result.info.description}</p>
            {result.early > 0 && <p>You may apply up to {EARLY_APPLICATION_DAYS} days before the qualifying period ends, and an application made earlier than that may be refused. Do not wait until your visa expires: if it ends before you can apply, renew it first.</p>}
            {result.info.continuousResidenceAppendix ? (
              <p>Time abroad for certain reasons, such as compelling personal circumstances or travel disruption, does not count towards the {MAX_ABSENCE_12M} days.</p>
            ) : route !== 'refugee' && (
              <p>The rules still ask for continuous residence, and partners must intend to live together permanently in the UK, so a long absence can still matter even with no set number of days.</p>
            )}
            {route !== 'refugee' && <p>Most applicants aged 18 to 64 also need the Life in the UK test and the English requirement. {route === 'work' ? 'Skilled Workers need English proof only for applications made on or after 26 March 2027.' : route === 'other5' ? 'For settlement, Scale-up workers need English proof only from 26 March 2027, Sportspersons need it now, and T2 Ministers of Religion do not need it.' : ''} A long-term physical or mental condition that prevents you meeting them can exempt you.</p>}
            <p>Once you apply, do not travel outside the UK, Ireland, the Channel Islands or the Isle of Man until you have a decision, or the application is withdrawn. This is a guide, and the Home Office decides.</p>
          </div>
        </div>
      )}
    </div>
  )
}
