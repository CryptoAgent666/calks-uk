import { useState } from 'react'

const DAY_MS = 86400000

type Ymd = { y: number; m: number; d: number }

// Calendar dates only, so time zones and clock changes cannot move a birthday.
const dayNumber = (y: number, m: number, d: number) => {
  const t = new Date(0)
  t.setUTCFullYear(y, m, d)
  return t.getTime() / DAY_MS
}
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(2000 + (y % 400), m + 1, 0)).getUTCDate()

function parseIso(value: string): Ymd | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [y, m, d] = [+match[1], +match[2] - 1, +match[3]]
  return y >= 1000 && m >= 0 && m < 12 && d >= 1 && d <= daysInMonth(y, m) ? { y, m, d } : null
}

/** The day `months` after the birth date. Short months use their last day, but a 29 February birthday falls on 1 March. */
function anniversary(birth: Ymd, months: number) {
  const total = birth.y * 12 + birth.m + months
  const y = Math.floor(total / 12)
  const m = total % 12
  const last = daysInMonth(y, m)
  return birth.d > last && months % 12 === 0 ? dayNumber(y, m, last) + 1 : dayNumber(y, m, Math.min(birth.d, last))
}

export function ageOn(birth: Ymd, on: Ymd) {
  const born = dayNumber(birth.y, birth.m, birth.d)
  const day = dayNumber(on.y, on.m, on.d)
  if (born > day) return null
  let months = (on.y - birth.y) * 12 + on.m - birth.m
  while (anniversary(birth, months) > day) months--
  while (anniversary(birth, months + 1) <= day) months++
  const years = Math.floor(months / 12)
  const next = anniversary(birth, (years + 1) * 12)
  return { years, months: months % 12, days: day - anniversary(birth, months), totalMonths: months, totalDays: day - born, born, next, toNext: next - day }
}

const plural = (n: number, word: string) => `${n.toLocaleString('en-GB')} ${word}${n === 1 ? '' : 's'}`
const longDate = (day: number) => new Date(day * DAY_MS).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const field = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function AgeCalculator() {
  const [dob, setDob] = useState('')
  const [on, setOn] = useState('')

  const now = new Date()
  const birth = parseIso(dob)
  const target = on ? parseIso(on) : { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() }
  const result = birth && target ? ageOn(birth, target) : null
  const birthday = result && result.years > 0 && result.months === 0 && result.days === 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="age-dob" className="block text-sm font-medium mb-2">Date of Birth</label>
          <input id="age-dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="age-on" className="block text-sm font-medium mb-2">Age on this date (optional)</label>
          <input id="age-on" type="date" value={on} onChange={(e) => setOn(e.target.value)} aria-describedby="age-on-hint" className={field} />
          <p id="age-on-hint" className="text-xs text-muted-foreground mt-1">Leave blank for today. It can be in the past or the future.</p>
        </div>
      </div>

      {((dob && !birth) || (on && !target)) && <p role="status" className="text-sm text-muted-foreground">Check the year: use four figures, for example 1990.</p>}
      {birth && target && !result && <p role="alert" className="text-sm text-destructive">The date of birth is after {on ? 'the date you chose' : 'today'}.</p>}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">{on ? 'Age on that date' : 'Your Age'}</p>
            <p className="text-3xl font-bold text-primary mt-1">{plural(result.years, 'year')}, {plural(result.months, 'month')}, {plural(result.days, 'day')}</p>
            {birthday && <p className="text-sm font-medium mt-1">{on ? 'That day is a birthday.' : 'Happy birthday!'}</p>}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {([['Total Months', result.totalMonths], ['Total Weeks', Math.floor(result.totalDays / 7)], ['Total Days', result.totalDays], ['Total Hours', result.totalDays * 24]] as [string, number][]).map(([label, n]) => (
              <div key={label} className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{label}</p><p className="text-lg font-bold">{n.toLocaleString('en-GB')}</p></div>
            ))}
          </div>
          <div className="rounded-xl border border-border p-4 text-sm space-y-1">
            <p>Born on {longDate(result.born)}.</p>
            <p>Next birthday: {longDate(result.next)}, {result.toNext === 1 ? 'the next day' : `${plural(result.toNext, 'day')} later`}, turning {result.years + 1}.</p>
          </div>
        </div>
      )}
    </div>
  )
}
