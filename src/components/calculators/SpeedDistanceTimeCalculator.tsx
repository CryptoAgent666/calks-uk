import { useState, useMemo } from 'react'
import { KM_PER_MILE, averageDrive, timeText } from '@/data/journey-times'
import { parseMath } from '@/utils'

type Mode = 'speed' | 'distance' | 'time'
type Units = 'miles' | 'km' | 'm'

// `seconds` is the time unit inside the speed: an hour for mph and km/h, one second for m/s
const UNITS: Record<Units, { label: string; speed: string; seconds: number; other: { speed: string; perSpeed: number; distance: string; perDistance: number } }> = {
  miles: { label: 'Miles, mph', speed: 'mph', seconds: 3600, other: { speed: 'km/h', perSpeed: KM_PER_MILE, distance: 'km', perDistance: KM_PER_MILE } },
  km: { label: 'km, km/h', speed: 'km/h', seconds: 3600, other: { speed: 'mph', perSpeed: 1 / KM_PER_MILE, distance: 'miles', perDistance: 1 / KM_PER_MILE } },
  m: { label: 'Metres, m/s', speed: 'm/s', seconds: 1, other: { speed: 'km/h', perSpeed: 3.6, distance: 'km', perDistance: 0.001 } },
}

// Time in and out is in seconds
function calculate(mode: Mode, speed: number, distance: number, time: number, unitSeconds: number) {
  if (mode === 'speed' && distance > 0 && time > 0) return { speed: distance / (time / unitSeconds), distance, time }
  if (mode === 'distance' && speed > 0 && time > 0) return { speed, distance: speed * (time / unitSeconds), time }
  if (mode === 'time' && speed > 0 && distance > 0) return { speed, distance, time: (distance / speed) * unitSeconds }
  return null
}

// A blank box counts as 0. NaN marks an entry that is not a number, and gets a message.
const read = (text: string) => (text.trim() === '' ? 0 : parseMath(text) ?? NaN)

// Says why there is no answer, using only the inputs the current mode shows
function inputProblem(mode: Mode, speed: number, distance: number, times: number[]) {
  const used = [...(mode === 'speed' ? [] : [speed]), ...(mode === 'distance' ? [] : [distance]), ...(mode === 'time' ? [] : times)]
  if (used.some(Number.isNaN)) return 'Enter plain numbers without units, such as 30, 1,000, 2.4 or 1/2.'
  if (used.some((v) => v < 0)) return 'Speed, distance and time cannot be negative.'
  if (mode !== 'speed' && speed === 0) return 'Enter a speed above 0.'
  if (mode !== 'distance' && distance === 0) return 'Enter a distance above 0.'
  if (mode !== 'time' && times.every((v) => v === 0)) return 'Enter a time above zero, in hours, minutes, seconds or a mix.'
  return null
}

// Two decimals, three below 10; very small values keep three significant figures
const fmt = (v: number) => v < 0.1 ? Number(v.toPrecision(3)).toString() : v.toLocaleString('en-GB', { maximumFractionDigits: v < 10 ? 3 : 2 })

// Most readers know the distance but not their average speed, so a time answer also shows these
const OTHER_SPEEDS = { miles: [10, 15, 20, 30, 40, 50, 60, 70], km: [20, 30, 50, 60, 80, 100, 120, 130] }

// The same limits as the table on the page: few drives stay on town roads for over 30 miles or rural ones for over 100
function averageDrives(miles: number) {
  const parts = [
    ...(miles <= 30 ? [`${averageDrive(miles, 'town')} on town A roads`] : []),
    ...(miles <= 100 ? [`${averageDrive(miles, 'rural')} on rural A roads`] : []),
    `${averageDrive(miles, 'trunk')} on motorways and trunk roads`,
  ]
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0]
}

