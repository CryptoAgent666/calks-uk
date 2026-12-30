import { useState } from 'react'
import { useUnitSwitch } from '@/components/keep-typed'

type Mode = 'pace' | 'time' | 'distance'
type Unit = 'km' | 'mile'

const KM_PER_MILE = 1.609344
const MARATHON_KM = 42.195
const HALF_KM = 21.0975

const RACES = [
  { label: '5K', km: 5 },
  { label: '10K', km: 10 },
  { label: 'Half marathon', km: HALF_KM },
  { label: 'Marathon', km: MARATHON_KM },
]

const num = (v: string) => Math.max(0, parseFloat(v.replace(/[,\s]/g, '')) || 0)
const seconds = (h: string, m: string, s: string) => num(h) * 3600 + num(m) * 60 + num(s)

function calculate(mode: Mode, distanceKm: number, timeSec: number, pacePerKm: number) {
  if (mode === 'pace') return distanceKm > 0 && timeSec > 0 ? { km: distanceKm, time: timeSec, perKm: timeSec / distanceKm } : null
  if (mode === 'time') return distanceKm > 0 && pacePerKm > 0 ? { km: distanceKm, time: distanceKm * pacePerKm, perKm: pacePerKm } : null
  return timeSec > 0 && pacePerKm > 0 ? { km: timeSec / pacePerKm, time: timeSec, perKm: pacePerKm } : null
}

