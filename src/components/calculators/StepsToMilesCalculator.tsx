import { useState, useMemo } from 'react'

const MIN_HEIGHT_CM = 100
const MAX_HEIGHT_CM = 220

// Walking at about 100 steps a minute is 3 METs (British Journal of Sports Medicine 2018, PMID 29858465; the 2024
// Compendium of Physical Activities gives 3.0 for 2.5 mph), and 1 MET is 1 kcal per kg of body weight an hour
const METS = 3

function calculate(steps: number, heightCm: number, gender: string, weightKg: number) {
  // Step length: rule-of-thumb 41.5% of height for men, 41.3% for women
  const stepLengthCm = gender === 'male' ? heightCm * 0.415 : heightCm * 0.413
  const distanceKm = (steps * stepLengthCm) / 100000
  const distanceMiles = distanceKm * 0.621371
  const minutesWalking = steps / 100 // ~100 steps/minute average
  const calories = METS * weightKg * (minutesWalking / 60)

  return { distanceKm, distanceMiles, stepLengthCm, calories, minutesWalking }
}

// Accepts 10000, 10,000 and 10 000. Anything else counts as no valid entry.
function parseSteps(raw: string) {
  const cleaned = raw.replace(/[,\s]/g, '')
  return /^\d+$/.test(cleaned) ? parseInt(cleaned, 10) : 0
}

// Accepts 170, 170 cm, 5'7, 5'7", 5 ft 7 and 5ft7in
function parseHeight(raw: string) {
  const imperial = raw.trim().toLowerCase().match(/^(\d)\s*(?:'|’|ft|feet|foot)\s*(\d{1,2}(?:\.\d+)?)?/)
  const value = imperial ? (Number(imperial[1]) * 12 + Number(imperial[2] ?? 0)) * 2.54 : parseFloat(raw)
  return value >= MIN_HEIGHT_CM && value <= MAX_HEIGHT_CM ? value : 0
}

// Accepts 70, 70 kg, 70,5, 11st 4, 11 stone and 154lb
function parseWeight(raw: string) {
  const t = raw.trim().toLowerCase().replace(',', '.')
  const st = t.match(/^(\d+(?:\.\d+)?)\s*(?:stones?|st)\.?\s*(\d+(?:\.\d+)?)?/)
  const lb = t.match(/^(\d+(?:\.\d+)?)\s*(?:lbs?|pounds?)/)
  const value = st ? (Number(st[1]) * 14 + Number(st[2] ?? 0)) * 0.45359237 : lb ? Number(lb[1]) * 0.45359237 : parseFloat(t)
  return value >= 20 && value <= 350 ? value : 0
}

export default function StepsToMilesCalculator() {
  const [steps, setSteps] = useState('10000')
  const [height, setHeight] = useState('170')
  const [gender, setGender] = useState('male')
  const [weight, setWeight] = useState('70')

  const s = parseSteps(steps)
  const h = parseHeight(height)
  const w = parseWeight(weight)
  const result = useMemo(() => calculate(s, h, gender, w), [s, h, gender, w])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Steps</label><input type="text" inputMode="numeric" value={steps} onChange={(e) => setSteps(e.target.value)} placeholder="10,000" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Steps" />
          <div className="flex gap-2 mt-2">{[5000, 8000, 10000, 15000, 20000].map(v => <button key={v} type="button" onClick={() => setSteps(v.toString())} className="px-2 py-1 rounded-lg bg-muted text-xs font-medium hover:bg-accent">{(v/1000).toFixed(0)}K</button>)}</div></div>
        <div><label className="block text-sm font-medium mb-2">Height (cm or feet)</label><input type="text" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="170 or 5'7" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Height in centimetres, or feet and inches" /></div>
        <div><label htmlFor="steps-weight" className="block text-sm font-medium mb-2">Weight (kg or stone, for calories)</label><input id="steps-weight" type="text" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="70" className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        <div><label className="block text-sm font-medium mb-2">Gender</label><div className="grid grid-cols-2 gap-2"><button type="button" aria-pressed={gender === 'male'} onClick={() => setGender('male')} className={`px-4 py-3 rounded-xl text-sm font-medium border ${gender === 'male' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>Male</button><button type="button" aria-pressed={gender === 'female'} onClick={() => setGender('female')} className={`px-4 py-3 rounded-xl text-sm font-medium border ${gender === 'female' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>Female</button></div></div>
      </div>

      {h === 0 && <p className="text-sm text-destructive">Enter a height between {MIN_HEIGHT_CM} and {MAX_HEIGHT_CM} cm, or in feet and inches, such as 5&rsquo;7.</p>}
      {weight.trim() !== '' && w === 0 && <p className="text-sm text-destructive">Enter a weight between 20 and 350 kg, or in stones and pounds, such as 11st 4.</p>}
      {h > 0 && steps.trim() !== '' && s === 0 && <p className="text-sm text-destructive">Enter your steps as a whole number above 0.</p>}

      {s > 0 && h > 0 && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Miles</p><p className="text-xl font-bold text-primary">{result.distanceMiles.toFixed(2)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Kilometres</p><p className="text-lg font-bold">{result.distanceKm.toFixed(2)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Calories (estimate)</p><p className="text-lg font-bold">{w > 0 ? Math.round(result.calories) : 'Add weight'}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Walking Time</p><p className="text-lg font-bold">{Math.round(result.minutesWalking)} min</p></div>
          </div>
          <p className="text-xs text-muted-foreground">Step length {result.stepLengthCm.toFixed(1)} cm. Walking time assumes 100 steps a minute. Calories are 3 kcal per kg of body weight for each hour at that pace, and include the energy you would use at rest.</p>
        </div>
      )}
    </div>
  )
}
