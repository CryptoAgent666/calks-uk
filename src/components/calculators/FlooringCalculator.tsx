import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const num = (s: string) => parseFloat(s.replace(/[£,\s]/g, '')) || 0

function calculate(length: number, width: number, wastePct: number, pricePerSqm: number, packSize: number, underlayPerSqm: number, fittingPerSqm: number) {
  const area = length * width
  const withWaste = area * (1 + wastePct / 100)
  // Whole packs only. The small tolerance stops float noise adding a pack (9 x 5 m + 10% in 1.5 m² packs is 33.00000000000001, not 33).
  const packsNeeded = packSize > 0 ? Math.ceil(withWaste / packSize - 1e-9) : 0
  // You pay for every m² in the packs you buy, not just the area you lay
  const areaBought = packsNeeded * packSize
  const cost = areaBought * pricePerSqm
  // Underlay and fitting are priced on the floor itself, without the cutting waste
  const extras = area * (underlayPerSqm + fittingPerSqm)

  return { area, withWaste, packsNeeded, areaBought, cost, extras, total: cost + extras }
}

export default function FlooringCalculator() {
  const [length, setLength] = useState('5')
  const [width, setWidth] = useState('4')
  const [waste, setWaste] = useState('10')
  const [price, setPrice] = useState('25')
  const [pack, setPack] = useState('2.2')
  const [underlay, setUnderlay] = useState('0')
  const [fitting, setFitting] = useState('0')

  const l = num(length)
  const w = num(width)
  const wa = num(waste)
  const p = num(price)
  const ps = num(pack)
  const u = num(underlay)
  const f = num(fitting)
  const result = useMemo(() => calculate(l, w, wa, p, ps, u, f), [l, w, wa, p, ps, u, f])

  let message = ''
  if (l <= 0 || w <= 0) message = 'Enter the length and width of the room in metres, both above zero.'
  else if (l > 60 || w > 60) message = 'Sizes are in metres: enter 4.5 for 4.5 m, not 450.'
  else if (wa < 0 || wa > 50) message = 'Enter a wastage between 0 and 50%.'
  else if (ps < 0 || p < 0 || u < 0 || f < 0) message = 'Pack size and prices cannot be below zero.'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Room Length (m)</label><input type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Room Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Room Width (m)</label><input type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Room Width (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Wastage (%)</label><input type="number" min="0" max="50" value={waste} onChange={(e) => setWaste(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Wastage (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Pack Covers (m²)</label><input type="number" min="0" step="0.01" value={pack} onChange={(e) => setPack(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Pack Covers (m²)" /></div>
        <div><label className="block text-sm font-medium mb-2">Price (£/m²)</label><input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Price (£/m²)" /></div>
        <div><label className="block text-sm font-medium mb-2">Underlay (£/m²)</label><input type="number" min="0" step="0.5" value={underlay} onChange={(e) => setUnderlay(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Underlay (£/m²)" /></div>
        <div><label className="block text-sm font-medium mb-2">Fitting (£/m²)</label><input type="number" min="0" step="1" value={fitting} onChange={(e) => setFitting(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Fitting (£/m²)" /></div>
      </div>

      {message && <p className="text-sm text-destructive" role="alert">{message}</p>}

      {!message && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Area Needed</p><p className="text-xl font-bold text-primary">{result.withWaste.toFixed(1)} m²</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Room Area</p><p className="text-lg font-bold">{result.area.toFixed(1)} m²</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Packs ({ps > 0 ? ps : '-'} m²)</p><p className="text-lg font-bold">{ps > 0 ? result.packsNeeded : '-'}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Flooring Cost</p><p className="text-lg font-bold">{ps > 0 && p > 0 ? formatCurrency(result.cost) : '-'}</p></div>
            {result.extras > 0 && (
              <>
                <div className="rounded-xl bg-muted/50 p-4 text-center sm:col-span-2"><p className="text-xs text-muted-foreground">Underlay and Fitting</p><p className="text-lg font-bold">{formatCurrency(result.extras)}</p></div>
                <div className="rounded-xl bg-primary/10 p-4 text-center sm:col-span-2"><p className="text-xs text-muted-foreground">Total</p><p className="text-xl font-bold text-primary">{ps > 0 && p > 0 ? formatCurrency(result.total) : '-'}</p></div>
              </>
            )}
          </div>
          {result.packsNeeded > 0 ? (
            <p className="text-xs text-muted-foreground">Flooring cost is for the whole packs you buy: {result.packsNeeded} × {ps} m² = {result.areaBought.toFixed(1)} m²{p > 0 ? ` at ${formatCurrency(p)}/m²` : ''}. {result.extras > 0 ? 'Underlay and fitting are worked out on the room area. Trims and floor preparation are extra.' : 'Underlay, fitting and trims are extra.'}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Enter what one pack covers, from the box, to see the packs and cost.</p>
          )}
        </div>
      )}

      <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Old floor tiles, and the adhesive under them, may contain asbestos if the home was built or refurbished before 2000. Do not sand, scrape or lift them until they have been checked.</p>
    </div>
  )
}
