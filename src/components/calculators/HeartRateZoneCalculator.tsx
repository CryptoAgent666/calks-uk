import { useState, useMemo } from 'react'

const MIN_AGE = 18
const MAX_AGE = 90
const MIN_RESTING = 30
const MAX_RESTING = 120
const MIN_MAX_HR = 90
const MAX_MAX_HR = 230
// Below this the zones are only a beat or two wide and mean nothing
const MIN_RESERVE = 40

type MaxSource = 'age220' | 'tanaka' | 'measured'
type Method = 'reserve' | 'percentMax'

export function maxFor(source: MaxSource, age: number, measured: number) {
  if (source === 'tanaka') return Math.round(208 - 0.7 * age) // Tanaka 2001
  if (source === 'measured') return Math.round(measured)
  return 220 - age
}

function calculate(maxHR: number, restingHR: number, method: Method) {
  const hrReserve = maxHR - restingHR
  const at = (share: number) => Math.round(method === 'reserve' ? restingHR + hrReserve * share : maxHR * share)
  const onReserve = (share: number) => Math.round(restingHR + hrReserve * share)

  const zones = [
    { name: 'Zone 1 — Easy', min: 0.50, max: 0.60, color: 'bg-blue-100 dark:bg-blue-950', textColor: 'text-blue-700 dark:text-blue-400', benefit: 'Warm-up, recovery' },
    { name: 'Zone 2 — Aerobic', min: 0.60, max: 0.70, color: 'bg-green-100 dark:bg-green-950', textColor: 'text-green-700 dark:text-green-400', benefit: 'Endurance base' },
    { name: 'Zone 3 — Tempo', min: 0.70, max: 0.80, color: 'bg-yellow-100 dark:bg-yellow-950', textColor: 'text-yellow-700 dark:text-yellow-400', benefit: 'Aerobic fitness improvement' },
    { name: 'Zone 4 — Threshold', min: 0.80, max: 0.90, color: 'bg-orange-100 dark:bg-orange-950', textColor: 'text-orange-700 dark:text-orange-400', benefit: 'Speed endurance, lactate threshold' },
    { name: 'Zone 5 — Maximum', min: 0.90, max: 1.00, color: 'bg-red-100 dark:bg-red-950', textColor: 'text-red-700 dark:text-red-400', benefit: 'Maximum effort, sprinting' },
  ].map(z => ({ ...z, hrMin: at(z.min), hrMax: at(z.max) }))

  // American College of Sports Medicine: moderate is 40 to 59% of reserve, vigorous 60 to 89%
  const moderate = [onReserve(0.4), onReserve(0.59)]
  const vigorous = [onReserve(0.6), onReserve(0.89)]
  // Zone 2 as Garmin and Polar define it: 60 to 70% of maximum
  const watchZone2 = [Math.round(maxHR * 0.6), Math.round(maxHR * 0.7)]
  return { maxHR, hrReserve, zones, moderate, vigorous, watchZone2 }
}

export function assess(age: string, resting: string, source: MaxSource = 'age220', measured = '', method: Method = 'reserve') {
  const a = parseInt(age) || 0
  const r = parseInt(resting) || 0
  const m = parseInt(measured) || 0
  const maxHR = maxFor(source, a, m)
  // Shares of maximum do not use the resting rate, so it may be left blank there
  const hasResting = !(method === 'percentMax' && resting.trim() === '')
  let error: string | null = null
  if (a < MIN_AGE || a > MAX_AGE) error = `These zones use adult estimates, so enter an age from ${MIN_AGE} to ${MAX_AGE}. Under 18? Ask a GP or coach rather than using these figures.`
  else if (hasResting && (r < MIN_RESTING || r > MAX_RESTING)) error = `Enter a resting heart rate from ${MIN_RESTING} to ${MAX_RESTING} BPM${method === 'reserve' ? '. If you do not know yours, set "Zones as a share of" to maximum heart rate, which does not need it.' : ', or leave the box empty.'}`
  else if (source === 'measured' && (m < MIN_MAX_HR || m > MAX_MAX_HR)) error = `Enter your measured maximum, from ${MIN_MAX_HR} to ${MAX_MAX_HR} BPM.`
  else if (hasResting && maxHR - r < MIN_RESERVE) error = `A resting rate of ${r} is too close to a maximum of ${maxHR} for zones to mean anything. Check the resting rate, and speak to a GP if it is always this high.`
  return { error, hasResting, fastResting: r > 100 && r <= MAX_RESTING, result: error ? null : calculate(maxHR, r, method) }
}

const fieldCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function HeartRateZoneCalculator() {
  const [age, setAge] = useState('30')
  const [resting, setResting] = useState('65')
  const [source, setSource] = useState<MaxSource>('age220')
  const [measured, setMeasured] = useState('')
  const [method, setMethod] = useState<Method>('reserve')

  const { error, hasResting, fastResting, result } = useMemo(() => assess(age, resting, source, measured, method), [age, resting, source, measured, method])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Age</label><input type="number" min={MIN_AGE} max={MAX_AGE} value={age} onChange={(e) => setAge(e.target.value)} className={fieldCls} aria-label="Age" /></div>
        <div><label className="block text-sm font-medium mb-2">Resting Heart Rate (BPM)</label><input type="number" min={MIN_RESTING} max={MAX_RESTING} value={resting} onChange={(e) => setResting(e.target.value)} className={fieldCls} aria-label="Resting Heart Rate (BPM)" /><p className="text-xs text-muted-foreground mt-1">{method === 'percentMax' ? 'Not needed for this method' : 'Measure first thing in the morning'}</p></div>
        <div>
          <label className="block text-sm font-medium mb-2">Maximum heart rate</label>
          <select value={source} onChange={(e) => setSource(e.target.value as MaxSource)} className={`${fieldCls} !text-base`} aria-label="Maximum heart rate">
            <option value="age220">220 minus age (most common)</option>
            <option value="tanaka">208 minus 0.7 x age (Tanaka)</option>
            <option value="measured">I have a measured maximum</option>
          </select>
          {source === 'measured' && <input type="number" min={MIN_MAX_HR} max={MAX_MAX_HR} value={measured} onChange={(e) => setMeasured(e.target.value)} className={`${fieldCls} mt-2`} aria-label="Measured maximum heart rate (BPM)" />}
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Zones as a share of</label>
          <select value={method} onChange={(e) => setMethod(e.target.value as Method)} className={`${fieldCls} !text-base`} aria-label="Zones as a share of">
            <option value="reserve">Heart rate reserve (Karvonen)</option>
            <option value="percentMax">Maximum heart rate</option>
          </select>
          <p className="text-xs text-muted-foreground mt-1">Match your watch or training plan</p>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-border p-4 text-sm text-muted-foreground">{error}</div>
      )}
      {fastResting && (
        <div role="alert" className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4 text-sm">A resting rate above 100 BPM is too fast for most people. The British Heart Foundation says to make an appointment with your GP.</div>
      )}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`grid ${hasResting ? 'grid-cols-2' : 'grid-cols-1'} gap-3`}>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">{source === 'measured' ? 'Your Max Heart Rate' : 'Estimated Max Heart Rate'}</p><p className="text-2xl font-bold text-primary">{result.maxHR} BPM</p></div>
            {hasResting && <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Heart Rate Reserve</p><p className="text-2xl font-bold">{result.hrReserve} BPM</p></div>}
          </div>
          <div className="space-y-2">
            {result.zones.map(z => (
              <div key={z.name} className={`rounded-xl ${z.color} p-4 flex items-center justify-between gap-3`}>
                <div><p className={`text-sm font-semibold ${z.textColor}`}>{z.name}</p><p className="text-xs text-muted-foreground">{z.benefit}</p></div>
                <p className={`shrink-0 whitespace-nowrap text-xl font-bold font-mono ${z.textColor}`}>{z.hrMin}–{z.hrMax}</p>
              </div>
            ))}
          </div>
          {hasResting && <div className="rounded-xl border border-border p-4 text-sm space-y-1">
            <p className="font-medium">For the NHS weekly target</p>
            <p className="text-muted-foreground">Moderate activity (150 minutes a week): about {result.moderate[0]} to {result.moderate[1]} BPM. Vigorous activity (75 minutes a week): about {result.vigorous[0]} to {result.vigorous[1]} BPM. If the number and the talk test disagree, go by the talk test.</p>
          </div>}
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">{method === 'reserve'
            ? `Zones use the Karvonen formula: a percentage of your heart rate reserve added to your resting rate. Garmin and Polar use a percentage of maximum heart rate instead, and on that scale your Zone 2 is ${result.watchZone2[0]} to ${result.watchZone2[1]} BPM. If you cannot talk in full sentences in Zone 2, use the lower figures.`
            : 'Zones are a straight percentage of your maximum heart rate, so your resting rate does not change them.'}{source === 'measured' ? '' : ' Age formulas are out by more than about 11 BPM for one person in three.'}</div>
        </div>
      )}

      <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4 text-sm space-y-2">
        <p>For adults only, and an estimate rather than a measurement. If you have a heart condition, or have not exercised for some time, ask your GP or specialist what is safe for you. Beta blockers and some other heart medicines slow your heartbeat, so these zones may not fit if you take them. If you are pregnant, ask your midwife what is safe and do not start new vigorous activity.</p>
        <p>Stop if you get chest pain, or feel faint or unusually breathless. Call 999 if chest pain does not go away, spreads to your arm, neck, jaw, stomach or back, or comes with sweating, sickness, light-headedness or shortness of breath.</p>
      </div>
    </div>
  )
}
