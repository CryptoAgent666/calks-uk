import { useState, useMemo } from 'react'

type TileType = 'concrete' | 'redland49' | 'clayPantile' | 'clayPlain' | 'slate'
type RoofShape = 'gable' | 'hipped' | 'leanto'
// Lowest pitch each tile can be laid at, then [tiles, metres of batten] per m² of slope.
// Below lapPitch the maker asks for a 100mm headlap instead of 75mm, which takes more of both.
const TILES: Record<TileType, { name: string; minPitch: number; lapPitch: number; normal: [number, number]; low: [number, number] }> = {
  // Marley Modern, smooth finish: 9.9 tiles at 75mm, 10.7 at 100mm
  concrete: { name: 'Concrete, large (~10/m²)', minPitch: 17.5, lapPitch: 22.5, normal: [10, 2.9], low: [10.7, 3.1] },
  // Redland 49, through-coloured: BMI data sheet
  redland49: { name: 'Concrete, Redland 49 (~16/m²)', minPitch: 17.5, lapPitch: 25, normal: [16.3, 3.26], low: [17.7, 3.55] },
  // Marley Lincoln
  clayPantile: { name: 'Clay pantile (~15/m²)', minPitch: 15, lapPitch: 22.5, normal: [14.9, 3.4], low: [16.2, 3.7] },
  // Marley Acme at 100mm gauge
  clayPlain: { name: 'Clay plain tile (60/m²)', minPitch: 30, lapPitch: 30, normal: [60, 10], low: [60, 10] },
  // 500x250mm at 100mm lap: gauge (500-100)/2 = 200mm gives 5 m of batten per m²
  slate: { name: 'Slate 500x250mm (~20/m²)', minPitch: 25, lapPitch: 25, normal: [20, 5], low: [20, 5] },
}
const SHAPES: Record<RoofShape, { name: string; length: string; width: string }> = {
  gable: { name: 'Gable, two slopes', length: 'Ridge Length (m)', width: 'Full Span, Eaves to Eaves (m)' },
  hipped: { name: 'Hipped, four slopes', length: 'Long Side at Eaves (m)', width: 'Short Side at Eaves (m)' },
  leanto: { name: 'Lean-to, one slope', length: 'Length Along Eaves (m)', width: 'Depth, Wall to Eaves (m)' },
}
const RIDGE_TILE_M = 0.45 // 450mm ridge tile
const PITCH_MAX = 60

