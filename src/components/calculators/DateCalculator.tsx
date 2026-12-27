import { useState, useMemo } from 'react'
import {
  BANK_HOLIDAYS,
  BANK_HOLIDAY_REGIONS,
  BANK_HOLIDAY_FIRST_YEAR,
  BANK_HOLIDAY_LAST_YEAR,
  type BankHolidayRegion,
} from '@/data/bank-holidays'

// All arithmetic is on whole UTC days (days since 1 January 1970), so the answer does not depend on the
// visitor's time zone or on the clocks changing, and the server render matches the browser render.
const DAY_MS = 86_400_000
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const MAX_STEPS = 20_000 // working days added in one go (about 77 years)

export type Region = BankHolidayRegion | 'none'
export type Unit = 'days' | 'weeks' | 'months' | 'years' | 'working'

const HOLIDAY_MAP = Object.fromEntries(
  Object.entries(BANK_HOLIDAYS).map(([region, list]) => [region, new Map(list.map(([d, name]) => [parseIso(d) as number, name]))]),
) as Record<BankHolidayRegion, Map<number, string>>

/** 'YYYY-MM-DD' to a UTC day number, or null if it is not a real date. */
export function parseIso(s: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return null
  const y = +m[1]
  const mo = +m[2] - 1
  const d = +m[3]
  if (y < 1000) return null
  const dt = new Date(Date.UTC(y, mo, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo || dt.getUTCDate() !== d) return null
  return Date.UTC(y, mo, d) / DAY_MS
}

function parts(day: number) {
  const dt = new Date(day * DAY_MS)
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth(), d: dt.getUTCDate() }
}

/** 0 = Sunday … 6 = Saturday (day 0, 1 January 1970, was a Thursday). */
function weekday(day: number): number {
  return (((day + 4) % 7) + 7) % 7
}

export function formatDay(day: number): string {
  const p = parts(day)
  return `${WEEKDAYS[weekday(day)]} ${p.d} ${MONTHS[p.m]} ${p.y}`
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
}

/** Same date n months later (or earlier), moved back to the last day of the month when that date does not exist. */
export function addMonths(day: number, n: number): number | null {
  const p = parts(day)
  const total = p.y * 12 + p.m + n
  const y = Math.floor(total / 12)
  const m = total - y * 12
  if (y < 1000 || y > 9999) return null
  return Date.UTC(y, m, Math.min(p.d, daysInMonth(y, m))) / DAY_MS
}

function holidayName(day: number, region: Region): string | undefined {
  return region === 'none' ? undefined : HOLIDAY_MAP[region].get(day)
}

function isWorkingDay(day: number, region: Region): boolean {
  const wd = weekday(day)
  return wd !== 0 && wd !== 6 && holidayName(day, region) === undefined
}

function coversRange(a: number, b: number, region: Region): boolean {
  return region === 'none' || (parts(a).y >= BANK_HOLIDAY_FIRST_YEAR && parts(b).y <= BANK_HOLIDAY_LAST_YEAR)
}

export function between(a: number, b: number, region: Region) {
  const start = Math.min(a, b)
  const end = Math.max(a, b)
  const days = end - start

  // Whole calendar months first (same date next month, or the month end), then the days left over.
  const s = parts(start)
  const e = parts(end)
  let months = (e.y - s.y) * 12 + (e.m - s.m)
  while (months > 0 && (addMonths(start, months) ?? Infinity) > end) months--
  const restDays = end - (addMonths(start, months) ?? start)

  // Monday to Friday, counting both the first and the last date.
  const span = days + 1
  let weekdays = Math.floor(span / 7) * 5
  for (let i = start + Math.floor(span / 7) * 7; i <= end; i++) {
    const wd = weekday(i)
    if (wd !== 0 && wd !== 6) weekdays++
  }
  const holidays =
    region === 'none'
      ? []
      : BANK_HOLIDAYS[region]
          .map(([d, name]) => ({ day: parseIso(d) as number, name }))
          .filter((h) => h.day >= start && h.day <= end && weekday(h.day) !== 0 && weekday(h.day) !== 6)

  return {
    start,
    end,
    days,
    years: Math.floor(months / 12),
    months: months % 12,
    restDays,
    weeks: Math.floor(days / 7),
    weekRemainder: days % 7,
    weekdays,
    weekendDays: span - weekdays,
    holidays,
    workingDays: weekdays - holidays.length,
    covered: coversRange(start, end, region),
  }
}

const MIN_DAY = Date.UTC(1000, 0, 1) / DAY_MS
const MAX_DAY = Date.UTC(9999, 11, 31) / DAY_MS