/** To the nearest second: 5:00 per km is 8:03 per mile, not 8:02. */
const clock = (secs: number) => {
  const t = Math.round(secs)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = String(t % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** Riegel: a time over one distance predicts another by the ratio of the distances to the power 1.06. */
const riegel = (time: number, fromKm: number, toKm: number) => time * Math.pow(toKm / fromKm, 1.06)

const decimal = (n: number, places: number) => n.toLocaleString('en-GB', { maximumFractionDigits: places })
const button = (on: boolean) => `px-3 py-2.5 rounded-xl text-sm font-medium transition-colors border ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`
const field = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const tile = 'rounded-xl bg-muted/50 p-4 text-center'

export default function PaceCalculator() {
  const [mode, setMode] = useState<Mode>('pace')
  const [unit, setUnit] = useState<Unit>('km')
  const [dist, setDist] = useState('10')
  const [time, setTime] = useState(['0', '50', '0'])
  const [pace, setPace] = useState(['5', '0'])

  const perUnit = unit === 'km' ? 1 : KM_PER_MILE
  const result = calculate(mode, num(dist) * perUnit, seconds(time[0], time[1], time[2]), seconds('0', pace[0], pace[1]) / perUnit)

  const convertBox = useUnitSwitch()
  const pickUnit = (next: Unit) => {
    if (next === unit) return
    const factor = next === 'mile' ? KM_PER_MILE : 1 / KM_PER_MILE
    if (num(dist) > 0) setDist(convertBox('dist', dist, (v) => String(+(num(v) / factor).toFixed(4))))
    setPace(convertBox('pace', pace.join(':'), (v) => {
      const [min, sec] = v.split(':')
      const p = Math.round(seconds('0', min, sec) * factor * 10) / 10 // whole seconds would move a marathon by up to 20 s
      return p > 0 ? `${Math.floor(p / 60)}:${+(p % 60).toFixed(1)}` : v
    }).split(':'))
    setUnit(next)
  }

  const units = result ? result.km / perUnit : 0
  const splits = result && units >= 1 && units <= 200 ? Array.from({ length: Math.ceil(units - 1e-6) }, (_, i) => Math.min(i + 1, units)) : []
  // The formula suits races of a mile or so up to a marathon
  const predictions = result && mode !== 'distance' && result.km >= 1.5 && result.km <= MARATHON_KM + 0.01 ? RACES.filter((r) => Math.abs(r.km - result.km) > 0.05) : []

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-2">
        {([['pace', 'Calculate Pace'], ['time', 'Calculate Time'], ['distance', 'Calculate Distance']] as [Mode, string][]).map(([v, l]) => (
          <button key={v} onClick={() => setMode(v)} aria-pressed={mode === v} className={button(mode === v)}>{l}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => pickUnit('km')} aria-pressed={unit === 'km'} className={button(unit === 'km')}>Kilometres</button>
        <button onClick={() => pickUnit('mile')} aria-pressed={unit === 'mile'} className={button(unit === 'mile')}>Miles</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {mode !== 'distance' && (
          <div>
            <label className="block text-sm font-medium mb-2" htmlFor="pace-distance">Distance ({unit === 'km' ? 'km' : 'miles'})</label>
            <input id="pace-distance" type="number" min="0" step="any" value={dist} onChange={(e) => setDist(e.target.value)} className={field} />
            <div className="flex flex-wrap gap-2 mt-2">
              {RACES.map((r) => <button key={r.label} onClick={() => setDist(String(+(r.km / perUnit).toFixed(4)))} className="px-3 py-2 rounded-lg bg-muted text-xs font-medium hover:bg-accent transition-colors">{r.label}</button>)}
            </div>
          </div>
        )}
        {mode !== 'time' && (
          <fieldset>
            <legend className="block text-sm font-medium mb-2">Time</legend>
            <div className="grid grid-cols-3 gap-2">
              {['Hours', 'Minutes', 'Seconds'].map((l, i) => (
                <div key={l}><label className="block text-xs text-muted-foreground mb-1" htmlFor={`pace-time-${i}`}>{l}</label><input id={`pace-time-${i}`} type="number" min="0" value={time[i]} onChange={(e) => setTime(time.map((t, j) => (j === i ? e.target.value : t)))} className={field} /></div>
              ))}
            </div>
          </fieldset>
        )}
        {mode !== 'pace' && (
          <fieldset>
            <legend className="block text-sm font-medium mb-2">Pace per {unit}</legend>
            <div className="grid grid-cols-2 gap-2">
              {['Minutes', 'Seconds'].map((l, i) => (
                <div key={l}><label className="block text-xs text-muted-foreground mb-1" htmlFor={`pace-pace-${i}`}>{l}</label><input id={`pace-pace-${i}`} type="number" min="0" value={pace[i]} onChange={(e) => setPace(pace.map((t, j) => (j === i ? e.target.value : t)))} className={field} /></div>
              ))}
            </div>
          </fieldset>
        )}
      </div>

      {result && result.perKm < 80 && <p role="status" className="text-sm text-muted-foreground">That is over 45 km/h. Check the distance and the time.</p>}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Pace /km</p><p className="text-xl font-bold text-primary">{clock(result.perKm)}</p></div>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Pace /mile</p><p className="text-xl font-bold text-primary">{clock(result.perKm * KM_PER_MILE)}</p></div>
            {mode === 'distance'
              ? <div className={tile}><p className="text-xs text-muted-foreground">Distance</p><p className="text-lg font-bold">{decimal(result.km, 2)} km</p><p className="text-xs text-muted-foreground">{decimal(result.km / KM_PER_MILE, 2)} miles</p></div>
              : <div className={tile}><p className="text-xs text-muted-foreground">Total time</p><p className="text-lg font-bold">{clock(result.time)}</p></div>}
            <div className={tile}><p className="text-xs text-muted-foreground">Speed</p><p className="text-lg font-bold">{(3600 / result.perKm).toFixed(1)} km/h</p><p className="text-xs text-muted-foreground">{(3600 / result.perKm / KM_PER_MILE).toFixed(1)} mph</p></div>
          </div>

          {predictions.length > 0 && (
            <div className="rounded-xl border border-border p-4 text-sm">
              <p className="font-medium mb-2">Predicted times at other distances</p>
              <table className="w-full"><tbody>
                {predictions.map((r) => (
                  <tr key={r.label} className="border-b border-border/50 last:border-0"><td className="py-2">{r.label}</td><td className="py-2 text-right tabular-nums font-medium">{clock(riegel(result.time, result.km, r.km))}</td></tr>
                ))}
              </tbody></table>
              <p className="text-xs text-muted-foreground mt-2">Riegel formula. It assumes you have trained for the longer distance.{predictions.some((r) => r.km === MARATHON_KM) && ' Treat the marathon time as a best case: in a study of 2,303 runners it was at least 10 minutes too fast for half of them.'}</p>
            </div>
          )}

          {splits.length > 0 && (
            <details className="rounded-xl border border-border p-4 text-sm">
              <summary className="cursor-pointer font-medium">Split times for each {unit}</summary>
              <table className="w-full mt-3"><tbody>
                {splits.map((d) => (
                  <tr key={d} className="border-b border-border/50 last:border-0"><td className="py-1.5">{decimal(d, 2)} {unit === 'mile' && d !== 1 ? 'miles' : unit}</td><td className="py-1.5 text-right tabular-nums">{clock(d * perUnit * result.perKm)}</td></tr>
                ))}
              </tbody></table>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
