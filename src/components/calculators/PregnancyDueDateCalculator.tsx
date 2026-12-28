import { useState, useMemo, useEffect } from 'react'

const DAY_MS = 1000 * 60 * 60 * 24
const MAX_DAYS = 44 * 7 // dates more than 44 weeks back are almost certainly a typo
const MIN_CYCLE = 20
const MAX_CYCLE = 45

type Mode = 'lmp' | 'conception' | 'ivf'
const MODES: { value: Mode; label: string }[] = [
  { value: 'lmp', label: 'Last period' },
  { value: 'conception', label: 'Conception date' },
  { value: 'ivf', label: 'IVF transfer' },
]
// Embryo age on transfer day. Due date = transfer + 266 days - age, so 263, 261 or 260 days.
const EMBRYO_AGES = [3, 5, 6]

// Parse YYYY-MM-DD as a local calendar date (new Date('2026-02-01') would be UTC midnight)
function parseLocal(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return isNaN(d.getTime()) ? null : d
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
// Whole calendar days from a to b, immune to clock changes
const dayDiff = (a: Date, b: Date) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY_MS)
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

function calculate(mode: Mode, dateStr: string, cycle: number, embryoAge = 5) {
  if (!dateStr) return null
  const entered = parseLocal(dateStr)
  if (!entered) return null
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (entered > today) return { ok: false as const, error: 'That date is in the future. Enter a date up to today.' }
  if (dayDiff(entered, today) > MAX_DAYS) return { ok: false as const, error: 'That date is more than 44 weeks ago, which is longer than a pregnancy normally lasts. Check the year.' }

  // Pregnancy is dated from a 28-day-cycle LMP: shift it by the extra (or missing) cycle days,
  // or count back 14 days from conception. The due date is that start + 280 days.
  // IVF: the embryo was fertilised embryoAge days before transfer.
  const start = mode === 'lmp' ? addDays(entered, cycle - 28) : addDays(entered, mode === 'ivf' ? -14 - embryoAge : -14)
  const dueDate = addDays(start, 280)
  // Maternity leave can start from the Sunday 11 weeks before the week (Sunday to Saturday) the baby is due
  const earliestLeave = addDays(dueDate, -dueDate.getDay() - 77)
  const daysPregnant = Math.max(0, dayDiff(start, today))
  const weeks = Math.floor(daysPregnant / 7)
  const days = daysPregnant % 7
  // NHS: first trimester to the end of week 12, second weeks 13 to 27, third from week 28
  const trimester = weeks < 13 ? 1 : weeks < 28 ? 2 : 3
  const daysToDue = dayDiff(today, dueDate)

  const at = (w: number) => fmt(addDays(start, w * 7))
  return {
    ok: true as const,
    dueDate: fmt(dueDate), weeks, days, trimester, daysToDue,
    startNote: mode === 'lmp'
      ? (cycle === 28 ? '' : `Dated as if your period had started on ${fmt(start)} (a ${cycle}-day cycle moves the date ${Math.abs(cycle - 28)} ${Math.abs(cycle - 28) === 1 ? 'day' : 'days'} ${cycle > 28 ? 'later' : 'earlier'}).`)
      : mode === 'ivf'
        ? `Transfer date + ${266 - embryoAge} days for a day ${embryoAge} embryo. Weeks are counted from ${fmt(start)}, so they match weeks counted from a last period.`
        : `Conception date + 266 days. Weeks are counted from ${fmt(start)}, two weeks before conception, so they match weeks counted from a last period.`,
    milestones: [
      { week: '10', date: at(10), label: 'Have your booking appointment by now (NICE)' },
      { week: '12', date: at(12), label: '12 weeks (dating scan and screening are offered at 11 to 14 weeks)' },
      { week: '13', date: at(13), label: 'Second trimester starts' },
      { week: '16', date: at(16), label: 'Whooping cough vaccine from now, best before 32 weeks' },
      { week: '20', date: at(20), label: '20-week scan (offered at 18 to 21 weeks)' },
      { week: '25', date: at(25), label: 'Tell your employer about maternity leave by now' },
      { week: '28', date: at(28), label: 'Third trimester starts; RSV vaccine from now' },
      { week: '28 to 29', date: fmt(earliestLeave), label: 'Earliest usual start of maternity leave' },
      { week: '37', date: at(37), label: 'Full term' },
      { week: '40', date: at(40), label: 'Estimated due date' },
    ],
  }
}

