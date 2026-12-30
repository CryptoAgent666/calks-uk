import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const SLEEPER_LENGTH_MM = 2400
const SLEEPER_HEIGHT_MM = 200
const FRAME_M = 0.2 // two sleepers 100mm thick, one at each end
// Topsoil listed on 1 November 2026, before delivery: Wickes 25 L £4, Travis Perkins 600 L £109.98, B&Q marketplace 1,000 L £219.99
// The other small sizes are at the Wickes price of 16p a litre
const BAG_PRICE: Record<string, string> = { '25': '4', '40': '6.40', '50': '8', '60': '9.60', '100': '16', '600': '110', '1000': '220' }
const SOIL_T_PER_M3 = 1.3 // the topsoil calculator's working density; wet soil weighs more

// Cuts each side from 2.4m sleepers, reusing offcuts only where the next piece fits
function countSleepers(lengthM: number, widthM: number, courses: number) {
  const pieces: number[] = []
  for (const side of [lengthM, lengthM, widthM, widthM]) {
    let remaining = Math.round(side * 1000)
    while (remaining > 0) {
      const piece = Math.min(remaining, SLEEPER_LENGTH_MM)
      for (let c = 0; c < courses; c++) pieces.push(piece)
      remaining -= piece
    }
  }
  pieces.sort((a, b) => b - a)

  const offcuts: number[] = []
  for (const piece of pieces) {
    const fit = offcuts.findIndex(left => left >= piece)
    if (fit >= 0) offcuts[fit] -= piece
    else offcuts.push(SLEEPER_LENGTH_MM - piece)
  }
  return offcuts.length
}

// The corners go together two ways: the long sides over the ends, or the ends over the long sides. Fewer joints win
function frameSleepers(insideL: number, insideW: number, courses: number) {
  const pieces = (side: number) => Math.ceil(Math.round(side * 1000) / SLEEPER_LENGTH_MM)
  const [best] = [[insideL + FRAME_M, insideW], [insideL, insideW + FRAME_M]]
    .map(([a, b]) => ({ pieces: pieces(a) + pieces(b), sleepers: countSleepers(a, b, courses) }))
    .sort((x, y) => x.pieces - y.pieces || x.sleepers - y.sleepers)
  return best.sleepers
}

function calculate(outsideOrInsideL: number, outsideOrInsideW: number, depth: number, pricePerBag: number, bagLitres: number, outside: boolean) {
  const length = Math.max(0, outside ? outsideOrInsideL - FRAME_M : outsideOrInsideL)
  const width = Math.max(0, outside ? outsideOrInsideW - FRAME_M : outsideOrInsideW)
  const volumeM3 = length * width * (depth / 1000)
  const litres = volumeM3 * 1000
  const bags = Math.ceil(Math.round(litres * 1000) / 1000 / bagLitres)
  const cost = bags * pricePerBag
  const courses = Math.ceil(depth / SLEEPER_HEIGHT_MM)
  const sleepers = length > 0 && width > 0 && courses > 0 ? frameSleepers(length, width, courses) : 0
  // RHS mix for most beds: 7 parts topsoil, 3 organic matter, 2 sharp sand
  const mix = { topsoil: (litres * 7) / 12, organic: (litres * 3) / 12, sand: (litres * 2) / 12 }

  return { length, width, volumeM3, litres, bags, cost, courses, sleepers, mix }
}