export function addToDate(day: number, amount: number, unit: Unit, region: Region) {
  if (unit === 'days' || unit === 'weeks') {
    const r = day + amount * (unit === 'weeks' ? 7 : 1)
    return r < MIN_DAY || r > MAX_DAY ? null : { day: r, skipped: 0, covered: true }
  }
  if (unit === 'months' || unit === 'years') {
    const r = addMonths(day, unit === 'years' ? amount * 12 : amount)
    return r === null ? null : { day: r, skipped: 0, covered: true }
  }
  // Working days: the start date itself is not counted, so 1 working day after a Friday is the Monday.
  const step = amount < 0 ? -1 : 1
  let left = Math.min(Math.abs(amount), MAX_STEPS)
  let cur = day
  let skipped = 0
  while (left > 0) {
    cur += step
    if (isWorkingDay(cur, region)) left--
    else if (holidayName(cur, region) !== undefined && weekday(cur) !== 0 && weekday(cur) !== 6) skipped++
  }
  return { day: cur, skipped, covered: coversRange(Math.min(day, cur), Math.max(day, cur), region) }
}

/** Today in the visitor's own time zone, as YYYY-MM-DD. Called only on a click, never while rendering. */
function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function TodayButton({ field, onPick }: { field: string; onPick: (iso: string) => void }) {
  return (
    <button type="button" onClick={() => onPick(todayIso())} aria-label={`Set ${field} to today`} className="mt-2 rounded-lg border border-border bg-muted px-4 py-3 text-sm font-medium hover:bg-accent">
      Today
    </button>
  )
}

function plural(n: number, word: string): string {
  return `${n.toLocaleString('en-GB')} ${word}${n === 1 ? '' : 's'}`
}

const fieldClass =
  'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

const UNIT_LABELS: Record<Unit, string> = {
  days: 'Calendar days',
  weeks: 'Weeks',
  months: 'Months',
  years: 'Years',
  working: 'Working days',
}

