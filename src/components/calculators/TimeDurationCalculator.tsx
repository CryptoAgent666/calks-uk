import { useState, useMemo } from 'react'

function calculate(hours1: number, mins1: number, hours2: number, mins2: number) {
  const total1 = hours1 * 60 + mins1
  const total2 = hours2 * 60 + mins2
  let diff = total2 - total1
  if (diff < 0) diff += 24 * 60 // wrap around midnight

  const h = Math.floor(diff / 60)
  const m = diff % 60
  const decimal = diff / 60

  return { hours: h, minutes: m, totalMinutes: diff, decimal }
}

const DAY = 24 * 60
const two = (n: number) => String(n).padStart(2, '0')
const field = 'w-20 rounded-lg border border-input bg-background px-2 py-2 text-lg font-bold text-center focus:outline-none focus:ring-2 focus:ring-ring'

/** 22:00 plus 8h 30m is 06:30 the next day. days counts the midnights crossed, below zero when going back. */
function shift(start: number, move: number) {
  const t = start + move
  const days = Math.floor(t / DAY)
  const m = t - days * DAY
  const clock = `${two(Math.floor(m / 60))}:${two(m % 60)}`
  const hour = Math.floor(m / 60)
  const twelve = `${hour % 12 || 12}:${two(m % 60)} ${hour < 12 ? 'am' : 'pm'}`
  const when = days === 0 ? 'the same day' : days === 1 ? 'the next day' : days === -1 ? 'the day before' : days > 0 ? `${days} days later` : `${-days} days before`
  return { clock, twelve, when }
}

export default function TimeDurationCalculator() {
  const [h1, setH1] = useState('09')
  const [m1, setM1] = useState('00')
  const [h2, setH2] = useState('17')
  const [m2, setM2] = useState('30')
  const [mode, setMode] = useState<'between' | 'add' | 'subtract'>('between')
  const [dh, setDh] = useState('8')
  const [dm, setDm] = useState('30')

  // A blank hour is not midnight
  const badTime = (h: string, m: string) => { const hh = parseInt(h), mm = parseInt(m) || 0; return !(hh >= 0 && hh * 60 + mm <= DAY) || mm < 0 || mm > 59 }
  const needsTime = badTime(h1, m1) || (mode === 'between' && badTime(h2, m2))

  const result = useMemo(() => calculate(parseInt(h1)||0, parseInt(m1)||0, parseInt(h2)||0, parseInt(m2)||0), [h1, m1, h2, m2])

  // 7.5 hours is 7 hours 30 minutes, so the decimal part must not be dropped
  const move = Math.round(Math.max(0, parseFloat(dh) || 0) * 60 + Math.max(0, parseFloat(dm) || 0))
  const moved = shift((parseInt(h1) || 0) * 60 + (parseInt(m1) || 0), mode === 'subtract' ? -move : move)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 justify-center" role="group" aria-label="What to work out">
        {([['between', 'Between two times'], ['add', 'Add hours'], ['subtract', 'Take away hours']] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} className={`px-3 py-2 rounded-lg text-sm font-medium ${mode === id ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-accent'}`}>{label}</button>
        ))}
      </div>
      <div className="flex items-center gap-4 justify-center flex-wrap">
        <div className="text-center"><p className="text-xs text-muted-foreground mb-1">{mode === 'subtract' ? 'End Time' : 'Start Time'}</p><div className="flex items-center gap-1"><input type="number" min="0" max="23" aria-label={mode === 'subtract' ? 'End hour' : 'Start hour'} value={h1} onChange={(e) => setH1(e.target.value)} className={field} /><span className="text-xl font-bold">:</span><input type="number" min="0" max="59" aria-label={mode === 'subtract' ? 'End minutes' : 'Start minutes'} value={m1} onChange={(e) => setM1(e.target.value)} className={field} /></div></div>
        {mode === 'between' ? <>
        <span className="text-2xl text-muted-foreground">→</span>
        <div className="text-center"><p className="text-xs text-muted-foreground mb-1">End Time</p><div className="flex items-center gap-1"><input type="number" min="0" max="23" aria-label="End hour" value={h2} onChange={(e) => setH2(e.target.value)} className={field} /><span className="text-xl font-bold">:</span><input type="number" min="0" max="59" aria-label="End minutes" value={m2} onChange={(e) => setM2(e.target.value)} className={field} /></div></div>
        </> : <>
        <span className="text-2xl text-muted-foreground" aria-hidden="true">{mode === 'add' ? '+' : '−'}</span>
        <div className="text-center"><p className="text-xs text-muted-foreground mb-1">Hours and minutes</p><div className="flex items-center gap-1"><input type="number" min="0" step="any" aria-label={mode === 'add' ? 'Hours to add' : 'Hours to take away'} value={dh} onChange={(e) => setDh(e.target.value)} className={field} /><span className="text-xl font-bold">h</span><input type="number" min="0" aria-label={mode === 'add' ? 'Minutes to add' : 'Minutes to take away'} value={dm} onChange={(e) => setDm(e.target.value)} className={field} /><span className="text-xl font-bold">m</span></div></div>
        </>}
      </div>

      {needsTime && <p className="text-sm text-muted-foreground text-center" role="status">Enter hours from 0 to 23 and minutes from 0 to 59. Midnight at the end of a day can be 24:00.</p>}
      {!needsTime && mode !== 'between' && (
        <div className="rounded-2xl bg-primary/10 p-6 text-center animate-fade-in-up">
          <p className="text-sm text-muted-foreground">{mode === 'add' ? 'End Time' : 'Start Time Needed'}</p>
          <p className="text-3xl font-bold text-primary mt-1">{moved.clock}</p>
          <p className="text-sm text-muted-foreground mt-1">{moved.twelve}, {moved.when}</p>
        </div>
      )}

      {mode === 'between' && <>{!needsTime && <div className="rounded-2xl bg-primary/10 p-6 text-center animate-fade-in-up">
        <p className="text-sm text-muted-foreground">Duration</p>
        <p className="text-3xl font-bold text-primary mt-1">{result.hours}h {result.minutes}m</p>
        <p className="text-sm text-muted-foreground mt-1">{result.totalMinutes} minutes &middot; {result.decimal.toFixed(2)} decimal hours</p>
      </div>}

      <div className="flex flex-wrap gap-2 justify-center">
        {[{l:'9-5',h1:'09',m1:'00',h2:'17',m2:'00'},{l:'9-5:30',h1:'09',m1:'00',h2:'17',m2:'30'},{l:'8-4',h1:'08',m1:'00',h2:'16',m2:'00'},{l:'Night 22-6',h1:'22',m1:'00',h2:'06',m2:'00'}].map(p => (
          <button key={p.l} onClick={() => {setH1(p.h1);setM1(p.m1);setH2(p.h2);setM2(p.m2)}} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent">{p.l}</button>
        ))}
      </div></>}
    </div>
  )
}