export default function PregnancyDueDateCalculator() {
  const [mode, setMode] = useState<Mode>('lmp')
  const [lmp, setLmp] = useState('')
  const [conception, setConception] = useState('')
  const [transfer, setTransfer] = useState('')
  const [embryoAge, setEmbryoAge] = useState('5')
  const [cycleInput, setCycleInput] = useState('28')
  // Date-picker limits depend on today's date, so set them after hydration rather than at build time
  const [limits, setLimits] = useState<{ min?: string; max?: string }>({})
  useEffect(() => {
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    setLimits({ min: toIso(addDays(today, -MAX_DAYS)), max: toIso(today) })
  }, [])

  const parsedCycle = parseInt(cycleInput, 10)
  const cycle = Number.isFinite(parsedCycle) ? Math.min(MAX_CYCLE, Math.max(MIN_CYCLE, parsedCycle)) : 28
  const cycleAdjusted = cycleInput.trim() !== '' && parsedCycle !== cycle

  const dateStr = mode === 'lmp' ? lmp : mode === 'ivf' ? transfer : conception
  const result = useMemo(() => calculate(mode, dateStr, cycle, Number(embryoAge)), [mode, dateStr, cycle, embryoAge])

  return (
    <div className="space-y-6">
      <div className="inline-flex flex-wrap rounded-lg bg-muted p-0.5 text-sm font-medium" role="group" aria-label="Date to calculate from">
        {MODES.map((m) => (
          <button key={m.value} type="button" onClick={() => setMode(m.value)} aria-pressed={mode === m.value} className={`px-3 py-1.5 rounded-md transition-colors ${mode === m.value ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>{m.label}</button>
        ))}
      </div>

      {mode === 'lmp' ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="pdd-lmp" className="block text-sm font-medium mb-2">First day of your last period (LMP)</label>
            <input id="pdd-lmp" type="date" value={lmp} min={limits.min} max={limits.max} onChange={(e) => setLmp(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div>
            <label htmlFor="pdd-cycle" className="block text-sm font-medium mb-2">Usual cycle length (days)</label>
            <input id="pdd-cycle" type="number" inputMode="numeric" min={MIN_CYCLE} max={MAX_CYCLE} step={1} value={cycleInput} onChange={(e) => setCycleInput(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
            <p className="text-xs text-muted-foreground mt-1">{cycleAdjusted ? `Using ${cycle} days (allowed range ${MIN_CYCLE} to ${MAX_CYCLE}).` : 'Leave at 28 if you are not sure.'}</p>
          </div>
        </div>
      ) : mode === 'ivf' ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="pdd-transfer" className="block text-sm font-medium mb-2">Embryo transfer date</label>
            <input id="pdd-transfer" type="date" value={transfer} min={limits.min} max={limits.max} onChange={(e) => setTransfer(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
            <p className="text-xs text-muted-foreground mt-1">Fresh and frozen transfers are counted the same way.</p>
          </div>
          <div>
            <label htmlFor="pdd-embryo" className="block text-sm font-medium mb-2">Embryo age at transfer</label>
            <select id="pdd-embryo" value={embryoAge} onChange={(e) => setEmbryoAge(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring">
              {EMBRYO_AGES.map((a) => <option key={a} value={a}>{`Day ${a}`}{a === 5 ? ' (blastocyst)' : ''}</option>)}
            </select>
          </div>
        </div>
      ) : (
        <div>
          <label htmlFor="pdd-conception" className="block text-sm font-medium mb-2">Conception date</label>
          <input id="pdd-conception" type="date" value={conception} min={limits.min} max={limits.max} onChange={(e) => setConception(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
          <p className="text-xs text-muted-foreground mt-1">Use this if you know when you conceived. After IVF, choose IVF transfer instead.</p>
        </div>
      )}

      {result && !result.ok && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm" role="alert">{result.error}</p>
      )}

      {result && result.ok && (
        <div className="space-y-4 animate-fade-in-up" aria-live="polite">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">Estimated due date</p>
            <p className="text-2xl font-bold text-primary mt-1">{result.dueDate}</p>
            <p className="text-sm text-muted-foreground mt-2">{result.weeks} weeks and {result.days} {result.days === 1 ? 'day' : 'days'} pregnant &middot; Trimester {result.trimester}</p>
            <p className="text-sm text-muted-foreground">{result.daysToDue >= 0 ? `${result.daysToDue} ${result.daysToDue === 1 ? 'day' : 'days'} to go` : `${-result.daysToDue} ${result.daysToDue === -1 ? 'day' : 'days'} past the due date`}</p>
            {result.startNote && <p className="text-xs text-muted-foreground mt-2">{result.startNote}</p>}
          </div>

          {result.weeks >= 41 && (
            <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm font-medium">{result.weeks >= 42
              ? 'You are past 42 weeks by this date. If your baby has not been born, call your midwife or maternity unit today, even if you feel well.'
              : 'The NHS offers induction if labour has not started by 41 weeks, because the risks to the baby rise after that. If you have not been offered it, call your midwife or maternity unit.'} If your baby moves less than usual, call them immediately, even at night.</p>
          )}

          <div>
            <h3 className="text-sm font-semibold mb-3">Key dates</h3>
            <div className="space-y-2">
              {result.milestones.map((m) => (
                <div key={m.label} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
                  <div><span className="text-sm font-medium">{m.label}</span><span className="text-xs text-muted-foreground ml-2">Week {m.week}</span></div>
                  <span className="text-sm text-muted-foreground whitespace-nowrap">{m.date}</span>
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Due date = first day of last period + 280 days (40 weeks), adjusted for cycle length, or conception + 266 days, less the embryo&rsquo;s age for an IVF transfer. {mode === 'ivf' ? 'After IVF, ask your midwife which date your maternity unit will use, because hospitals set their own rule.' : 'Your dating scan at 11 to 14 weeks gives the date the NHS will use.'}</p>
          <p className="text-xs text-muted-foreground">Scan and screening weeks are for England, Scotland and Wales. In Northern Ireland the first scan is usually at 8 to 12 weeks and the second at 18 to 20, and screening tests for Down&rsquo;s syndrome are private and paid for by you.</p>
        </div>
      )}
    </div>
  )
}
