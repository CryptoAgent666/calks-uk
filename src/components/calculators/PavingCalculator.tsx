import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Compacted Type 1 at 2.1 t/m³. A mortar bed is 4 parts sand to 1 of cement, with sand at 1.8 t/m³ and cement at 2.1
const SUBBASE_T = 2.1
const MORTAR_SAND_T = 1.8 * (4 / 5)
const MORTAR_CEMENT_T = 2.1 * (1 / 5)
const SAND_BED_T = 1.75
// Rounded from merchant prices listed in December 2026, including VAT and before delivery
const SUBBASE_PRICE = 80 // a tonne
const SAND_PRICE = 75 // a tonne
const CEMENT_PRICE = 7.2 // a 25kg bag

type Bed = 'mortar' | 'sand'
const SIZES: { label: string; sl: number; sw: number; gap: number; bed: Bed; bedMm: number; price: number }[] = [
  { label: '600x600 mm', sl: 60, sw: 60, gap: 10, bed: 'mortar', bedMm: 30, price: 10.5 },
  { label: '900x600 mm', sl: 90, sw: 60, gap: 10, bed: 'mortar', bedMm: 30, price: 18 },
  { label: '450x450 mm', sl: 45, sw: 45, gap: 10, bed: 'mortar', bedMm: 30, price: 6.4 },
  { label: 'Blocks 200x100 mm', sl: 20, sw: 10, gap: 0, bed: 'sand', bedMm: 50, price: 0.41 },
]

const num = (v: string) => Math.max(0, parseFloat(v) || 0)

function calculateBase(area: number, subBaseMm: number, bedMm: number, bed: Bed) {
  const subBaseT = area * (subBaseMm / 1000) * SUBBASE_T
  const bedM3 = area * (bedMm / 1000)
  const bedSandT = bedM3 * (bed === 'mortar' ? MORTAR_SAND_T : SAND_BED_T)
  const cementBags = bed === 'mortar' ? Math.ceil((bedM3 * MORTAR_CEMENT_T * 1000) / 25 - 1e-9) : 0
  const cost = subBaseT * SUBBASE_PRICE + bedSandT * SAND_PRICE + cementBags * CEMENT_PRICE

  return { subBaseT, bedSandT, cementBags, cost }
}

function calculate(areaLength: number, areaWidth: number, slabLength: number, slabWidth: number, jointGap: number, wastePct: number, pricePerSlab: number) {
  const area = areaLength * areaWidth
  // A blank or zero slab dimension gives no result rather than a 1cm "slab" made of the joint
  const slabArea = slabLength > 0 && slabWidth > 0 ? ((slabLength + jointGap) * (slabWidth + jointGap)) / 10000 : 0 // cm to m
  const slabsRaw = slabArea > 0 ? area / slabArea : 0
  const slabsNeeded = Math.ceil(slabsRaw * (1 + wastePct / 100) - 1e-9)
  const cost = slabsNeeded * pricePerSlab
  // Kiln-dried sand for blocks: a merchant quotes 3.3kg per m² for 50mm blocks, 4.5kg for 60mm and 5.7kg for 80mm
  const sandKg = Math.ceil(area * 5 - 1e-9)

  return { area, slabsNeeded, cost, sandKg }
}