export default function RaisedBedCalculator() {
  const [length, setLength] = useState('2.4')
  const [width, setWidth] = useState('1.2')
  const [depth, setDepth] = useState('300')
  const [price, setPrice] = useState('8')
  const [bagSize, setBagSize] = useState('50')
  const [measured, setMeasured] = useState('inside')
  // A small-bag price makes no sense for a bulk bag, so an untouched price follows the size
  const pickBag = (size: string) => {
    if (Object.values(BAG_PRICE).includes(price)) setPrice(BAG_PRICE[size] ?? '8')
    setBagSize(size)
  }

  const l = Math.min(100, parseFloat(length) || 0)
  const w = Math.min(100, parseFloat(width) || 0)
  const d = Math.min(3000, parseFloat(depth) || 0)
  const p = Math.max(0, parseFloat(price) || 0)
  const bs = parseFloat(bagSize) || 50
  const outside = measured === 'outside'
  const result = useMemo(() => calculate(l, w, d, p, bs, outside), [l, w, d, p, bs, outside])
  const entered = l > 0 && w > 0 && d > 0
  const metres = (v: number) => String(Math.round(v * 1000) / 1000)
  const message = !entered ? 'Enter the length, width and depth of the bed.'
    : Math.max(l, w) > 50 ? 'Length and width go in metres: 2.4, not 240.'
    : d < 50 || d > 2000 ? 'The depth goes in millimetres: 300, not 30 or 0.3.'
    : result.volumeM3 <= 0 ? 'The sleepers fill the whole bed at that size. Enter a larger outside length and width.' : ''

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Length (m)</label><input type="number" min="0.5" max="10" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Width (m)</label><input type="number" min="0.5" max="5" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Width (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Depth (mm)</label><input type="number" min="100" max="600" step="50" value={depth} onChange={(e) => setDepth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Depth (mm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Measured</label><select value={measured} onChange={(e) => setMeasured(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Measured"><option value="inside">Inside the frame</option><option value="outside">Outside the frame</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Bag Price (£)</label><input type="number" min="0" step="0.5" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Bag Price (£)" /></div>
        <div><label className="block text-sm font-medium mb-2">Bag Size (litres)</label><select value={bagSize} onChange={(e) => pickBag(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Bag Size (litres)"><option value="25">25L</option><option value="40">40L</option><option value="50">50L</option><option value="60">60L</option><option value="100">100L</option><option value="600">600L</option><option value="1000">1,000L</option></select></div>
      </div>

      {message && (
        <p className="text-sm text-destructive" role="alert">{message}</p>
      )}

      {!message && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Soil Needed</p><p className="text-xl font-bold text-primary">{Math.round(result.litres).toLocaleString('en-GB')} litres</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{bs.toLocaleString('en-GB')}L Bags</p><p className="text-lg font-bold">{result.bags}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Soil Cost</p><p className="text-lg font-bold">{formatCurrency(result.cost)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Sleepers (2.4m)</p><p className="text-lg font-bold">{result.sleepers}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            <p>RHS mix for most beds (7:3:2): {Math.round(result.mix.topsoil).toLocaleString('en-GB')} L topsoil, {Math.round(result.mix.organic).toLocaleString('en-GB')} L organic matter, {Math.round(result.mix.sand).toLocaleString('en-GB')} L sharp sand. Use sharp sand sold for gardening, which the RHS says is not the same as builders' sharp sand.</p>
            <p>The bags and cost are for one ready-mixed soil. {bs <= 100 && <>To mix your own from {bs} L bags, buy {Math.ceil(result.mix.topsoil / bs - 1e-9)} of topsoil and {Math.ceil(result.mix.organic / bs - 1e-9)} of compost or rotted manure, plus the sand. </>}The small bags start at about 16p a litre, what Wickes charges for topsoil in 25 L bags.</p>
            <p>Sleepers are 200 by 100 mm, in {result.courses} {result.courses === 1 ? 'course' : 'courses'} ({(result.courses * SLEEPER_HEIGHT_MM).toLocaleString('en-GB')} mm high), with offcuts reused where they fit. This bed is {metres(result.length)} by {metres(result.width)} m inside and {metres(result.length + FRAME_M)} by {metres(result.width + FRAME_M)} m outside. Nothing is added for saw cuts.</p>
            <p>At about {SOIL_T_PER_M3} tonnes per m³ this soil weighs {(result.volumeM3 * SOIL_T_PER_M3).toFixed(2)} tonnes, and more when wet. Get an engineer to check before you put a bed on a roof, balcony or deck.</p>
            <p>The RHS says 300 mm is deep enough for dwarf bulbs, salad leaves and strawberries, and that most other plants benefit from 450 mm or more. It also says to fill the bed to 5 cm below the rim, leave it a couple of weeks to settle, then top it up.</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {[{l:'4x4ft',lm:1.2,wm:1.2},{l:'8x4ft',lm:2.4,wm:1.2},{l:'6x3ft',lm:1.8,wm:0.9},{l:'10x4ft',lm:3,wm:1.2}].map(p => (
          <button key={p.l} onClick={() => {setLength(p.lm.toString()); setWidth(p.wm.toString())}} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">{p.l}</button>
        ))}
      </div>
    </div>
  )
}
