import { useState, useMemo } from 'react'

// RHS spacing in the row times 60cm between rows: tomato 46cm, cucumber 30cm, pepper 38cm, aubergine 60cm.
// A seed tray is 14 x 9 inches.
const PLANTS: Record<string, { sqmPerPlant: number; name: string }> = {
  tomato: { sqmPerPlant: 0.28, name: 'Tomato Plants' },
  cucumber: { sqmPerPlant: 0.18, name: 'Cucumber Plants' },
  pepper: { sqmPerPlant: 0.23, name: 'Pepper Plants' },
  aubergine: { sqmPerPlant: 0.36, name: 'Aubergine Plants' },
  lettuce: { sqmPerPlant: 0.06, name: 'Lettuce' },
  herbs: { sqmPerPlant: 0.04, name: 'Herb Pots' },
  seedTrays: { sqmPerPlant: 0.084, name: 'Seed Trays' },
}

function calculate(length: number, width: number) {
  const totalArea = length * width
  const usableArea = totalArea * 0.70 // ~30% lost to paths/access
  const volume = totalArea * 1.8 // midpoint of the RHS minimum 1.5m eaves and 2.1m ridge

  const plantCounts = Object.entries(PLANTS).map(([key, info]) => ({
    // The small allowance stops float error turning an exact 21 into 20
    key, name: info.name, count: Math.floor(usableArea / info.sqmPerPlant + 1e-9),
  }))

  return { totalArea, usableArea, volume, plantCounts }
}

export default function GreenhouseSizeCalculator() {
  const [length, setLength] = useState('3')
  const [width, setWidth] = useState('2')

  const l = parseFloat(length) || 0
  const w = parseFloat(width) || 0
  const tooBig = Math.max(l, w) > 100
  const result = useMemo(() => calculate(l, w), [l, w])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-2">Length (m)</label><input type="number" min="0.5" max="100" step="0.01" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Width (m)</label><input type="number" min="0.5" max="100" step="0.01" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Width (m)" /></div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[{l:'6x4ft',lm:1.83,wm:1.22},{l:'6x6ft',lm:1.83,wm:1.83},{l:'8x6ft',lm:2.44,wm:1.83},{l:'10x8ft',lm:3.05,wm:2.44},{l:'12x8ft',lm:3.66,wm:2.44}].map(p => (
          <button key={p.l} onClick={() => {setLength(p.lm.toString()); setWidth(p.wm.toString())}} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent transition-colors">{p.l}</button>
        ))}
      </div>

      {!(l > 0 && w > 0) && (
        <p className="text-sm text-destructive" role="alert">Enter the length and width of the greenhouse in metres.</p>
      )}

      {l > 0 && w > 0 && (tooBig || Math.min(l, w) >= 4) && (
        <p className="text-sm text-destructive" role="alert">These boxes are in metres. For a size in feet use a button above, or multiply by 0.305: 8 x 6 ft is 2.44 by 1.83 m.</p>
      )}

      {l > 0 && w > 0 && !tooBig && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Floor Area</p><p className="text-xl font-bold text-primary">{result.totalArea.toFixed(1)} m²</p></div>
            <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Usable Growing</p><p className="text-xl font-bold text-green-700 dark:text-green-400">{result.usableArea.toFixed(1)} m²</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Volume</p><p className="text-lg font-bold">{result.volume.toFixed(1)} m³</p></div>
          </div>
          <div>
            <h3 className="text-sm font-semibold mb-3">How many plants will fit?</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {result.plantCounts.map(p => (
                <div key={p.key} className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">{p.name}</p><p className="text-lg font-bold">{p.count}</p></div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-3">Each count assumes all the usable area goes to that one crop. Usable area is 70% of the floor. Staging stands on that same area, so take its footprint off before you count tall crops. Volume assumes an average height of 1.8m, midway between the RHS minimum of 1.5m at the eaves and 2.1m at the ridge.</p>
          </div>
        </div>
      )}
    </div>
  )
}
