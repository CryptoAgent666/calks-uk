import { useState, useMemo } from 'react'

type Mode = 'room' | 'walls' | 'area'

const num = (s: string) => parseFloat(s.replace(/[£,\s]/g, '')) || 0

// Litres are shown rounded up to 0.1 L, so 2.55 L never reads as a 2.5 L tin's worth.
const litres1 = (x: number) => (Math.ceil(x * 10 - 1e-9) / 10).toFixed(1)

// Whole tins only, 5 L tins first. The small tolerance stops float noise adding a tin (55 m² / 11 is 5.000000000000001 L, not 5).
function tins(litres: number) {
  const units = Math.ceil(litres / 2.5 - 1e-9)
  const fives = Math.floor(units / 2)
  const small = units % 2
  const label = [fives > 0 ? `${fives}\u00A0×\u00A05\u00A0L` : '', small > 0 ? '1\u00A0×\u00A02.5\u00A0L' : ''].filter(Boolean).join(' + ')
  return { bought: units * 2.5, label }
}

function calculate(wallArea: number, openings: number, ceilingArea: number, coats: number, coveragePerLitre: number) {
  const netArea = wallArea - openings
  const wallLitres = (netArea * coats) / coveragePerLitre
  const ceilingLitres = (ceilingArea * coats) / coveragePerLitre
  return { netArea, wallLitres, ceilingLitres, wallTins: tins(wallLitres), ceilingTins: tins(ceilingLitres), allTins: tins(wallLitres + ceilingLitres) }
}