export default function PavingCalculator() {
  const [al, setAl] = useState('4')
  const [aw, setAw] = useState('3')
  const [sl, setSl] = useState('60')
  const [sw, setSw] = useState('60')
  const [gap, setGap] = useState('10')
  const [waste, setWaste] = useState('5')
  const [price, setPrice] = useState('10.50')
  const [subBase, setSubBase] = useState('100')
  const [bed, setBed] = useState<Bed>('mortar')
  const [bedMm, setBedMm] = useState('30')
  const [labour, setLabour] = useState('0')

  const slabEntered = parseFloat(sl) > 0 && parseFloat(sw) > 0
  const areaEntered = parseFloat(al) > 0 && parseFloat(aw) > 0
  const result = useMemo(() => calculate(num(al), num(aw), num(sl), num(sw), num(gap) / 10, num(waste), num(price)), [al, aw, sl, sw, gap, waste, price])
  const base = calculateBase(result.area, num(subBase), num(bedMm), bed)
  const total = result.cost + base.cost + result.area * num(labour)

  const pick = (s: typeof SIZES[number]) => {
    setSl(String(s.sl)); setSw(String(s.sw)); setGap(String(s.gap)); setBed(s.bed); setBedMm(String(s.bedMm)); setPrice(s.price.toFixed(2))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {SIZES.map((s) => (
          <button key={s.label} type="button" onClick={() => pick(s)} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent">{s.label}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Area Length (m)</label><input type="number" min="0" step="0.1" value={al} onChange={(e) => setAl(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Area Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Area Width (m)</label><input type="number" min="0" step="0.1" value={aw} onChange={(e) => setAw(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Area Width (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Slab Length (cm)</label><input type="number" min="1" value={sl} onChange={(e) => setSl(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Slab Length (cm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Slab Width (cm)</label><input type="number" min="1" value={sw} onChange={(e) => setSw(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Slab Width (cm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Joint Width (mm)</label><input type="number" min="0" value={gap} onChange={(e) => setGap(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Joint Width (mm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Wastage (%)</label><input type="number" min="0" max="20" value={waste} onChange={(e) => setWaste(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Wastage (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Price/Slab (£)</label><input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Price/Slab (£)" /></div>
        <div><label className="block text-sm font-medium mb-2">Sub-base (mm)</label><input type="number" min="0" step="25" value={subBase} onChange={(e) => setSubBase(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Sub-base (mm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Bed</label><select value={bed} onChange={(e) => setBed(e.target.value as Bed)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Bed"><option value="mortar">Mortar 4:1</option><option value="sand">Sharp sand</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Bed Depth (mm)</label><input type="number" min="0" step="5" value={bedMm} onChange={(e) => setBedMm(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Bed Depth (mm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Labour (£/m²)</label><input type="number" min="0" step="1" value={labour} onChange={(e) => setLabour(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Labour (£/m²)" /></div>
      </div>

      {!areaEntered && (
        <p className="text-sm text-destructive" role="alert">Enter the length and width of the area you are paving.</p>
      )}

      {!slabEntered && (
        <p className="text-sm text-destructive" role="alert">Enter the slab length and width to see how many you need.</p>
      )}

      {result.slabsNeeded > 0 && (
        <div className="space-y-3 animate-fade-in-up">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Slabs Needed</p><p className="text-xl font-bold text-primary">{result.slabsNeeded.toLocaleString('en-GB')}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Area</p><p className="text-lg font-bold">{result.area.toFixed(1)} m²</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Slab Cost</p><p className="text-lg font-bold">{formatCurrency(result.cost)}</p></div>
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Total Estimate</p><p className="text-xl font-bold text-primary">{formatCurrency(Math.round(total))}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Type 1 Sub-base</p><p className="text-lg font-bold">{base.subBaseT.toFixed(1)} t</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Sand for Bed</p><p className="text-lg font-bold">{base.bedSandT.toFixed(2)} t</p></div>
          {bed === 'mortar'
            ? <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Cement (25kg)</p><p className="text-lg font-bold">{base.cementBags} {base.cementBags === 1 ? 'bag' : 'bags'}</p></div>
            : <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Jointing Sand</p><p className="text-lg font-bold">{result.sandKg.toLocaleString('en-GB')} kg</p></div>}
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total per m²</p><p className="text-lg font-bold">{formatCurrency(Math.round(total / result.area))}</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          <p>The total is slabs, sub-base, bed and any labour rate you enter. It prices Type 1 at £{SUBBASE_PRICE} a tonne, sharp sand at £{SAND_PRICE} a tonne and cement at {formatCurrency(CEMENT_PRICE)} a bag, close to merchant prices in December 2026 with VAT, before delivery. Digging out, a skip, edging, pointing and drains are extra.</p>
          <p>Finish the surface at least 150 mm below the damp-proof course and sloping away from the house. Cut slabs wet, outdoors and in an FFP3 mask, and keep wet mortar off your skin.</p>
        </div>
        </div>
      )}
    </div>
  )
}