export default function DateCalculator() {
  const [region, setRegion] = useState<Region>('england-and-wales')
  const [date1, setDate1] = useState('2026-01-01')
  const [date2, setDate2] = useState('2026-03-31')
  const [addDate, setAddDate] = useState('2026-03-15')
  const [direction, setDirection] = useState<'add' | 'subtract'>('add')
  const [addNum, setAddNum] = useState('90')
  const [unit, setUnit] = useState<Unit>('days')

  const regionLabel = region === 'none' ? '' : BANK_HOLIDAY_REGIONS.find((r) => r.id === region)?.label ?? ''

  const result = useMemo(() => {
    const a = parseIso(date1)
    const b = parseIso(date2)
    return a === null || b === null ? null : between(a, b, region)
  }, [date1, date2, region])

  const added = useMemo(() => {
    const start = parseIso(addDate)
    const n = parseInt(addNum, 10)
    if (start === null || !Number.isFinite(n)) return null
    const signed = direction === 'subtract' ? -Math.abs(n) : n
    const r = addToDate(start, signed, unit, region)
    return r && { ...r, start, signed }
  }, [addDate, addNum, unit, direction, region])

  return (
    <div className="space-y-8">
      <div className="max-w-sm">
        <label htmlFor="date-region" className="block text-sm font-medium mb-2">Bank holidays for</label>
        <select id="date-region" value={region} onChange={(e) => setRegion(e.target.value as Region)} className={fieldClass}>
          {BANK_HOLIDAY_REGIONS.map((r) => (
            <option key={r.id} value={r.id}>{r.label}</option>
          ))}
          <option value="none">None (weekends only)</option>
        </select>
        <p className="text-xs text-muted-foreground mt-1">
          Used for working days in both parts below. Dates from gov.uk for {BANK_HOLIDAY_FIRST_YEAR} to {BANK_HOLIDAY_LAST_YEAR}.
        </p>
      </div>

      {/* Days between dates */}
      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Days between two dates</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="date-from" className="block text-sm font-medium mb-2">Start date</label>
            <input id="date-from" type="date" value={date1} onChange={(e) => setDate1(e.target.value)} className={fieldClass} />
            <TodayButton field="start date" onPick={setDate1} />
          </div>
          <div>
            <label htmlFor="date-to" className="block text-sm font-medium mb-2">End date</label>
            <input id="date-to" type="date" value={date2} onChange={(e) => setDate2(e.target.value)} className={fieldClass} />
            <TodayButton field="end date" onPick={setDate2} />
          </div>
        </div>
        {result && (
          <div className="space-y-3 animate-fade-in-up">
            <div className="rounded-xl bg-primary/10 p-4 text-center">
              <p className="text-3xl font-bold text-primary">{plural(result.days, 'day')}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {[
                  result.years > 0 && plural(result.years, 'year'),
                  result.months > 0 && plural(result.months, 'month'),
                  (result.restDays > 0 || result.years + result.months === 0) && plural(result.restDays, 'day'),
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {plural(result.days + 1, 'day')} if you count both {formatDay(result.start)} and {formatDay(result.end)}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-muted/50 p-3 text-center">
                <p className="text-xs text-muted-foreground">Weeks</p>
                <p className="text-lg font-bold">{result.weeks}w {result.weekRemainder}d</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3 text-center">
                <p className="text-xs text-muted-foreground">Working days</p>
                <p className="text-lg font-bold">{result.workingDays.toLocaleString('en-GB')}</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3 text-center">
                <p className="text-xs text-muted-foreground">Weekend days</p>
                <p className="text-lg font-bold">{result.weekendDays.toLocaleString('en-GB')}</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3 text-center">
                <p className="text-xs text-muted-foreground">Bank holidays</p>
                <p className="text-lg font-bold">{region === 'none' ? '–' : result.holidays.length}</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Working days count Monday to Friday with both dates included ({plural(result.weekdays, 'weekday')})
              {region === 'none'
                ? ', with no bank holidays taken off.'
                : `, less ${plural(result.holidays.length, 'bank holiday')} in ${regionLabel}.`}
              {!result.covered && ` Bank holiday dates are only available for ${BANK_HOLIDAY_FIRST_YEAR} to ${BANK_HOLIDAY_LAST_YEAR}, so holidays outside those years are not taken off.`}
            </p>
            {result.holidays.length > 0 && result.holidays.length <= 30 && (
              <ul className="text-sm text-muted-foreground space-y-1">
                {result.holidays.map((h) => (
                  <li key={h.day}>{formatDay(h.day)}: {h.name}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Add or subtract */}
      <div className="rounded-xl border border-border p-5 space-y-4">
        <h3 className="font-semibold">Add or subtract days, weeks, months or working days</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="add-from" className="block text-sm font-medium mb-2">Start date</label>
            <input id="add-from" type="date" value={addDate} onChange={(e) => setAddDate(e.target.value)} className={fieldClass} />
            <TodayButton field="the date to count from" onPick={setAddDate} />
          </div>
          <div>
            <label htmlFor="add-direction" className="block text-sm font-medium mb-2">Add or subtract</label>
            <select id="add-direction" value={direction} onChange={(e) => setDirection(e.target.value as 'add' | 'subtract')} className={fieldClass}>
              <option value="add">Add</option>
              <option value="subtract">Subtract</option>
            </select>
          </div>
          <div>
            <label htmlFor="add-amount" className="block text-sm font-medium mb-2">How many</label>
            <input id="add-amount" type="number" inputMode="numeric" step="1" value={addNum} onChange={(e) => setAddNum(e.target.value)} placeholder="90" className={fieldClass} />
          </div>
          <div>
            <label htmlFor="add-unit" className="block text-sm font-medium mb-2">Unit</label>
            <select id="add-unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)} className={fieldClass}>
              {(Object.keys(UNIT_LABELS) as Unit[]).map((u) => (
                <option key={u} value={u}>{UNIT_LABELS[u]}</option>
              ))}
            </select>
          </div>
        </div>
        {!added && parseIso(addDate) !== null && Number.isFinite(parseInt(addNum, 10)) && (
          <p className="text-sm text-muted-foreground">The result would fall outside the years 1000 to 9999. Try a smaller number.</p>
        )}
        {addNum.trim() !== '' && !Number.isInteger(Number(addNum)) && (
          <p className="text-sm text-muted-foreground">Whole numbers only: the part after the decimal point is ignored.</p>
        )}
        {added && (
          <div className="rounded-xl bg-primary/10 p-4 text-center animate-fade-in-up">
            <p className="text-sm text-muted-foreground">
              {formatDay(added.start)} {added.signed < 0 ? 'minus' : 'plus'} {plural(Math.abs(added.signed), unit === 'working' ? 'working day' : unit.replace(/s$/, ''))}
            </p>
            <p className="text-xl font-bold text-primary mt-1">{formatDay(added.day)}</p>
            {(unit === 'months' || unit === 'years' || unit === 'working') && (
              <p className="text-xs text-muted-foreground mt-1">
                {plural(Math.abs(added.day - added.start), 'calendar day')} {added.day < added.start ? 'earlier' : 'later'}
                {unit === 'working' && region !== 'none' && `, skipping weekends and ${plural(added.skipped, 'bank holiday')} in ${regionLabel}`}
                {unit === 'working' && region === 'none' && ', skipping weekends only'}
                {unit === 'working' && !added.covered && ` (bank holidays outside ${BANK_HOLIDAY_FIRST_YEAR} to ${BANK_HOLIDAY_LAST_YEAR} are not known)`}
                {(unit === 'months' || unit === 'years') && '. If that date does not exist in the target month, the result is the last day of the month.'}
              </p>
            )}
            {unit === 'working' && Math.abs(added.signed) > MAX_STEPS && (
              <p className="text-xs text-muted-foreground mt-1">Capped at {MAX_STEPS.toLocaleString('en-GB')} working days.</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
