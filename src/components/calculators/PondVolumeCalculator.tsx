import { useState, useMemo } from 'react'
import { useUnitSwitch } from '@/components/keep-typed'

type Shape = 'rectangle' | 'circle' | 'oval'
type Unit = 'm' | 'ft'

const M_PER_FT = 0.3048
const MAX_SIDE_M = 50
const MAX_DEPTH_M = 5

function calculate(shape: Shape, length: number, width: number, depth: number, maxDepth: number, overlap: number) {
  let volumeM3: number
  switch (shape) {
    case 'rectangle': volumeM3 = length * width * depth; break
    case 'circle': volumeM3 = Math.PI * Math.pow(length / 2, 2) * depth; break // length = diameter
    case 'oval': volumeM3 = Math.PI * (length / 2) * (width / 2) * depth; break
  }

  const litres = volumeM3 * 1000
  const gallons = litres * 0.219969
  const linerLength = length + 2 * maxDepth + 2 * overlap
  const linerWidth = (shape === 'circle' ? length : width) + 2 * maxDepth + 2 * overlap

  return { volumeM3, litres, gallons, linerLength, linerWidth, linerArea: linerLength * linerWidth }
}

/** Sizes as typed, in the chosen unit; overlap in cm. Results are always metric. */
export function assess(shape: Shape, length: string, width: string, depth: string, deepest: string, unit: Unit = 'm', overlapCm = 30) {
  const k = unit === 'ft' ? M_PER_FT : 1
  const l = (parseFloat(length) || 0) * k
  const w = (parseFloat(width) || 0) * k
  const d = (parseFloat(depth) || 0) * k
  const m = (parseFloat(deepest) || 0) * k
  const deepestEntered = deepest.trim() !== ''

  let error: string | null = null
  if (l <= 0 || d <= 0 || (shape !== 'circle' && w <= 0)) error = 'Enter each measurement as a number above zero.'
  else if (l > MAX_SIDE_M || (shape !== 'circle' && w > MAX_SIDE_M) || d > MAX_DEPTH_M || m > MAX_DEPTH_M) {
    error = unit === 'm'
      ? 'That is too big for a garden pond. Enter metres, not centimetres: 60 cm is 0.6.'
      : 'That is too big for a garden pond. Enter feet, not inches: 18 inches is 1.5.'
  }
  else if (deepestEntered && m < d) error = 'The deepest point cannot be shallower than the average depth.'

  return { error, result: error ? null : calculate(shape, l, w, d, deepestEntered ? m : d, overlapCm / 100) }
}

const inputCls = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const toggleCls = (on: boolean) => `px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`

export default function PondVolumeCalculator() {
  const [shape, setShape] = useState<Shape>('rectangle')
  const [unit, setUnit] = useState<Unit>('m')
  const [length, setLength] = useState('3')
  const [width, setWidth] = useState('2')
  const [depth, setDepth] = useState('0.6')
  const [deepest, setDeepest] = useState('')
  const [overlap, setOverlap] = useState('30')

  const { error, result } = useMemo(() => assess(shape, length, width, depth, deepest, unit, parseFloat(overlap)), [shape, length, width, depth, deepest, unit, overlap])

  // Changing unit converts what is already typed, so 3 m becomes 9.8 ft rather than 3 ft
  const convertBox = useUnitSwitch()
  const switchUnit = (next: Unit) => {
    if (next === unit) return
    const conv = (box: string, value: string) => convertBox(box, value, (s) => {
      const v = parseFloat(s)
      return Number.isFinite(v) ? String(Number((next === 'ft' ? v / M_PER_FT : v * M_PER_FT).toFixed(2))) : s
    })
    setLength(conv('length', length)); setWidth(conv('width', width)); setDepth(conv('depth', depth)); setDeepest(conv('deepest', deepest))
    setUnit(next)
  }

  const field = (label: string, value: string, set: (v: string) => void, placeholder?: string) => (
    <div><label className="block text-sm font-medium mb-2">{label}</label><input type="number" min="0" step="any" value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} className={inputCls} aria-label={label} /></div>
  )

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-2">
        {([{v:'rectangle' as Shape,l:'Rectangle'},{v:'circle' as Shape,l:'Circle'},{v:'oval' as Shape,l:'Oval'}]).map(o => (
          <button aria-pressed={shape === o.v} key={o.v} type="button" onClick={() => setShape(o.v)} className={toggleCls(shape === o.v)}>{o.l}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(['m', 'ft'] as Unit[]).map(u => (
          <button aria-pressed={unit === u} key={u} type="button" onClick={() => switchUnit(u)} className={toggleCls(unit === u)}>{u === 'm' ? 'Metres' : 'Feet'}</button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {field(shape === 'circle' ? `Diameter (${unit})` : `Length (${unit})`, length, setLength)}
        {shape !== 'circle' && field(`Width (${unit})`, width, setWidth)}
        {field(`Average Depth (${unit})`, depth, setDepth)}
        {field(`Deepest Point (${unit}, optional)`, deepest, setDeepest, 'for the liner')}
        <div><label className="block text-sm font-medium mb-2">Liner Overlap Each Side</label><select value={overlap} onChange={(e) => setOverlap(e.target.value)} className={inputCls} aria-label="Liner Overlap Each Side"><option value="30">30 cm</option><option value="50">50 cm</option></select></div>
      </div>

      <p className="text-xs text-muted-foreground">Sloping sides or shelves? Measure the depth at 8 to 10 evenly spaced points, including near the edges, and use the average. The deepest point on its own gives too many litres, and too strong a dose of any treatment.</p>

      {error && (
        <div role="alert" className="rounded-xl border border-border p-4 text-sm text-muted-foreground">{error}</div>
      )}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-blue-100 dark:bg-blue-950 p-4 text-center"><p className="text-xs text-muted-foreground">Volume</p><p className="text-xl font-bold text-blue-700 dark:text-blue-400">{Math.round(result.litres).toLocaleString('en-GB')} litres</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Imperial Gallons</p><p className="text-lg font-bold">{Math.round(result.gallons).toLocaleString('en-GB')}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Pump for a Fish Pond</p><p className="text-lg font-bold">{Math.round(result.litres).toLocaleString('en-GB')} LPH</p><p className="text-xs text-muted-foreground">whole pond every hour</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Liner Size</p><p className="text-lg font-bold">{result.linerLength.toFixed(1)} x {result.linerWidth.toFixed(1)}m</p>{unit === 'ft' && <p className="text-xs text-muted-foreground">{(result.linerLength / M_PER_FT).toFixed(1)} x {(result.linerWidth / M_PER_FT).toFixed(1)} ft</p>}</div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-2">
            <p>The liner adds twice the deepest point (or the average depth, if you leave that blank) plus the overlap on each side. Check the overlap your supplier advises before ordering. A pump moves less water the higher it has to lift it, so check the maker's chart for the flow at the height of your filter or waterfall. A wildlife pond without fish does not need a pump or filter.</p>
            <p className="font-medium text-foreground">Children can drown in a few centimetres of water. If young children use or visit the garden, fence the pond, cover it with a rigid metal grille or wait until they are older.</p>
          </div>
        </div>
      )}
    </div>
  )
}