export default function PaintCalculator() {
  const [mode, setMode] = useState<Mode>('room')
  const [length, setLength] = useState('4')
  const [roomWidth, setRoomWidth] = useState('3.5')
  const [height, setHeight] = useState('2.4')
  const [doors, setDoors] = useState('3.3')
  const [ceiling, setCeiling] = useState(false)
  const [width, setWidth] = useState('4')
  const [walls, setWalls] = useState('1')
  const [wallDoors, setWallDoors] = useState('0')
  const [area, setArea] = useState('40')
  const [coats, setCoats] = useState('2')
  const [coverage, setCoverage] = useState('11')

  const l = num(length)
  const rw = num(roomWidth)
  const h = num(height)
  const w = num(width)
  const n = Math.floor(num(walls))
  const c = Math.floor(num(coats))
  const cv = num(coverage)
  const wallArea = mode === 'room' ? 2 * (l + rw) * h : mode === 'walls' ? w * h * n : num(area)
  const openings = mode === 'room' ? num(doors) : mode === 'walls' ? num(wallDoors) : 0
  const ceilingArea = mode === 'room' && ceiling ? l * rw : 0

  const sizes = mode === 'room' ? [l, rw, h] : mode === 'walls' ? [w, h, n] : [num(area)]
  let message = ''
  if (sizes.some((s) => s <= 0) || c < 1) message = 'Enter every size and at least one coat, all above zero.'
  else if (mode !== 'area' && (h > 12 || (mode === 'room' ? Math.max(l, rw) : w) > 60)) message = 'Sizes are in metres: enter 2.4 for 2.4 m, not 240.'
  else if (cv <= 0) message = 'Enter the coverage from the tin, in m² per litre.'
  else if (cv > 25) message = 'Coverage is for one litre. If the tin gives an area for the whole tin, divide it by the litres in the tin.'
  else if (openings < 0) message = 'The door and window area cannot be below zero.'
  else if (openings >= wallArea) message = 'The doors and windows cover the whole wall. Check the sizes.'

  const result = useMemo(() => calculate(wallArea, openings, ceilingArea, c, cv), [wallArea, openings, ceilingArea, c, cv])
  const spare = Math.max(0, result.wallTins.bought - Number(litres1(result.wallLitres)))

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="col-span-2 sm:col-span-3"><label className="block text-sm font-medium mb-2">What are you painting?</label><select value={mode} onChange={(e) => setMode(e.target.value as Mode)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="What are you painting?"><option value="room">A whole room</option><option value="walls">One wall, or walls the same size</option><option value="area">I know the area in m²</option></select></div>
        {mode === 'room' && (
          <>
            <div><label className="block text-sm font-medium mb-2">Room Length (m)</label><input type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Room Length (m)" /></div>
            <div><label className="block text-sm font-medium mb-2">Room Width (m)</label><input type="number" min="0" step="0.1" value={roomWidth} onChange={(e) => setRoomWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Room Width (m)" /></div>
          </>
        )}
        {mode === 'walls' && (
          <>
            <div><label className="block text-sm font-medium mb-2">Wall Width (m)</label><input type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Wall Width (m)" /></div>
            <div><label className="block text-sm font-medium mb-2">Number of Walls</label><input type="number" min="1" max="20" value={walls} onChange={(e) => setWalls(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Number of Walls" /></div>
          </>
        )}
        {mode === 'area' ? (
          <div><label className="block text-sm font-medium mb-2">Area to Paint (m²)</label><input type="number" min="0" step="0.1" value={area} onChange={(e) => setArea(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Area to Paint (m²)" /></div>
        ) : (
          <>
            <div><label className="block text-sm font-medium mb-2">Wall Height (m)</label><input type="number" min="0" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Wall Height (m)" /></div>
            <div><label className="block text-sm font-medium mb-2">Doors/Windows (m²)</label><input type="number" min="0" step="0.1" value={mode === 'room' ? doors : wallDoors} onChange={(e) => (mode === 'room' ? setDoors : setWallDoors)(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Doors/Windows (m²)" /></div>
          </>
        )}
        <div><label className="block text-sm font-medium mb-2">Number of Coats</label><input type="number" min="1" max="5" value={coats} onChange={(e) => setCoats(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Number of Coats" /></div>
        <div><label className="block text-sm font-medium mb-2">Coverage (m²/litre)</label><input type="number" min="1" max="25" step="0.5" value={coverage} onChange={(e) => setCoverage(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Coverage (m²/litre)" /></div>
      </div>
      {mode === 'room' && (
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={ceiling} onChange={(e) => setCeiling(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Paint the ceiling too</span></label>
      )}

      {message && <p className="text-sm text-destructive" role="alert">{message}</p>}

      {!message && (
        <div className="space-y-3 animate-fade-in-up">
          <div className={`grid gap-3 ${ceilingArea > 0 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">{ceilingArea > 0 ? 'Paint for Walls' : 'Paint Needed'}</p><p className="text-xl font-bold text-primary">{litres1(result.wallLitres)} L</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{ceilingArea > 0 ? 'Tins for Walls' : 'Tins to Buy'}</p><p className="text-lg font-bold">{result.wallTins.label}</p></div>
            {ceilingArea > 0 && (
              <>
                <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Paint for Ceiling</p><p className="text-xl font-bold text-primary">{litres1(result.ceilingLitres)} L</p></div>
                <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Tins for Ceiling</p><p className="text-lg font-bold">{result.ceilingTins.label}</p></div>
              </>
            )}
            <div className={`rounded-xl bg-muted/50 p-4 text-center ${ceilingArea > 0 ? '' : 'col-span-2 sm:col-span-1'}`}><p className="text-xs text-muted-foreground">Wall Area</p><p className="text-lg font-bold">{result.netArea.toFixed(1)} m²</p></div>
            {ceilingArea > 0 && (
              <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Ceiling Area</p><p className="text-lg font-bold">{ceilingArea.toFixed(1)} m²</p></div>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {ceilingArea > 0
              ? `Using the same paint on walls and ceiling? ${litres1(result.wallLitres + result.ceilingLitres)} L in all, so ${result.allTins.label}.`
              : tins(result.wallLitres * 1.1).bought > result.wallTins.bought
                ? `Those tins leave ${spare < 0.05 ? 'nothing' : `only ${spare.toFixed(1)} L`} over. For 10% spare to touch up later, buy ${tins(result.wallLitres * 1.1).label}.`
                : `Those tins leave ${spare.toFixed(1)} L over for touch-ups.`}
          </p>
        </div>
      )}

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
        <p>Use the coverage on your tin, and less on bare, rough or textured walls. The makers' figures are maximums.</p>
        <p>Paint in a home built before the 1980s may contain lead, so do not dry-sand it. A textured coating such as Artex may contain asbestos if the home was built or refurbished before 2000, so do not sand or scrape it at all.</p>
      </div>
    </div>
  )
}
