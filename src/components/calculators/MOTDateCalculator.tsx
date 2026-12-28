import { useState } from 'react'
import { addYearsClamped, earliestMotDate, newMotExpiry } from '@/data/mot'

// Parse a yyyy-mm-dd date input as a LOCAL date. new Date('yyyy-mm-dd') is UTC midnight, which
// displays as the previous day for visitors west of UTC.
function parseLocalDate(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m || Number(m[1]) < 1900) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

const FIRST_TEST = [
  { id: 'gb', name: 'Car, van or motorcycle, GB', years: 3 },
  { id: 'gb1', name: 'Taxi, ambulance or minibus, GB', years: 1 },
  { id: 'ni', name: 'Car or motorcycle, N. Ireland', years: 4 },
  { id: 'niv', name: 'Van up to 3.5 tonnes, N. Ireland', years: 3 }, // by the end of the month (nidirect, How the MOT scheme works)
]

const DAY = 86400000
const fmt = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const short = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const days = (n: number) => `${n.toLocaleString('en-GB')} ${n === 1 ? 'day' : 'days'}`
const box = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function MOTDateCalculator() {
  const [tested, setTested] = useState(true)
  const [regDate, setRegDate] = useState('')
  const [certExpiry, setCertExpiry] = useState('')
  const [vehicle, setVehicle] = useState('gb')

  const first = FIRST_TEST.find((v) => v.id === vehicle) ?? FIRST_TEST[0]
  const entered = parseLocalDate(tested ? certExpiry : regDate)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const firstDue = entered && addYearsClamped(entered, first.years)
  const due = tested ? entered : firstDue && first.id === 'niv' ? new Date(firstDue.getFullYear(), firstDue.getMonth() + 1, 0) : firstDue
  const left = due ? Math.round((due.getTime() - today.getTime()) / DAY) : 0
  const overdue = left < 0
  const earliest = due && earliestMotDate(due)
  const open = !!earliest && today >= earliest && !overdue
  const northern = !tested && vehicle.startsWith('ni')
  const exempt = !tested && !!entered && vehicle !== 'gb1' && addYearsClamped(entered, 40) < today
  const futureReg = !tested && !!entered && entered > today
  // A pass today cannot run past 13 months, so a later date is a typing slip or a Northern Ireland exemption
  const tooFar = tested && !!due && due > addYearsClamped(new Date(today.getFullYear(), today.getMonth() + 1, today.getDate()), 1)

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="block text-sm font-medium mb-2">Has the vehicle had an MOT before?</legend>
        <div className="grid grid-cols-2 gap-2">
          {([[true, 'Yes'], [false, 'No, first MOT']] as const).map(([v, name]) => (
            <button key={name} type="button" aria-pressed={tested === v} onClick={() => setTested(v)} className={`rounded-xl border px-3 py-3 text-sm font-medium transition-colors ${tested === v ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-muted hover:bg-accent'}`}>{name}</button>
          ))}
        </div>
      </fieldset>

      {tested ? (
        <div>
          <label htmlFor="mot-expiry" className="block text-sm font-medium mb-2">Expiry date on your current MOT certificate</label>
          <input id="mot-expiry" type="date" value={certExpiry} onChange={(e) => setCertExpiry(e.target.value)} className={box} />
          <p className="mt-2 text-sm text-muted-foreground">Not sure of the date? <a href="https://www.gov.uk/check-mot-status" target="_blank" rel="noopener" className="text-primary underline">Check it free on GOV.UK</a> with the number plate, then enter it here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="mot-vehicle" className="block text-sm font-medium mb-2">Vehicle</label>
            <select id="mot-vehicle" value={vehicle} onChange={(e) => setVehicle(e.target.value)} className={box}>
              {FIRST_TEST.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="mot-reg" className="block text-sm font-medium mb-2">Date of first registration</label>
            <input id="mot-reg" type="date" value={regDate} onChange={(e) => setRegDate(e.target.value)} className={box} />
          </div>
        </div>
      )}

      {(tested ? certExpiry : regDate) && !entered && <p role="status" className="text-sm text-muted-foreground">Check the year: use four figures, for example 2027.</p>}
      {futureReg && <p role="alert" className="text-sm text-destructive">The registration date is in the future. Check the year.</p>}
      {exempt && <div className="rounded-xl border border-border p-4 text-sm">A vehicle first registered more than 40 years ago does not need an MOT unless it has been substantially modified. It must still be roadworthy.</div>}

      {due && earliest && !exempt && !futureReg && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-2xl p-6 text-center ${overdue ? 'bg-destructive/10' : open ? 'bg-orange-100 dark:bg-orange-950' : 'bg-green-100 dark:bg-green-950'}`}>
            <p className="text-sm text-muted-foreground">{overdue ? (tested ? 'Your MOT ran out on' : 'The first MOT was due by') : tested ? 'Next MOT due by' : 'First MOT due by'}</p>
            <p className={`text-2xl font-bold mt-1 ${overdue ? 'text-destructive' : 'text-foreground'}`}>{fmt(due)}</p>
            <p className="text-sm text-muted-foreground mt-1">{overdue ? `${days(-left)} ago. You can only drive to a repair or to a test you have booked.` : left === 0 ? 'That is today.' : `${days(left)} left`}</p>
          </div>
          {!overdue && tested && (
            <div className="rounded-xl bg-primary/10 p-4 text-center">
              <p className="text-sm text-muted-foreground">Earliest MOT that keeps your renewal date</p>
              <p className="text-lg font-bold">{fmt(earliest)}</p>
              <p className="text-sm text-muted-foreground mt-1">{open ? `You can test now. A pass on any day up to ${short(due)} runs to ${short(newMotExpiry(today, due))}.` : `A pass today would run only to ${short(newMotExpiry(today, due))}. A pass from ${short(earliest)} runs to ${short(newMotExpiry(earliest, due))}.`}</p>
            </div>
          )}
          {!tested && !overdue && first.id !== 'niv' && (
            <div className="rounded-xl bg-primary/10 p-4 text-center">
              <p className="text-sm text-muted-foreground">Earliest first MOT that loses no days</p>
              <p className="text-lg font-bold">{fmt(earliest)}</p>
              <p className="text-sm text-muted-foreground mt-1">{open ? 'You can test now without losing any days.' : 'You can test sooner, but the year then runs from the day of the test.'} A pass in the last month before the due date counts from the due date.</p>
            </div>
          )}
          {!tested && overdue && <p className="text-sm text-muted-foreground">If it has been tested since then, choose Yes above and enter the expiry date on the certificate.</p>}
          {tested && !overdue && !tooFar && <p className="text-sm text-muted-foreground">Last tested in Northern Ireland? Some private cars get 12 extra months without a test, so check the date on GOV.UK before you book.</p>}
          {tooFar && <p className="text-sm text-muted-foreground">An MOT lasts 13 months at most, so check the year you entered. In Northern Ireland a Temporary Exemption Certificate can add 12 months.</p>}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            {northern
              ? <p>In Northern Ireland the DVA does the test. Book early: if no appointment is free before the date, take the first one offered and tell your insurer.{first.id === 'niv' && ' A van has until the end of the month for its first test.'}</p>
              : <p>Driving without a valid MOT can bring a fine of up to £1,000. {tested && 'If the last test was in Northern Ireland and the next is in Great Britain, or the other way round, the new date runs from the day of the test.'}</p>}
            {tested && (open || overdue) && <p className="mt-2">In Northern Ireland, if no test is free in time, book the first one offered. The police there have agreed not to penalise a driver whose MOT has run out if the vehicle is roadworthy and insured and the driver can show the booking. This does not apply in Great Britain.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