const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const timeCls = 'w-16 rounded-lg border border-input bg-background px-2 py-3 text-center font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function SpeedDistanceTimeCalculator() {
  const [mode, setMode] = useState<Mode>('time')
  const [units, setUnits] = useState<Units>('miles')
  const [speed, setSpeed] = useState('60')
  const [distance, setDistance] = useState('150')
  const [hours, setHours] = useState('2')
  const [mins, setMins] = useState('30')
  const [secs, setSecs] = useState('')

  const u = UNITS[units]
  const s = read(speed)
  const d = read(distance)
  const [h, m, sec] = [read(hours), read(mins), read(secs)]
  const problem = inputProblem(mode, s, d, [h, m, sec])
  const result = useMemo(() => problem ? null : calculate(mode, s, d, h * 3600 + m * 60 + sec, u.seconds), [problem, mode, s, d, h, m, sec, u])
  const miles = units === 'km' ? d / KM_PER_MILE : d
  const tile = (highlight: boolean) => `rounded-xl p-4 text-center ${highlight ? 'bg-primary/10 border-2 border-primary' : 'border border-border'}`

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-2">
        {([{v:'time' as Mode,l:'Calculate Time'},{v:'speed' as Mode,l:'Calculate Speed'},{v:'distance' as Mode,l:'Calculate Distance'}]).map(o => (
          <button key={o.v} type="button" aria-pressed={mode === o.v} onClick={() => setMode(o.v)} className={`px-2 sm:px-4 py-2.5 rounded-xl text-sm font-medium border ${mode === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{o.l}</button>
        ))}
      </div>

      <div className="flex gap-2" role="group" aria-label="Units">
        {(Object.keys(UNITS) as Units[]).map((id) => (
          <button key={id} type="button" aria-pressed={units === id} onClick={() => setUnits(id)} className={`flex-1 px-2 sm:px-3 py-2 rounded-xl text-sm font-medium border ${units === id ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{UNITS[id].label}</button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {mode !== 'speed' && <div><label htmlFor="sdt-speed" className="block text-sm font-medium mb-2">Speed ({u.speed})</label><input id="sdt-speed" type="text" inputMode="decimal" value={speed} onChange={(e) => setSpeed(e.target.value)} className={inputCls} /></div>}
        {mode !== 'distance' && <div><label htmlFor="sdt-distance" className="block text-sm font-medium mb-2">Distance ({units})</label><input id="sdt-distance" type="text" inputMode="decimal" value={distance} onChange={(e) => setDistance(e.target.value)} className={inputCls} /></div>}
        {mode !== 'time' && (
          <div className="col-span-2">
            <p className="text-sm font-medium mb-2">Time (hours, minutes, seconds)</p>
            <div className="flex gap-2">
              {([['Hours', 'h', hours, setHours], ['Minutes', 'm', mins, setMins], ['Seconds', 's', secs, setSecs]] as [string, string, string, (v: string) => void][]).map(([name, unit, value, set]) => (
                <div key={name} className="flex items-center gap-1"><input type="text" inputMode="decimal" value={value} placeholder="0" onChange={(e) => set(e.target.value)} className={timeCls} aria-label={name} /><span className="text-sm">{unit}</span></div>
              ))}
            </div>
          </div>
        )}
      </div>

      {problem && (
        <div role="alert" className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          {problem}
        </div>
      )}

      {result && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-fade-in-up">
          <div className={tile(mode === 'time')}><p className="text-xs text-muted-foreground">Time</p><p className="text-xl font-bold">{units === 'm' && result.time < 600 ? `${fmt(result.time)} sec` : timeText(result.time)}</p><p className="text-xs text-muted-foreground">{units === 'm' ? `In minutes: ${fmt(result.time / 60)}` : `In minutes: ${fmt(result.time / 60)}, in hours: ${fmt(result.time / 3600)}`}</p></div>
          <div className={tile(mode === 'speed')}><p className="text-xs text-muted-foreground">Speed</p><p className="text-xl font-bold">{fmt(result.speed)} {u.speed}</p><p className="text-xs text-muted-foreground">{fmt(result.speed * u.other.perSpeed)} {u.other.speed}</p></div>
          <div className={tile(mode === 'distance')}><p className="text-xs text-muted-foreground">Distance</p><p className="text-xl font-bold">{fmt(result.distance)} {units === 'miles' && result.distance === 1 ? 'mile' : units}</p><p className="text-xs text-muted-foreground">{fmt(result.distance * u.other.perDistance)} {u.other.distance}</p></div>
        </div>
      )}
      {mode === 'time' && units !== 'm' && d > 0 && d <= 10000 && (
        <div className="rounded-xl border border-border p-4 text-sm space-y-3">
          <p className="font-medium text-center">{fmt(d)} {units === 'miles' && d === 1 ? 'mile' : units} at common speeds</p>
          <div className="grid grid-cols-4 gap-2 text-center">
            {OTHER_SPEEDS[units].map((v) => (
              <div key={v} className="rounded-lg bg-muted/50 px-1 py-2"><p className="text-xs text-muted-foreground">{v} {u.speed}</p><p className="font-semibold">{timeText((d / v) * 3600)}</p></div>
            ))}
          </div>
          {miles >= 0.5 && <p className="text-muted-foreground text-center">At average speeds in England, with traffic and junctions: about {averageDrives(miles)}.</p>}
        </div>
      )}
      {result && mode !== 'speed' && units !== 'm' && (
        <p className="text-xs text-muted-foreground text-center">An answer for one set speed assumes that you hold it all the way. Real drives average less, because of junctions, traffic and breaks.</p>
      )}

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground text-center">
        Speed = Distance ÷ Time &middot; Distance = Speed × Time &middot; Time = Distance ÷ Speed
      </div>
    </div>
  )
}
