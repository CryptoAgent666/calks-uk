import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type BrickSize = 'standard' | 'engineering73' | 'modular'
const SIZES: Record<BrickSize, { w: number; h: number; name: string }> = {
  standard: { w: 215, h: 65, name: 'Standard (215x102.5x65mm)' },
  engineering73: { w: 215, h: 73, name: '73mm (215x102.5x73mm)' },
  modular: { w: 190, h: 90, name: 'Modular (190x90x90mm)' },
}

type WallThickness = 'half' | 'full'
const SKINS: Record<WallThickness, number> = { half: 1, full: 2 }
// Tallest free-standing wall without piers, in mm, in the windiest zone and in the calmest one.
// GOV.UK, "Your garden walls: better to be safe", 1/2 brick and 1 brick columns.
const SAFE_WALL: Record<WallThickness, { name: string; windy: number; calm: number }> = {
  half: { name: 'half-brick', windy: 375, calm: 525 },
  full: { name: 'one-brick (215 mm)', windy: 1075, calm: 1450 },
}

// Approved Document A: a strip foundation is at least 0.45 m deep and 150 mm thick, which leaves 0.3 m of wall in the ground
const COURSES_BELOW_M = 0.3

function calculate(wallLength: number, wallHeight: number, openings: number, brickSize: BrickSize, thickness: WallThickness, mortar: number, wastePct: number, pricePerBrick: number) {
  const brick = SIZES[brickSize]
  const wallArea = wallLength * wallHeight - openings
  // Standard: ~60 bricks per m² for half-brick wall, ~120 for full-brick
  const brickW = (brick.w + mortar) / 1000
  const brickH = (brick.h + mortar) / 1000
  const bricksPerM2 = SKINS[thickness] / (brickW * brickH)
  const bricksRaw = wallArea * bricksPerM2
  const bricksNeeded = Math.ceil(bricksRaw * (1 + wastePct / 100) - 1e-9)
  const cost = bricksNeeded * pricePerBrick
  // Mortar: ~1kg per brick at 4:1 sand to cement, so 800g sand and 200g cement a brick
  const sandKg = Math.ceil(bricksNeeded * 0.8)
  const cementBags = Math.ceil(bricksNeeded / 125) // 200g x 125 bricks = one 25kg bag

  return { wallArea, bricksPerM2: Math.round(bricksPerM2), bricksNeeded, cost, sandKg, cementBags }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const toNumber = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

export default function BricksCalculator() {
  const [length, setLength] = useState('5')
  const [height, setHeight] = useState('2.4')
  const [below, setBelow] = useState('0')
  const [openings, setOpenings] = useState('3.6')
  const [size, setSize] = useState<BrickSize>('standard')
  const [thickness, setThickness] = useState<WallThickness>('half')
  const [waste, setWaste] = useState('5')
  const [price, setPrice] = useState('1.00')

  const l = toNumber(length)
  const h = toNumber(height)
  const depth = toNumber(below)
  const gaps = toNumber(openings)
  const wastePct = toNumber(waste)
  const problem = !(l > 0 && l <= 500 && h > 0 && h <= 20) ? 'Enter the wall length and height in metres, up to 500 m long and 20 m high.'
    : depth > 3 ? 'Enter the brickwork below ground in metres, up to 3 m. For 300 mm type 0.3.'
    : gaps >= l * h ? 'The openings are as big as the wall. Check the sizes.'
    : wastePct > 50 ? 'Enter wastage between 0% and 50%.' : ''
  const result = useMemo(() => (problem ? null : calculate(l, h + depth, gaps, size, thickness, 10, wastePct, toNumber(price))), [problem, l, h, depth, gaps, size, thickness, wastePct, price])
  const safe = SAFE_WALL[thickness]
  const heightMm = Math.round(h * 1000)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Wall Length (m)</label><input type="text" inputMode="decimal" value={length} onChange={(e) => setLength(e.target.value)} className={inputClass} aria-label="Wall Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Wall Height (m)</label><input type="text" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} className={inputClass} aria-label="Wall Height (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Openings Area (m²)</label><input type="text" inputMode="decimal" value={openings} onChange={(e) => setOpenings(e.target.value)} className={inputClass} aria-label="Openings Area (m²)" /></div>
        <div className="sm:col-span-2"><label className="block text-sm font-medium mb-2">Brick Type</label><select value={size} onChange={(e) => setSize(e.target.value as BrickSize)} className={inputClass} aria-label="Brick Type">{Object.entries(SIZES).map(([k,v]) => <option key={k} value={k}>{v.name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Wall Thickness</label><select value={thickness} onChange={(e) => setThickness(e.target.value as WallThickness)} className={inputClass} aria-label="Wall Thickness"><option value="half">Half-brick (single skin)</option><option value="full">Full-brick (double skin)</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Wastage (%)</label><input type="text" inputMode="decimal" value={waste} onChange={(e) => setWaste(e.target.value)} className={inputClass} aria-label="Wastage (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Price/Brick (£)</label><input type="text" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={inputClass} aria-label="Price/Brick (£)" /></div>
        <div><label className="block text-sm font-medium mb-2">Below Ground (m)</label><input type="text" inputMode="decimal" value={below} onChange={(e) => setBelow(e.target.value)} className={inputClass} aria-label="Below Ground (m)" /></div>
      </div>

      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}

      {result && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Bricks Needed</p><p className="text-xl font-bold text-primary">{result.bricksNeeded.toLocaleString('en-GB')}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Brick Cost</p><p className="text-lg font-bold">{toNumber(price) > 0 ? formatCurrency(result.cost) : 'Enter a price'}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Wall Area</p><p className="text-lg font-bold">{result.wallArea.toFixed(1)} m²</p></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Sand</p><p className="text-lg font-bold">{result.sandKg.toLocaleString('en-GB')} kg</p></div>
            <div className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">Cement (25kg bags)</p><p className="text-lg font-bold">{result.cementBags}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm">
            <p className="font-medium">If this is a free-standing garden wall</p>
            <p className="mt-1 text-muted-foreground">
              {heightMm <= safe.calm && size === 'modular' ? 'Modular bricks make a thinner wall than the government table covers, so keep it lower than the limits here. ' : heightMm > safe.calm ? `Do not build it ${h} m high at this thickness. ` : heightMm > safe.windy ? `At ${h} m it may be too high for its thickness, depending on how windy your area is. ` : `At ${h} m it is within the government's safe height for this thickness. `}
              Without piers, the limit for a {safe.name} wall is {safe.windy.toLocaleString('en-GB')} mm in the windiest parts of the UK and {safe.calm.toLocaleString('en-GB')} mm in the calmest. Get expert advice for a taller wall, or one that holds back soil or carries a heavy gate.
            </p>
            <p className="mt-2 text-muted-foreground">
              {depth > 0 ? `The bricks include ${Math.round(depth * 1000)} mm of wall below the ground. The height limits count from the ground up.` : `The bricks are counted from the ground up. The wall starts lower, on its foundation. For a foundation 450 mm deep and 150 mm thick, type 0.3 under Below Ground: it adds about ${calculate(l, COURSES_BELOW_M, 0, size, thickness, 10, wastePct, 0).bricksNeeded.toLocaleString('en-GB')} bricks.`}
            </p>
          </div>
          <p className="text-xs text-muted-foreground">Wet mortar can burn: wear waterproof gloves and wash off splashes straight away. Cutting bricks makes silica dust that damages the lungs, so use a saw with a water feed and wear a mask with a protection factor of 20 (FFP3).</p>
        </div>
      )}
    </div>
  )
}
