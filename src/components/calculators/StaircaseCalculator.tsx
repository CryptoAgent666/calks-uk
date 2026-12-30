import { useState, useMemo } from 'react'

// Limits for a stair inside one home. All four nations also cap the pitch at 42° and want 2R+G of 550-700mm.
// England: Approved Document K (2013), Table 1.1. Wales: Approved Document K, Table 1. Scotland: Technical
// Handbook, Domestic, April 2026, Table 4.3. Northern Ireland: Technical Booklet H (2012), Table 3.1.
type Nation = 'england' | 'wales' | 'scotland' | 'ni'
type Limits = { name: string; doc: string; minRise: number; maxRise: number; minGoing: number; maxGoing: number; maxRises: number }
const LIMITS: Record<Nation, Limits> = {
  england: { name: 'England', doc: 'Approved Document K', minRise: 150, maxRise: 220, minGoing: 220, maxGoing: 300, maxRises: 36 }, // 1.17, then a turn
  wales: { name: 'Wales', doc: 'Approved Document K (Wales)', minRise: 0, maxRise: 220, minGoing: 220, maxGoing: Infinity, maxRises: 36 }, // 1.14, then a turn
  scotland: { name: 'Scotland', doc: 'Domestic Technical Handbook, 4.3', minRise: 100, maxRise: 220, minGoing: 225, maxGoing: Infinity, maxRises: 16 }, // 4.3.4
  ni: { name: 'Northern Ireland', doc: 'Technical Booklet H', minRise: 75, maxRise: 220, minGoing: 220, maxGoing: Infinity, maxRises: 16 }, // 3.16
}
const HEADROOM = 2000 // mm, measured straight up from the pitch line

function calculate(floorHeightMm: number, riserHeight: number, goingDepth: number, upperFloorMm: number, limits: Limits) {
  // The small allowance stops floating point adding a riser when the height divides exactly
  const risers = Math.max(1, Math.ceil(floorHeightMm / riserHeight - 1e-9))
  const treads = risers - 1
  const totalGoing = (treads * goingDepth) / 1000 // in metres
  const actualRiser = floorHeightMm / risers
  const pitch = Math.atan(actualRiser / goingDepth) * (180 / Math.PI)
  // Along the pitch line, one rise and one going per tread: the same slope as the pitch shown
  const stringerLength = (treads * Math.sqrt(Math.pow(actualRiser, 2) + Math.pow(goingDepth, 2))) / 1000
  // The pitch line falls by one rise per going. Working back from the top nosing, it has to drop by the
  // headroom plus the thickness of the upper floor before the floor can pass over the stair.
  const opening = ((HEADROOM + upperFloorMm) * goingDepth) / actualRiser / 1000

  const riserOk = actualRiser >= limits.minRise && actualRiser <= limits.maxRise
  const goingOk = goingDepth >= limits.minGoing && goingDepth <= limits.maxGoing
  const pitchOk = pitch <= 42
  const flightOk = risers <= limits.maxRises // more rises than this need a landing
  // The rise and going must also fit together, so 2R+G counts towards the verdict
  const twiceRiserPlusGoing = 2 * actualRiser + goingDepth
  const twiceRiserPlusGoingOk = twiceRiserPlusGoing >= 550 && twiceRiserPlusGoing <= 700

  return { risers, treads, totalGoing, actualRiser, pitch, stringerLength, opening, riserOk, goingOk, pitchOk, flightOk, twiceRiserPlusGoing, twiceRiserPlusGoingOk, compliant: riserOk && goingOk && pitchOk && twiceRiserPlusGoingOk }
}

const range = (min: number, max: number) => (max === Infinity ? `at least ${min}mm` : min === 0 ? `up to ${max}mm` : `${min}-${max}mm`)

