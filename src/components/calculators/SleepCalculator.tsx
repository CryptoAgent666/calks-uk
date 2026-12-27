import { useState, useMemo } from 'react'

const SLEEP_CYCLE = 90 // minutes
const FALL_ASLEEP = 15 // minutes average
type Age = 'adult' | 'teen' | 'child'
// Adults: NHS, 7 to 9 hours. Under 18: US National Sleep Foundation, because the NHS gives one range of 9 to 13 hours for all children.
const AGES: Record<Age, { label: string; min: number; max: number; most: number; fewest: number }> = {
  adult: { label: 'Adult, 18 or over', min: 7, max: 9, most: 6, fewest: 3 },
  teen: { label: 'Teenager, 14 to 17', min: 8, max: 10, most: 6, fewest: 4 },
  child: { label: 'Child, 6 to 13', min: 9, max: 11, most: 7, fewest: 5 },
}
const inRange = (cycles: number, age: Age) => {
  const hours = (cycles * SLEEP_CYCLE) / 60
  return hours >= AGES[age].min && hours <= AGES[age].max
}
const qualityFor = (cycles: number, age: Age) => (inRange(cycles, age) ? `Within ${AGES[age].min} to ${AGES[age].max} hours` : 'Short')

function calculateBedtimes(wakeTime: string, age: Age) {
  if (!wakeTime) return []
  const [h, m] = wakeTime.split(':').map(Number)
  const wakeMinutes = h * 60 + m

  const bedtimes = []
  for (let cycles = AGES[age].most; cycles >= AGES[age].fewest; cycles--) {
    const sleepNeeded = cycles * SLEEP_CYCLE + FALL_ASLEEP
    let bedMinutes = wakeMinutes - sleepNeeded
    if (bedMinutes < 0) bedMinutes += 24 * 60
    const hours = Math.floor(bedMinutes / 60) % 24
    const mins = bedMinutes % 60
    const sleepHours = (cycles * SLEEP_CYCLE) / 60
    bedtimes.push({
      time: `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`,
      cycles,
      sleepHours,
      quality: qualityFor(cycles, age),
      ok: inRange(cycles, age),
    })
  }
  return bedtimes
}

function calculateWakeTimes(bedTime: string, age: Age) {
  if (!bedTime) return []
  const [h, m] = bedTime.split(':').map(Number)
  const bedMinutes = h * 60 + m + FALL_ASLEEP

  const wakeTimes = []
  for (let cycles = AGES[age].fewest; cycles <= AGES[age].most; cycles++) {
    const sleepDuration = cycles * SLEEP_CYCLE
    let wakeMinutes = bedMinutes + sleepDuration
    if (wakeMinutes >= 24 * 60) wakeMinutes -= 24 * 60
    const hours = Math.floor(wakeMinutes / 60) % 24
    const mins = wakeMinutes % 60
    wakeTimes.push({
      time: `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`,
      cycles,
      sleepHours: sleepDuration / 60,
      quality: qualityFor(cycles, age),
      ok: inRange(cycles, age),
    })
  }
  return wakeTimes
}

export default function SleepCalculator() {
  const [mode, setMode] = useState<'wake' | 'bed'>('wake')
  const [age, setAge] = useState<Age>('adult')
  const [wakeTime, setWakeTime] = useState('07:00')
  const [bedTime, setBedTime] = useState('23:00')

  const bedtimes = useMemo(() => calculateBedtimes(wakeTime, age), [wakeTime, age])
  const wakeTimes = useMemo(() => calculateWakeTimes(bedTime, age), [bedTime, age])
  const times = mode === 'wake' ? bedtimes : wakeTimes

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        <button aria-pressed={mode === 'wake'} onClick={() => setMode('wake')} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${mode === 'wake' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>I need to wake up at...</button>
        <button aria-pressed={mode === 'bed'} onClick={() => setMode('bed')} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${mode === 'bed' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>I'm going to bed at...</button>
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Who is it for?</label>
        <select value={age} onChange={(e) => setAge(e.target.value as Age)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-base font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Who is it for?">
          {(Object.keys(AGES) as Age[]).map((k) => <option key={k} value={k}>{AGES[k].label}</option>)}
        </select>
      </div>

      {mode === 'wake' ? (
        <div>
          <label className="block text-sm font-medium mb-2">Wake-up Time</label>
          <input type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Wake-up Time" />
        </div>
      ) : (
        <div>
          <label className="block text-sm font-medium mb-2">Bedtime</label>
          <input type="time" value={bedTime} onChange={(e) => setBedTime(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Bedtime" />
        </div>
      )}

      {times.length === 0 && <p className="text-sm text-destructive" role="alert">Enter a time to see the results.</p>}

      {times.length > 0 && <div className="space-y-3 animate-fade-in-up">
        <h3 className="text-sm font-semibold">{mode === 'wake' ? 'Go to bed at:' : 'Set your alarm for:'}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {times.map((t) => (
            <div key={t.cycles} className={`rounded-xl p-4 text-center ${t.ok ? 'bg-green-100 dark:bg-green-950 border-2 border-green-300 dark:border-green-800' : 'border border-border'}`}>
              <p className="text-2xl font-bold">{t.time}</p>
              <p className="text-xs text-muted-foreground mt-1">{t.sleepHours}h &middot; {t.cycles} cycles</p>
              <p className={`text-xs font-medium mt-1 ${t.ok ? 'text-green-700 dark:text-green-400' : 'text-muted-foreground'}`}>{t.quality}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground text-center">{age === 'adult' ? 'The NHS says adults need 7 to 9 hours.' : `The US National Sleep Foundation gives ${AGES[age].min} to ${AGES[age].max} hours at this age. The NHS says children and teenagers usually need more sleep than adults.`} The 90-minute cycle is a rule of thumb, not NHS guidance, and real cycles vary. Includes {FALL_ASLEEP} minutes to fall asleep. Do not drive if you feel sleepy.</p>
      </div>}
    </div>
  )
}
