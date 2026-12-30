import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const DENSITY_T_PER_M3 = 1.6 // an 800 kg bulk bag covers about 10 m² at 50 mm (Stone Warehouse): 0.8 t / 0.5 m³
const BULK_BAG_M3 = 0.5
const BULK_BAG_TONNES = 0.8
// Compacted Type 1 at 2.1 t/m³, as in the paving calculator, and about £80 a tonne with VAT, before delivery (a £70.22 bulk bag holds 900 kg)
const SUBBASE_T = 2.1
const SUBBASE_PRICE = 80

const num = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

function calculate(length: number, width: number, depth: number, pricePerTonne: number, bagKg: number, subBaseMm: number) {
  const volumeM3 = length * width * (depth / 1000) // depth in mm
  const tonnes = volumeM3 * DENSITY_T_PER_M3
  // Whole bags only. The small tolerance stops float noise adding a bag (4 x 3 m x 50 mm is 0.6000000000000001 m³, not 0.6).
  const bags = Math.ceil((tonnes * 1000) / bagKg - 1e-9)
  const bulkBags = Math.ceil(volumeM3 / BULK_BAG_M3 - 1e-9)
  const cost = tonnes * pricePerTonne
  const bulkBagsCost = bulkBags * BULK_BAG_TONNES * pricePerTonne

  const subBaseT = length * width * (subBaseMm / 1000) * SUBBASE_T

  return { volumeM3, tonnes, bags, bulkBags, cost, bulkBagsCost, subBaseT }
}

export default function GravelCalculator() {
  const [length, setLength] = useState('5')
  const [width, setWidth] = useState('3')
  const [depth, setDepth] = useState('50')
  const [price, setPrice] = useState('95')
  const [bagKg, setBagKg] = useState('25')
  const [subBase, setSubBase] = useState('0')

  const l = num(length)
  const w = num(width)
  const d = num(depth)
  const p = num(price)
  const sb = num(subBase)
  const result = useMemo(() => calculate(l, w, d, p, Number(bagKg), sb), [l, w, d, p, bagKg, sb])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Length (m)</label><input type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Width (m)</label><input type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Width (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Depth (mm)</label><input type="number" min="0" max="500" value={depth} onChange={(e) => setDepth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Depth (mm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Price (£/tonne)</label><input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Price (£/tonne)" /></div>
        <div><label className="block text-sm font-medium mb-2">Small Bag Size</label><select value={bagKg} onChange={(e) => setBagKg(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Small bag size"><option value="25">25 kg</option><option value="20">20 kg</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Sub-base (mm)</label><input type="number" min="0" step="25" value={subBase} onChange={(e) => setSubBase(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Sub-base (mm)" /></div>
      </div>

      {!(l > 0 && w > 0 && d >= 10) && (
        <p className="text-sm text-destructive" role="alert">{l > 0 && w > 0 && d > 0 ? 'Depth is in millimetres: enter 50 for 50 mm (5 cm).' : 'Enter the length, width and depth of the gravel.'}</p>
      )}

      {l > 0 && w > 0 && d >= 10 && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Volume</p><p className="text-xl font-bold text-primary">{result.volumeM3.toFixed(2)} m³</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Weight</p><p className="text-lg font-bold">{result.tonnes.toFixed(2)} tonnes</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Bulk Bags (800kg)</p><p className="text-lg font-bold">{result.bulkBags.toLocaleString('en-GB')}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{bagKg}kg Bags</p><p className="text-lg font-bold">{result.bags.toLocaleString('en-GB')}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Gravel Cost</p><p className="text-lg font-bold">{p > 0 ? formatCurrency(result.cost) : '-'}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            {p > 0 && <p>Cost is for the weight needed at 1.6 t/m³. {result.bulkBags.toLocaleString('en-GB')} whole bulk bag{result.bulkBags === 1 ? '' : 's'} at this price would be {formatCurrency(result.bulkBagsCost)}. Small bags can cost twice as much per tonne. Delivery may be extra.</p>}
            {result.subBaseT > 0
              ? <p>The sub-base is about {result.subBaseT.toFixed(1)} tonnes as compacted Type 1, roughly {formatCurrency(Math.round(result.subBaseT * SUBBASE_PRICE))} at £{SUBBASE_PRICE} a tonne, and is not in the cost above. A drive that has to let rain through needs open-graded stone (4/20 or Type 3) instead, so ask the seller for its weight and price.</p>
              : <p>A new driveway also needs about 150 mm of sub-base. Enter it above to see the weight and rough cost.</p>}
            <p>For a circle or several patches, work out the total area, enter it as the length and put 1 as the width. Check for pipes and cables before you dig.</p>
          </div>
        </div>
      )}
    </div>
  )
}