export default function StaircaseCalculator() {
  const [nation, setNation] = useState<Nation>('england')
  const [height, setHeight] = useState('2.6')
  const [riser, setRiser] = useState('200')
  const [going, setGoing] = useState('250')
  const [upperFloor, setUpperFloor] = useState('250')

  // Heights over 100 are millimetres: joiners work in mm, so 2600 means 2.6 m
  const typed = Math.max(0, parseFloat(height) || 0)
  const h = Math.round(typed > 100 ? typed : typed * 1000)
  const r = Math.max(0, parseFloat(riser) || 0)
  const g = Math.max(0, parseFloat(going) || 0)
  const f = Math.max(0, parseFloat(upperFloor) || 0)
  const limits = LIMITS[nation]
  const result = useMemo(() => calculate(h, r || 200, g || 250, f, limits), [h, r, g, f, limits])


  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Where is the home?</label><select value={nation} onChange={(e) => setNation(e.target.value as Nation)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Where is the home?">{(Object.keys(LIMITS) as Nation[]).map((k) => <option key={k} value={k}>{LIMITS[k].name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Floor-to-Floor Height (m)</label><input type="number" min="0" step="any" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Floor-to-Floor Height (m)" /><p className="text-xs text-muted-foreground mt-1">Finished floor to finished floor. 2600 (mm) works too.</p></div>
        <div><label className="block text-sm font-medium mb-2">Target Riser Height (mm)</label><input type="number" min="100" max="250" value={riser} onChange={(e) => setRiser(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Target Riser Height (mm)" /><p className="text-xs text-muted-foreground mt-1">{limits.name}: {range(limits.minRise, limits.maxRise)}</p></div>
        <div><label className="block text-sm font-medium mb-2">Going Depth (mm)</label><input type="number" min="150" max="400" value={going} onChange={(e) => setGoing(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Going Depth (mm)" /><p className="text-xs text-muted-foreground mt-1">{limits.name}: {range(limits.minGoing, limits.maxGoing)}</p></div>
        <div><label className="block text-sm font-medium mb-2">Upper Floor Thickness (mm)</label><input type="number" min="0" max="600" value={upperFloor} onChange={(e) => setUpperFloor(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Upper Floor Thickness (mm)" /><p className="text-xs text-muted-foreground mt-1">Ceiling to floor surface, for the headroom sum</p></div>
      </div>

      {h > 0 && (h < 1000 || h > 6000) && <p className="rounded-xl bg-muted/50 p-4 text-sm" role="status">Height read as {h / 1000} m. If that is wrong, type it in metres (2.6) or millimetres (2600).</p>}
      {h > 0 && !(r > 0 && g > 0) && <p className="rounded-xl bg-muted/50 p-4 text-sm">Enter a riser height and a going above zero.</p>}
      {h > 0 && r > 0 && g > 0 && (
        <div className="space-y-4 animate-fade-in-up">
          <div className={`rounded-xl p-3 text-center text-sm font-medium ${result.compliant && result.flightOk ? 'bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400' : 'bg-destructive/10 text-destructive'}`}>
            {result.compliant ? result.flightOk ? `Rise, going and pitch fit the limits for ${limits.name}` : `Needs a landing${limits.maxRises === 36 ? ' and a turn' : ''}: ${result.risers} rises, and the limit for one flight in ${limits.name} is ${limits.maxRises}` : `Outside the limits for a private stair in ${limits.name}`}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Risers</p><p className="text-xl font-bold text-primary">{result.risers}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Treads</p><p className="text-xl font-bold">{result.treads}</p></div>
            <div className={`rounded-xl p-4 text-center ${result.pitchOk ? 'bg-muted/50' : 'bg-destructive/10'}`}><p className="text-xs text-muted-foreground">Pitch</p><p className={`text-lg font-bold ${result.pitchOk ? '' : 'text-destructive'}`}>{!result.pitchOk && result.pitch < 42.05 ? 'Just over 42' : result.pitch.toFixed(1)}°</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Going</p><p className="text-lg font-bold">{result.totalGoing.toFixed(2)}m</p></div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Opening for 2 m Headroom</p><p className="text-lg font-bold">{Math.min(result.opening, Math.max(result.totalGoing, 0)).toFixed(2)}m</p></div>
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Actual Riser</p><p className={`text-lg font-bold ${result.riserOk ? '' : 'text-destructive'}`}>{result.actualRiser.toFixed(1)}mm</p></div>
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Stringer Length (pitch line)</p><p className="text-lg font-bold">{result.stringerLength.toFixed(2)}m</p></div>
          </div>

          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">{limits.name}: {limits.doc}</p>
            <p>Riser: {range(limits.minRise, limits.maxRise)} | Going: {range(limits.minGoing, limits.maxGoing)} | Max pitch: 42° | 2R+G: 550-700mm (yours: <span className={result.twiceRiserPlusGoingOk ? '' : 'font-semibold text-destructive'}>{+result.twiceRiserPlusGoing.toFixed(1)}mm</span>)</p>
            {!result.flightOk && <p className="mt-2">{limits.name} limits one flight to {limits.maxRises} rises, so split this stair with a landing{limits.maxRises === 36 && ' and a change of direction'}. The total going, stringer and opening above are for one straight flight and leave the landing out.</p>}
            <p className="mt-2">The opening is the shortest length of stairwell, measured back from the top step, that leaves 2 m above a straight flight. It assumes the ceiling and floor above are level. Stair width, handrails, landings and turns are not checked, so have building control{nation === 'scotland' ? ' (building standards in Scotland)' : ''} confirm the design before you order.</p>
          </div>
        </div>
      )}
    </div>
  )
}
