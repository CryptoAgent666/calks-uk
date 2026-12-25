import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const num = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)
// Loose bark: Gravel Master lists 250-350 kg per m³ (December 2026); wet or composted material is heavier
const BARK_KG_PER_LITRE = [0.25, 0.35]

function calculate(length: number, width: number, depth: number, pricePerBag: number, bulkBagLitres: number, bulkBagPrice: number) {
  const volumeM3 = length * width * (depth / 1000) // depth in mm
  const litres = volumeM3 * 1000
  // the tolerance stops float noise (300.00000000000006) rounding up to an extra bag
  const bags50L = Math.ceil(litres / 50 - 1e-9)
  const bags100L = Math.ceil(litres / 100 - 1e-9)
  const bulkBags = bulkBagLitres > 0 ? Math.ceil(litres / bulkBagLitres - 1e-9) : 0
  const cost50 = bags50L * pricePerBag
  const costBulk = bulkBags * bulkBagPrice
  return { volumeM3, litres, bags50L, bags100L, bulkBags, cost50, costBulk }
}

export default function MulchCalculator() {
  const [length, setLength] = useState('6')
  const [width, setWidth] = useState('2')
  const [depth, setDepth] = useState('75')
  const [price, setPrice] = useState('5')
  const [bulkBag, setBulkBag] = useState('500')
  const [bulkPrice, setBulkPrice] = useState('110')
  const p = num(price)
  const bl = num(bulkBag)
  const bp = num(bulkPrice)
  const result = useMemo(() => calculate(num(length), num(width), num(depth), p, bl, bp), [length, width, depth, p, bl, bp])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Length (m)</label><input type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Width (m)</label><input type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Width (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Depth (mm)</label><input type="number" min="0" max="200" value={depth} onChange={(e) => setDepth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Depth (mm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Price/50L Bag (£)</label><input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Price/50L Bag (£)" /></div>
        <div><label className="block text-sm font-medium mb-2">Bulk Bag Size (L)</label><input type="number" min="0" step="50" value={bulkBag} onChange={(e) => setBulkBag(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Bulk bag size (litres)" /></div>
        <div><label className="block text-sm font-medium mb-2">Price/Bulk Bag (£)</label><input type="number" min="0" step="0.01" value={bulkPrice} onChange={(e) => setBulkPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Price/Bulk Bag (£)" /></div>
      </div>
      {!(result.volumeM3 > 0 && num(depth) >= 10) && (
        <p className="text-sm text-destructive" role="alert">{result.volumeM3 > 0 ? 'Depth is in millimetres: enter 75 for 75 mm (7.5 cm).' : 'Enter the length, width and depth of the mulch.'}</p>
      )}
      {result.volumeM3 > 0 && num(depth) >= 10 && (
        <div className="space-y-3 animate-fade-in-up">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Volume</p><p className="text-xl font-bold text-primary">{Math.round(result.litres).toLocaleString('en-GB')} litres</p><p className="text-xs text-muted-foreground">{result.volumeM3.toFixed(2)} m³</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">50L Bags</p><p className="text-lg font-bold">{result.bags50L.toLocaleString('en-GB')}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">100L Bags</p><p className="text-lg font-bold">{result.bags100L.toLocaleString('en-GB')}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Bulk Bags</p><p className="text-lg font-bold">{result.bulkBags > 0 ? result.bulkBags.toLocaleString('en-GB') : '-'}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Cost in 50L Bags</p><p className="text-lg font-bold">{p > 0 ? formatCurrency(result.cost50) : '-'}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Cost in Bulk Bags</p><p className="text-lg font-bold">{result.costBulk > 0 ? formatCurrency(result.costBulk) : '-'}</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          {p > 0 && result.costBulk > 0 && <p>Per m³ that is {formatCurrency(p * 20)} in 50L bags and {formatCurrency((bp / bl) * 1000)} in bulk bags. Check whether each price includes delivery.</p>}
          <p>As loose bark it weighs about {Math.round(result.litres * BARK_KG_PER_LITRE[0]).toLocaleString('en-GB')} to {Math.round(result.litres * BARK_KG_PER_LITRE[1]).toLocaleString('en-GB')} kg. Wet bark and compost are heavier.</p>
          <p>For a circle or several beds, work out the total area, enter it as the length and put 1 as the width. A circle is 3.14 × radius × radius.</p>
          <p>If you have a dog, avoid cocoa shell mulch and spent hops, which are poisonous to dogs.</p>
        </div>
        </div>
      )}
    </div>
  )
}
