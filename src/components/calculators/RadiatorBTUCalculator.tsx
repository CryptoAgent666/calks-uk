import { useState, useMemo } from 'react'

type RoomType = 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'hallway'
type WindowType = 'single' | 'double' | 'triple'
type Insulation = 'new' | 'typical' | 'older' | 'victorian'
type WaterTemp = 'dt50' | 'dt40' | 'dt30' | 'dt25' | 'dt20'

// Watts per m³ for a double-glazed room with two outside walls in a cavity-wall home: QS Supplies'
// radiator sizing guide (updated May 2026). It gives no hallway figure, so a hallway is sized as a bedroom.
// Viessmann's 135 BTU/h per m³ for a double-glazed living room is the same figure (39.6 W).
const BASE_W_PER_M3: Record<RoomType, number> = {
  living: 40, bedroom: 35, kitchen: 30, bathroom: 45, hallway: 35,
}

// Same guide: one outside wall -15%, two is the base, three +15%, four +30%. None is treated as one.
const WALL_FACTORS = [0.85, 0.85, 1, 1.15, 1.3]
const MAX_EXTERNAL_WALLS = 4
// Same guide: single glazing +40%, triple -15%
const GLAZING_FACTORS: Record<WindowType, number> = { single: 1.4, double: 1, triple: 0.85 }
// Same guide: new build -30%, older property with poor insulation +20%, Victorian or pre-1920s +50%
const INSULATION_FACTORS: Record<Insulation, number> = { new: 0.7, typical: 1, older: 1.2, victorian: 1.5 }
const MARGIN = 0.15 // QS Supplies' safety margin
const BTU_PER_WATT = 3.412142
const TWO_RADIATORS_BTU = 8000 // QS Supplies: above this, two radiators are more practical than one

// Output as a share of the ΔT50 rating, for a 20°C room: QS Supplies' Delta T 50
// correction table, which matches the n = 1.3 Zehnder assumes for most radiators.
const WATER_TEMPS: Record<WaterTemp, { label: string; deltaT: number; factor: number }> = {
  dt50: { label: 'ΔT50 (80°C flow, 60°C return)', deltaT: 50, factor: 1 },
  dt40: { label: 'ΔT40 (65°C flow, 55°C return)', deltaT: 40, factor: 0.75 },
  dt30: { label: 'ΔT30 (55°C flow, 45°C return)', deltaT: 30, factor: 0.51 },
  dt25: { label: 'ΔT25 (50°C flow, 40°C return)', deltaT: 25, factor: 0.41 },
  dt20: { label: 'ΔT20 (45°C flow, 35°C return)', deltaT: 20, factor: 0.3 },
}

// Stelrad Green Compact, 600 mm high: [length in mm, BTU/h at ΔT50], from Stelrad's data sheet
const RADIATORS: { type: string; sizes: [number, number][] }[] = [
  { type: 'Type 11, single panel', sizes: [[400, 1338], [500, 1672], [600, 2007], [700, 2341], [800, 2676], [900, 3010], [1000, 3345], [1100, 3679], [1200, 4014], [1400, 4683], [1600, 5352], [1800, 6021]] },
  { type: 'Type 21, double panel', sizes: [[400, 1836], [500, 2297], [600, 2754], [700, 3215], [800, 3672], [900, 4133], [1000, 4590], [1100, 5051], [1200, 5509], [1400, 6427], [1600, 7345]] },
  { type: 'Type 22, double panel, two convectors', sizes: [[400, 2365], [500, 2956], [600, 3546], [700, 4137], [800, 4730], [900, 5321], [1000, 5911], [1100, 6502], [1200, 7092], [1400, 8277], [1600, 9457], [1800, 10642]] },
]
const MAX_RADIATORS = 6

// The fewest radiators of each type, all the same length, that reach the rating
function sizesFor(ratedBtu: number) {
  return RADIATORS.flatMap(({ type, sizes }) => {
    const longest = sizes[sizes.length - 1][1]
    const count = Math.max(ratedBtu > TWO_RADIATORS_BTU ? 2 : 1, Math.ceil(ratedBtu / longest))
    const size = sizes.find(([, btu]) => btu * count >= ratedBtu)
    return size && count <= MAX_RADIATORS ? [{ type, count, mm: size[0], btu: size[1] * count }] : []
  })
}

function calculate(length: number, width: number, height: number, roomType: RoomType, windowType: WindowType, insulation: Insulation, numExternalWalls: number, waterTemp: WaterTemp) {
  const volume = Math.max(0, length) * Math.max(0, width) * Math.max(0, height)
  const walls = Math.min(MAX_EXTERNAL_WALLS, Math.max(0, numExternalWalls))
  const watts = volume * BASE_W_PER_M3[roomType] * WALL_FACTORS[walls] * GLAZING_FACTORS[windowType] * INSULATION_FACTORS[insulation]
  const btu = watts * BTU_PER_WATT
  const { factor, deltaT } = WATER_TEMPS[waterTemp]

  return {
    volume,
    btu: Math.round(btu),
    watts: Math.round(watts),
    marginBtu: Math.round(btu * (1 + MARGIN)),
    deltaT,
    factor,
    ratedMarginBtu: Math.round((btu * (1 + MARGIN)) / factor),
    ratedBtu: Math.round(btu / factor),
    ratedWatts: Math.round(watts / factor),
  }
}

