import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

const SOIL_T_PER_M3 = 1.3 // working assumption, shared with the raised bed calculator
// Small bags are sold by volume (25, 30 or 35 L) or by weight (25 kg, about 19 L at 1.3 t/m³)
const SMALL_BAGS: Record<string, { label: string; litres: number }> = {
  '25': { label: '25 L', litres: 25 },
  '30': { label: '30 L', litres: 30 },
  '35': { label: '35 L', litres: 35 },
  '25kg': { label: '25 kg', litres: 25 / SOIL_T_PER_M3 },
}

const num = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

function calculate(length: number, width: number, depth: number, pricePerTonne: number, bulkBagLitres: number, smallBagLitres: number) {
  const volumeM3 = length * width * (depth / 1000)
  const tonnes = volumeM3 * SOIL_T_PER_M3
  // the tolerance stops float noise (117.00000000000001) rounding up to an extra bag
  const bags = Math.ceil(volumeM3 * 1000 / smallBagLitres - 1e-9)
  const bulkBags = bulkBagLitres > 0 ? Math.ceil(volumeM3 * 1000 / bulkBagLitres - 1e-9) : 0
  const cost = tonnes * pricePerTonne
  const bulkBagsCost = bulkBags * (bulkBagLitres / 1000) * SOIL_T_PER_M3 * pricePerTonne

  return { volumeM3, tonnes, bags, bulkBags, cost, bulkBagsCost }
}

export default function TopsoilCalculator() {
  const [length, setLength] = useState('5')
  const [width, setWidth] = useState('3')
  const [depth, setDepth] = useState('150')
  const [price, setPrice] = useState('150')
  const [bulkBag, setBulkBag] = useState('600')

  const [smallBag, setSmallBag] = useState('25')

  const p = num(price)
  const result = useMemo(() => calculate(num(length), num(width), num(depth), num(price), num(bulkBag), SMALL_BAGS[smallBag].litres), [length, width, depth, price, bulkBag, smallBag])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Length (m)</label><input type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Width (m)</label><input type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Width (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Depth (mm)</label><input type="number" min="0" max="500" value={depth} onChange={(e) => setDepth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Depth (mm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Price (£/tonne)</label><input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Price (£/tonne)" /></div>
        <div><label className="block text-sm font-medium mb-2">Bulk Bag Size (L)</label><input type="number" min="0" step="50" value={bulkBag} onChange={(e) => setBulkBag(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Bulk bag size (litres)" /></div>
        <div><label className="block text-sm font-medium mb-2">Small Bag Size</label><select value={smallBag} onChange={(e) => setSmallBag(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Small bag size">{Object.entries(SMALL_BAGS).map(([k, b]) => <option key={k} value={k}>{b.label}</option>)}</select></div>
      </div>
      {!(result.volumeM3 > 0 && num(depth) >= 1) && (
        <p className="text-sm text-destructive" role="alert">{result.volumeM3 > 0 ? 'Depth is in millimetres: enter 150 for 150 mm (15 cm).' : 'Enter the length, width and depth of the topsoil.'}</p>
      )}
      {result.volumeM3 > 0 && num(depth) >= 1 && num(depth) <= 30 && (
        <p className="text-sm text-destructive" role="status">Depth is read as {num(depth)} mm, a thin top dressing. If you meant {num(depth)} cm, enter {num(depth) * 10}.</p>
      )}
      {result.volumeM3 > 0 && num(depth) >= 1 && (
        <div className="space-y-3 animate-fade-in-up">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Volume</p><p className="text-xl font-bold text-primary">{result.volumeM3.toFixed(2)} m³</p><p className="text-xs text-muted-foreground">{Math.round(result.volumeM3 * 1000).toLocaleString('en-GB')} litres</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Weight</p><p className="text-lg font-bold">{result.tonnes.toFixed(2)} tonnes</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{SMALL_BAGS[smallBag].label} Bags</p><p className="text-lg font-bold">{result.bags.toLocaleString('en-GB')}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Bulk Bags</p><p className="text-lg font-bold">{result.bulkBags > 0 ? result.bulkBags.toLocaleString('en-GB') : '-'}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Est. Cost (before delivery)</p><p className="text-lg font-bold">{p > 0 ? formatCurrency(result.cost) : '-'}</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          {p > 0 && result.bulkBags > 0 && <p>Cost is for the exact weight. {result.bulkBags.toLocaleString('en-GB')} whole bulk bag{result.bulkBags === 1 ? '' : 's'} at this price would be {formatCurrency(result.bulkBagsCost)}.</p>}
          <p>Check whether your small bags are sold in litres or kilograms: a 25 kg bag holds only about 19 L.</p>
          {num(depth) > 5 && <p>Do not spread this depth over living grass. The RHS top-dresses a lawn at 2 to 3 kg per m², about 2 mm.</p>}
        </div>
        </div>
      )}
    </div>
  )
}