function calculate(length: number, span: number, pitch: number, tileType: TileType, shape: RoofShape, wastePct: number) {
  // Slope area is plan area / cos(pitch) for one slope, two slopes or four slopes at the same pitch
  const pitchRad = (pitch * Math.PI) / 180
  const roofArea = (length * span) / Math.cos(pitchRad)
  const { lapPitch, normal, low } = TILES[tileType]
  const [perSqm, battenPerSqm] = pitch < lapPitch ? low : normal
  const tilesNeeded = Math.ceil(roofArea * perSqm * (1 + wastePct / 100) - 1e-9)
  // A hipped roof has a shorter ridge and four hips, each half the short side x root(2 + tan²(pitch))
  const hips = 2 * Math.min(length, span) * Math.sqrt(2 + Math.tan(pitchRad) ** 2)
  const ridgeMetres = shape === 'gable' ? length : shape === 'hipped' ? Math.abs(length - span) + hips : 0
  const ridgeTiles = Math.max(0, Math.ceil(ridgeMetres / RIDGE_TILE_M - 1e-9))
  const battenMetres = Math.ceil(roofArea * battenPerSqm - 1e-9)
  // 1m rolls lapped 100mm, or 150mm below 35 degrees
  const feltSqm = Math.ceil(roofArea / (pitch < 35 ? 0.85 : 0.9) - 1e-9)
  // Plain tiles only, Dreadnought: 6 short eaves/top tiles a metre along the eaves and under the ridge, 5 tile-and-a-halves a metre of verge
  const edgeMetres = shape === 'gable' ? 4 * length : shape === 'hipped' ? 2 * (length + span) + 2 * Math.abs(length - span) : 2 * length
  const vergeMetres = shape === 'gable' ? (2 * span) / Math.cos(pitchRad) : shape === 'hipped' ? 0 : (2 * span) / Math.cos(pitchRad)
  const eavesTiles = Math.ceil(edgeMetres * 6 - 1e-9)
  const vergeTiles = Math.ceil(vergeMetres * 5 - 1e-9)

  return { roofArea, tilesNeeded, ridgeTiles, battenMetres, feltSqm, perSqm, eavesTiles, vergeTiles }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const toNumber = (v: string) => Math.max(0, parseFloat(v.replace(/[°%,\s]/g, '')) || 0)

export default function RoofTilesCalculator() {
  const [length, setLength] = useState('10')
  const [width, setWidth] = useState('5')
  const [pitch, setPitch] = useState('35')
  const [shape, setShape] = useState<RoofShape>('gable')
  const [tile, setTile] = useState<TileType>('concrete')
  const [waste, setWaste] = useState('10')

  const l = toNumber(length)
  const w = toNumber(width)
  const pitchValue = toNumber(pitch)
  const wastePct = toNumber(waste)
  const minPitch = TILES[tile].minPitch
  const problem = !(l > 0 && l <= 100 && w > 0 && w <= 100) ? 'Enter the roof length and width in metres, up to 100 m each.'
    : !(pitchValue > 0 && pitchValue <= PITCH_MAX) ? `Enter a roof pitch between ${minPitch}° and ${PITCH_MAX}°.`
    : pitchValue < minPitch ? `This tile needs a pitch of at least ${minPitch}°. On a flatter roof rain can get under it, so choose another tile or ask a roofer about a flat roof covering.`
    : wastePct > 50 ? 'Enter wastage between 0% and 50%.' : ''
  const result = useMemo(() => (problem ? null : calculate(l, w, pitchValue, tile, shape, wastePct)), [problem, l, w, pitchValue, tile, shape, wastePct])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Roof Shape</label><select value={shape} onChange={(e) => setShape(e.target.value as RoofShape)} className={inputClass} aria-label="Roof Shape">{(Object.entries(SHAPES) as [RoofShape, typeof SHAPES[RoofShape]][]).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">{SHAPES[shape].length}</label><input type="text" inputMode="decimal" value={length} onChange={(e) => setLength(e.target.value)} className={inputClass} aria-label={SHAPES[shape].length} /></div>
        <div><label className="block text-sm font-medium mb-2">{SHAPES[shape].width}</label><input type="text" inputMode="decimal" value={width} onChange={(e) => setWidth(e.target.value)} className={inputClass} aria-label={SHAPES[shape].width} /></div>
        <div><label className="block text-sm font-medium mb-2">Roof Pitch (degrees)</label><input type="text" inputMode="decimal" value={pitch} onChange={(e) => setPitch(e.target.value)} className={inputClass} aria-label="Roof Pitch (degrees)" /></div>
        <div><label className="block text-sm font-medium mb-2">Tile Type</label><select value={tile} onChange={(e) => setTile(e.target.value as TileType)} className={inputClass} aria-label="Tile Type">{(Object.entries(TILES) as [TileType, typeof TILES[TileType]][]).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Wastage (%)</label><input type="text" inputMode="decimal" value={waste} onChange={(e) => setWaste(e.target.value)} className={inputClass} aria-label="Wastage (%)" /></div>
      </div>

      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}

      {result && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Tiles</p><p className="text-xl font-bold text-primary">{result.tilesNeeded.toLocaleString('en-GB')}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{shape === 'hipped' ? 'Ridge and Hip Tiles' : 'Ridge Tiles'}</p><p className="text-lg font-bold">{result.ridgeTiles.toLocaleString('en-GB')}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Batten</p><p className="text-lg font-bold">{result.battenMetres.toLocaleString('en-GB')} m</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Felt</p><p className="text-lg font-bold">{result.feltSqm.toLocaleString('en-GB')} m²</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Roof Area</p><p className="text-lg font-bold">{result.roofArea.toFixed(1)} m²</p></div>
          </div>
          <p className="text-xs text-muted-foreground">Worked out at {result.perSqm} tiles per m² for this pitch. {tile === 'slate' ? 'Below 30° an exposed site needs a longer lap, so more slates. ' : ''}{tile === 'concrete' || tile === 'redland49' ? 'Tiles with a granular finish need a steeper roof than smooth ones. ' : ''}{shape === 'hipped' ? 'All four slopes are taken at the same pitch. Allow more waste for the cuts along the hips. ' : ''}Wastage is added to the tiles only, so allow extra batten for cuts. Check the data sheet for your exact tile before you order.</p>
          <p className="text-xs text-muted-foreground">{tile === 'clayPlain' ? `Order separately about ${result.eavesTiles.toLocaleString('en-GB')} short eaves tiles, for the under-course at the eaves and the top course${result.vergeTiles > 0 ? `, and about ${result.vergeTiles.toLocaleString('en-GB')} tile-and-a-half tiles for the verges, which take the place of some standard ones` : ''}. ` : tile === 'slate' ? `Slates also need a short under-course at the eaves${shape === 'hipped' ? ', which is' : ' and slate-and-a-half pieces at the verges, which are'} not counted. ` : 'Every one of these tiles needs a nail or clip, and those along the edges need two. '}Nails, clips and dry verge or eaves parts are not counted. Ridge and hip tiles must be screwed or clipped down, not held by mortar alone (BS 5534).</p>
          <p className="text-xs text-muted-foreground">Nearly one in five construction deaths involves roof work, and the HSE says a sloping roof needs scaffolding to stop people and materials falling off the edge. If the building dates from before 2000, have old cement slates and sheets checked for asbestos before anyone breaks them. Bats and their roosts are protected by law, so stop work and get advice if you find signs of them.</p>
        </div>
      )}
    </div>
  )
}