export default function RadiatorBTUCalculator() {
  const [length, setLength] = useState('5')
  const [width, setWidth] = useState('4')
  const [height, setHeight] = useState('2.4')
  const [room, setRoom] = useState<RoomType>('living')
  const [windows, setWindows] = useState<WindowType>('double')
  const [insulation, setInsulation] = useState<Insulation>('typical')
  const [extWalls, setExtWalls] = useState('2')
  const [waterTemp, setWaterTemp] = useState<WaterTemp>('dt50')
  const looksLikeCm = parseFloat(height) >= 20 || parseFloat(length) >= 100 || parseFloat(width) >= 100

  const result = useMemo(() => calculate(parseFloat(length)||0, parseFloat(width)||0, parseFloat(height)||0, room, windows, insulation, parseInt(extWalls)||0, waterTemp), [length, width, height, room, windows, insulation, extWalls, waterTemp])

  const sizes = sizesFor(result.ratedMarginBtu)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Length (m)</label><input type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Width (m)</label><input type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Width (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Ceiling Height (m)</label><input type="number" min="1" max="5" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Ceiling Height (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">External Walls</label><input type="number" min="0" max={MAX_EXTERNAL_WALLS} step="1" value={extWalls} onChange={(e) => setExtWalls(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="External Walls" /></div>
        <div><label className="block text-sm font-medium mb-2">Room Type</label><select value={room} onChange={(e) => setRoom(e.target.value as RoomType)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Room Type">
          <option value="living">Living Room</option><option value="bedroom">Bedroom</option><option value="kitchen">Kitchen</option><option value="bathroom">Bathroom</option><option value="hallway">Hallway</option>
        </select></div>
        <div><label className="block text-sm font-medium mb-2">Glazing</label><select value={windows} onChange={(e) => setWindows(e.target.value as WindowType)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Glazing">
          <option value="single">Single</option><option value="double">Double</option><option value="triple">Triple</option>
        </select></div>
        <div className="col-span-2 sm:col-span-1"><label className="block text-sm font-medium mb-2">Insulation</label><select value={insulation} onChange={(e) => setInsulation(e.target.value as Insulation)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Insulation">
          <option value="new">New build</option><option value="typical">Typical, cavity walls</option><option value="older">Older, poorly insulated</option><option value="victorian">Victorian or pre-1920s</option>
        </select></div>
        <div className="col-span-2"><label className="block text-sm font-medium mb-2">Radiator Water Temperature</label><select value={waterTemp} onChange={(e) => setWaterTemp(e.target.value as WaterTemp)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Radiator Water Temperature">
          {(Object.entries(WATER_TEMPS) as [WaterTemp, typeof WATER_TEMPS[WaterTemp]][]).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select></div>
      </div>

      {looksLikeCm && <p role="alert" className="text-sm text-destructive">Enter the sizes in metres, so 2.4 rather than 240 for 240 cm.</p>}
      {result.btu > 0 && !looksLikeCm && extWalls.trim() === '' && (
        <p className="text-sm text-muted-foreground" role="status">Enter the number of external walls, 0 for a room with none.</p>
      )}
      {result.btu > 0 && !looksLikeCm && extWalls.trim() !== '' && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">BTU Required</p><p className="text-xl font-bold text-primary">{result.btu.toLocaleString('en-GB')}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Watts Required</p><p className="text-lg font-bold">{result.watts.toLocaleString('en-GB')} W</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">BTU With 15% Margin</p><p className="text-lg font-bold">{result.marginBtu.toLocaleString('en-GB')}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Room Volume</p><p className="text-lg font-bold">{result.volume.toFixed(1)} m³</p></div>
          </div>
          <p className="text-sm text-muted-foreground">
            {result.factor === 1
              ? 'Catalogue ratings are at ΔT50, so compare these figures with them directly. If your radiators run cooler than that, choose a lower water temperature above.'
              : `At ΔT${result.deltaT} a radiator gives about ${Math.round(result.factor * 100)}% of its ΔT50 rating, so look for a catalogue rating of about ${result.ratedBtu.toLocaleString('en-GB')} BTU/h (${result.ratedWatts.toLocaleString('en-GB')} W) at ΔT50, or ${result.ratedMarginBtu.toLocaleString('en-GB')} BTU/h with the margin.`}
            {result.ratedMarginBtu > TWO_RADIATORS_BTU && sizes.length > 0 && ' Above about 8,000 BTU/h, two radiators are usually more practical than one.'}
          </p>
          {sizes.length === 0 && <p className="text-sm">Even {MAX_RADIATORS} of the largest radiators in Stelrad's Green Compact range, 600 mm high, would not give this much heat with the 15% margin at this water temperature. Look at insulation and glazing first, and ask a heating engineer for a proper heat-loss calculation.</p>}
          {sizes.length > 0 && (
            <div className="rounded-xl border border-border p-4 space-y-2">
              <p className="text-sm font-medium">Radiator size, 600 mm high, with the 15% margin</p>
              <ul className="text-sm space-y-1">
                {sizes.map((s) => <li key={s.type}>{s.type}: <strong>{s.count} × {s.mm.toLocaleString('en-GB')} mm long</strong> ({s.btu.toLocaleString('en-GB')} BTU/h at ΔT50)</li>)}
              </ul>
              <p className="text-xs text-muted-foreground">{sizes.length > 1 && 'Any one of these lines is enough. '}{sizes.length < RADIATORS.length && `Types that would need more than ${MAX_RADIATORS} radiators are left out. `}Outputs from Stelrad's Green Compact range, so check the rating of the model you buy.</p>
            </div>
          )}
          <p className="text-xs text-muted-foreground">A rule of thumb for choosing a radiator, not a heat-loss survey. Size an open-plan kitchen as a living room. A new heating system or a heat pump needs a proper room-by-room calculation from the installer.</p>
        </div>
      )}
    </div>
  )
}
