import { useState, useMemo } from 'react'

function calculate(areaWidth: number, areaHeight: number, tileWidth: number, tileHeight: number, groutGap: number, wastePct: number, tilesPerBox: number) {
  const areaSqm = areaWidth * areaHeight
  const tileSqm = ((tileWidth + groutGap) * (tileHeight + groutGap)) / 10000 // cm to m
  const tilesNeeded = tileSqm > 0 ? Math.ceil(Number(((areaSqm / tileSqm) * (1 + wastePct / 100)).toFixed(6))) : 0
  // Box sizes differ by tile, so the reader enters it. 6 is a common box for 600 x 300 mm (1.08 m2, Wickes, December 2026).
  const boxesNeeded = tilesPerBox > 0 ? Math.ceil(tilesNeeded / tilesPerBox) : 0

  return { areaSqm, tilesNeeded, boxesNeeded }
}

export default function TileCalculator() {
  const [aw, setAw] = useState('3')
  const [ah, setAh] = useState('2.4')
  const [tw, setTw] = useState('30')
  const [th, setTh] = useState('60')
  const [grout, setGrout] = useState('0.3')
  const [waste, setWaste] = useState('10')
  // null until the reader types a box size: 6 for 600 x 300 mm, 4 for 600 x 600 mm, otherwise empty so that the tool asks
  const [typedBox, setPerBox] = useState<string | null>(null)
  const sides = [parseFloat(tw), parseFloat(th)].sort((a, b) => a - b).join('x')
  const perBox = typedBox ?? (sides === '30x60' ? '6' : sides === '60x60' ? '4' : '')
  const tilesPerBox = Math.max(0, Math.floor(parseFloat(perBox) || 0))

  const result = useMemo(() => calculate(parseFloat(aw)||0, parseFloat(ah)||0, parseFloat(tw)||0, parseFloat(th)||0, parseFloat(grout)||0, parseFloat(waste)||0, tilesPerBox), [aw,ah,tw,th,grout,waste,tilesPerBox])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Area Width (m)</label><input type="number" min="0" step="0.1" value={aw} onChange={(e) => setAw(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Area Width (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Area Height (m)</label><input type="number" min="0" step="0.1" value={ah} onChange={(e) => setAh(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Area Height (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Tile Width (cm)</label><input type="number" min="1" max="120" value={tw} onChange={(e) => setTw(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Tile Width (cm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Tile Height (cm)</label><input type="number" min="1" max="120" value={th} onChange={(e) => setTh(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Tile Height (cm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Grout Gap (cm)</label><input type="number" min="0" max="2" step="0.1" value={grout} onChange={(e) => setGrout(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Grout Gap (cm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Wastage (%)</label><input type="number" min="0" max="30" value={waste} onChange={(e) => setWaste(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Wastage (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Tiles per Box</label><input type="number" min="1" step="1" value={perBox} onChange={(e) => setPerBox(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Tiles per Box" /></div>
        <p className="col-span-2 sm:col-span-3 text-xs text-muted-foreground">Tiles per box is on the label or product page. 600 × 300 mm is often 6 and 600 × 600 mm often 4, so the box starts there for those two sizes. For any other tile, enter your own.</p>
      </div>

      {!(parseFloat(tw) > 0 && parseFloat(th) > 0) && <p className="text-sm text-muted-foreground">Enter the tile width and height to see how many you need.</p>}
      {result.tilesNeeded > 0 && parseFloat(tw) > 0 && parseFloat(th) > 0 && (
        <div className="grid grid-cols-3 gap-3 animate-fade-in-up">
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Tiles Needed</p><p className="text-xl font-bold text-primary">{result.tilesNeeded}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{tilesPerBox > 0 ? `Boxes (${tilesPerBox}/box)` : 'Boxes'}</p><p className="text-lg font-bold">{tilesPerBox > 0 ? result.boxesNeeded : 'Enter box size'}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Area</p><p className="text-lg font-bold">{result.areaSqm.toFixed(1)} m²</p></div>
        </div>
      )}
    </div>
  )
}
