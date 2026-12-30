import { useState, useMemo } from 'react'
import { useFigureFor } from '@/components/keep-typed'
import { formatCurrency } from '@/utils'

type Purpose = 'new' | 'overseed' | 'repair'
// Starting rates in g/m²; the rate on the reader's own packet takes priority.
// New lawn: Johnsons gives 35-50, Barenbrug 25-35, Gravel Master 40. Overseeding: Johnsons 25. Bare patches: RHS 15-25.
const RATES: Record<Purpose, number> = { new: 40, overseed: 25, repair: 25 }

const num = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

function calculate(length: number, width: number, rate: number, packKg: number, packPrice: number) {
  const area = length * width
  const seedGrams = area * rate
  const seedKg = seedGrams / 1000
  // Seed is sold in whole packs, so the cost is for packs and not for the exact weight
  const packs = packKg > 0 ? Math.ceil(seedKg / packKg - 1e-9) : 0
  const cost = packs * packPrice

  return { area, seedGrams, seedKg, packs, cost }
}

export default function LawnSeedCalculator() {
  const [length, setLength] = useState('10')
  const [width, setWidth] = useState('8')
  const [purpose, setPurpose] = useState<Purpose>('new')
  const [rate, setRate] = useFigureFor(purpose, (p) => String(RATES[p]))
  const [packKg, setPackKg] = useState('1')
  const [price, setPrice] = useState('15')

  const l = num(length)
  const w = num(width)
  const r = num(rate)
  const k = num(packKg)
  const p = num(price)
  // No seed pack weighs over 50 kg, so a larger figure is grams: show a message and no pack count.
  const inGrams = k > 50
  const result = useMemo(() => calculate(l, w, r, inGrams ? 0 : k, p), [l, w, r, inGrams, k, p])

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium mb-2">Purpose</label>
        <div className="grid grid-cols-3 gap-2">
          {([{ v: 'new' as Purpose, l: 'New Lawn', d: `${RATES.new}g/m²` }, { v: 'overseed' as Purpose, l: 'Overseed', d: `${RATES.overseed}g/m²` }, { v: 'repair' as Purpose, l: 'Repair Patches', d: `${RATES.repair}g/m²` }]).map(o => (
            <button key={o.v} type="button" aria-pressed={purpose === o.v} onClick={() => setPurpose(o.v)} className={`px-4 py-3 rounded-xl text-sm text-left transition-colors border ${purpose === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>
              <div className="font-medium">{o.l}</div>
              <div className={`text-xs ${purpose === o.v ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{o.d}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Length (m)</label><input type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Width (m)</label><input type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Width (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Packet Rate (g/m²)</label><input type="number" min="0" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Packet sowing rate (g/m²)" /></div>
        <div><label className="block text-sm font-medium mb-2">Pack Size (kg)</label><input type="number" min="0" step="0.001" value={packKg} onChange={(e) => setPackKg(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Pack size (kg)" /></div>
        <div><label className="block text-sm font-medium mb-2">Pack Price (£)</label><input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Pack price (£)" /></div>
      </div>

      {!(l > 0 && w > 0 && r > 0) && (
        <p className="text-sm text-destructive" role="alert">Enter the length, width and sowing rate.</p>
      )}

      {inGrams && (
        <p className="text-sm text-destructive" role="alert">Pack size is in kilograms: enter 0.425 for a 425 g pack.</p>
      )}

      {l > 0 && w > 0 && r > 0 && (
        <div className="space-y-3 animate-fade-in-up">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Seed Needed</p><p className="text-xl font-bold text-primary">{result.seedKg < 1 ? `${Math.round(result.seedGrams)} g` : `${result.seedKg.toFixed(2)} kg`}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Packs to Buy</p><p className="text-lg font-bold">{result.packs > 0 ? result.packs.toLocaleString('en-GB') : '-'}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Lawn Area</p><p className="text-lg font-bold">{result.area.toLocaleString('en-GB', { maximumFractionDigits: 2 })} m²</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Cost of Packs</p><p className="text-lg font-bold">{result.cost > 0 ? formatCurrency(result.cost) : '-'}</p></div>
        </div>
        <p className="text-sm text-muted-foreground">Use the g/m² rate on your packet. If it only says how much it covers, that can be the lighter overseeding rate, so check before you use it for a new lawn. For several patches, enter the total area as the length and put 1 as the width.</p>
        </div>
      )}
    </div>
  )
}
