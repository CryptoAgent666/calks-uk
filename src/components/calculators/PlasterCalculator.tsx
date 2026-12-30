import { useState, useMemo } from 'react'

type PlasterType = 'skim' | 'bonding' | 'hardwall' | 'onecoat'
// Coverage per 25kg bag at the wall thickness in British Gypsum's Thistle selector guide. Ceilings take a thinner
// undercoat (8mm, or 10mm for OneCoat): 3.5 m² is the BondingCoat data sheet figure, HardWall and OneCoat are scaled.
const COVERAGE: Record<PlasterType, { sqmPerBag: number; ceilingSqm: number; name: string; thickness: string; needsFinish: boolean }> = {
  skim: { sqmPerBag: 10, ceilingSqm: 10, name: 'MultiFinish (skim)', thickness: '2mm', needsFinish: false },
  bonding: { sqmPerBag: 2.75, ceilingSqm: 3.5, name: 'BondingCoat', thickness: '11mm', needsFinish: true },
  hardwall: { sqmPerBag: 3, ceilingSqm: 4.1, name: 'HardWall', thickness: '11mm', needsFinish: true },
  onecoat: { sqmPerBag: 2.25, ceilingSqm: 2.9, name: 'Universal OneCoat', thickness: '13mm', needsFinish: false },
}

// The small allowance stops float error turning an exact 3 bags into 4
const wholeBags = (exact: number) => Math.ceil(exact - 1e-9)

function calculate(wallHeight: number, wallWidth: number, walls: number, doorsWindows: number, ceiling: number, plasterType: PlasterType, skimCeiling: boolean, wastePct: number) {
  const grossWalls = wallHeight * wallWidth * walls
  const wallArea = grossWalls - doorsWindows
  const totalArea = wallArea + ceiling
  const info = COVERAGE[plasterType]
  const withWaste = 1 + wastePct / 100
  // A boarded ceiling takes only the finish coat, whatever goes on the walls
  const finishOnly = plasterType !== 'skim' && skimCeiling ? ceiling : 0
  const finishArea = info.needsFinish ? totalArea : finishOnly
  const bags25kg = wholeBags((wallArea / info.sqmPerBag + (ceiling - finishOnly) / info.ceilingSqm) * withWaste)
  const finishBags = wholeBags((finishArea / COVERAGE.skim.sqmPerBag) * withWaste)
  const kgNeeded = (bags25kg + finishBags) * 25

  return { grossWalls, wallArea, totalArea, kgNeeded, bags25kg, finishBags, info }
}

const num = (v: string) => Math.max(0, parseFloat(v) || 0)

export default function PlasterCalculator() {
  const [height, setHeight] = useState('2.4')
  const [width, setWidth] = useState('4')
  const [walls, setWalls] = useState('4')
  const [dw, setDw] = useState('4')
  const [ceiling, setCeiling] = useState('0')
  const [type, setType] = useState<PlasterType>('skim')
  const [ceilingCoat, setCeilingCoat] = useState('skim')
  const [waste, setWaste] = useState('10')

  const result = useMemo(() => calculate(num(height), num(width), num(walls), num(dw), num(ceiling), type, ceilingCoat === 'skim', Math.min(100, num(waste))), [height, width, walls, dw, ceiling, type, ceilingCoat, waste])
  const message = num(height) > 20 || num(width) > 200
    ? 'Wall sizes go in metres: 2.4, not 2400.'
    : result.wallArea < 0 && result.grossWalls <= 0
    ? 'Enter the wall height, width and number of walls. For a ceiling only, set the doors and windows to 0.'
    : result.wallArea < 0
    ? 'The doors and windows come to more than the wall area. Check the sizes.'
    : result.totalArea <= 0 ? 'Enter the wall height, width and number of walls, or a ceiling area.' : ''

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(Object.entries(COVERAGE) as [PlasterType, typeof COVERAGE[PlasterType]][]).map(([k, v]) => (
          <button aria-pressed={type === k} key={k} onClick={() => setType(k)} className={`px-4 py-3 rounded-xl text-sm text-left border transition-colors ${type === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>
            <div className="font-medium">{v.name}</div>
            <div className={`text-xs ${type === k ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{v.thickness} &middot; {v.sqmPerBag} m²/bag</div>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Wall Height (m)</label><input type="number" min="0" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Wall Height (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Wall Width (m)</label><input type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Wall Width (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Number of Walls</label><input type="number" min="1" max="20" value={walls} onChange={(e) => setWalls(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number of Walls" /></div>
        <div><label className="block text-sm font-medium mb-2">Doors/Windows (m²)</label><input type="number" min="0" step="0.1" value={dw} onChange={(e) => setDw(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Doors/Windows (m²)" /></div>
        <div><label className="block text-sm font-medium mb-2">Ceiling (m²)</label><input type="number" min="0" step="0.1" value={ceiling} onChange={(e) => setCeiling(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Ceiling (m²)" /></div>
        {type !== 'skim' && <div><label className="block text-sm font-medium mb-2">Ceiling Coat</label><select value={ceilingCoat} onChange={(e) => setCeilingCoat(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Ceiling Coat"><option value="skim">Skim only (boarded)</option><option value="same">Same as the walls</option></select></div>}
        <div><label className="block text-sm font-medium mb-2">Waste (%)</label><input type="number" min="0" max="100" value={waste} onChange={(e) => setWaste(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Waste (%)" /></div>
      </div>

      {message && <p className="text-sm text-destructive" role="alert">{message}</p>}

      {!message && (
        <div className={`grid gap-3 animate-fade-in-up ${result.finishBags > 0 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">25kg Bags</p><p className="text-xl font-bold text-primary">{result.bags25kg}</p></div>
          {result.finishBags > 0 && (
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">MultiFinish Bags</p><p className="text-xl font-bold text-primary">{result.finishBags}</p></div>
          )}
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Weight</p><p className="text-lg font-bold">{Math.round(result.kgNeeded).toLocaleString('en-GB')} kg</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Net Area</p><p className="text-lg font-bold">{result.totalArea.toFixed(1)} m²</p></div>
        </div>
      )}

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
        <p>BondingCoat and HardWall are undercoats, so the tool adds the MultiFinish that goes over them. Undercoats go on thinner overhead, and the ceiling figure allows for that. For waste, MyJobQuote suggests 10% for an average job and 15% for DIY work, many openings or a sloping ceiling.</p>
        <p>Each button shows the thickness its bags are worked out for. An uneven wall that needs twice the thickness takes twice the plaster.</p>
        <p>In a building put up or refurbished before 2000, check for asbestos before you sand, scrape or drill an old textured coating such as Artex.</p>
      </div>
    </div>
  )
}
