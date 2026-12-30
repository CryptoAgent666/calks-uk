import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// Compacted Type 1 at 2.1 t/m³. A mortar bed is 4 parts sand to 1 of cement, with sand at 1.8 t/m³ and cement at 2.1
const SUBBASE_T = 2.1
const MORTAR_SAND_T = 1.8 * (4 / 5)
const MORTAR_CEMENT_T = 2.1 * (1 / 5)
const SAND_BED_T = 1.75
// J T Atkinson's list on 30 December 2026, including VAT and before delivery: a bulk bag, and a small bag of 25kg
const TYPE_1 = { bulkT: 0.9, bulk: 70.22, small: 4.38 }
const SHARP_SAND = { bulkT: 0.85, bulk: 70.97, small: 4.14 }
const CEMENT_PRICE = 8.57
const JOINTING_SAND_PRICE = 5.52

// Whole bulk bags, with small bags for the rest where they cost less than one more bulk bag
function buyBags(tonnes: number, p: typeof TYPE_1) {
  let bulk = Math.floor(tonnes / p.bulkT + 1e-9)
  let small = Math.max(0, Math.ceil(((tonnes - bulk * p.bulkT) * 1000) / 25 - 1e-6))
  if (small * p.small >= p.bulk) {
    bulk += 1
    small = 0
  }
  const label = [bulk > 0 && `${bulk} bulk ${bulk === 1 ? 'bag' : 'bags'}`, small > 0 && `${small} small ${small === 1 ? 'bag' : 'bags'}`].filter(Boolean).join(' + ')
  return { label, cost: bulk * p.bulk + small * p.small }
}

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
  const subBase = buyBags(subBaseT, TYPE_1)
  const bedSand = buyBags(bedSandT, SHARP_SAND)
  const cost = subBase.cost + bedSand.cost + cementBags * CEMENT_PRICE

  return { subBaseT, bedSandT, cementBags, cost, subBaseBags: subBase.label, bedSandBags: bedSand.label }
}

// Slabs used in straight rows, where a cut slab gives as many strips as fit across it. All sizes in cm
function slabsInRows(length: number, width: number, a: number, b: number, gap: number) {
  const across = Math.floor((length + gap) / (a + gap) + 1e-9)
  const down = Math.floor((width + gap) / (b + gap) + 1e-9)
  // A strip under 1cm is lost in the joints
  const strip = (left: number) => (left < 1 ? 0 : left)
  const cutA = strip(length - across * (a + gap))
  const cutB = strip(width - down * (b + gap))
  // 3mm for the saw
  const fromA = cutA ? Math.floor((a + 0.3) / (cutA + 0.3) + 1e-9) : 1
  const fromB = cutB ? Math.floor((b + 0.3) / (cutB + 0.3) + 1e-9) : 1
  let slabs = across * down + (cutA ? Math.ceil(down / fromA) : 0) + (cutB ? Math.ceil(across / fromB) : 0)
  if (cutA && cutB) {
    // The corner comes from a spare strip or an offcut if one is large enough, or else from one more slab
    const spareA = down > 0 && (down % fromA > 0 || (a - fromA * cutA >= cutB && b >= cutA))
    const spareB = across > 0 && (across % fromB > 0 || (b - fromB * cutB >= cutA && a >= cutB))
    if (!spareA && !spareB) slabs += 1
  }
  return slabs
}

function calculate(areaLength: number, areaWidth: number, slabLength: number, slabWidth: number, jointGap: number, wastePct: number, pricePerSlab: number) {
  const area = areaLength * areaWidth
  // A blank or zero slab dimension gives no result rather than a 1cm "slab" made of the joint
  const slabArea = slabLength > 0 && slabWidth > 0 ? ((slabLength + jointGap) * (slabWidth + jointGap)) / 10000 : 0 // cm to m
  const slabsRaw = slabArea > 0 ? area / slabArea : 0
  const withWaste = Math.ceil(slabsRaw * (1 + wastePct / 100) - 1e-9)
  // Blocks are laid in patterns and their cuts are small, so the allowance covers them
  const blocks = slabLength * slabWidth <= 400
  const [l, w, a, b] = [areaLength * 100, areaWidth * 100, slabLength, slabWidth]
  const inRows = slabArea > 0 && area > 0 && !blocks ? Math.min(slabsInRows(l, w, a, b, jointGap), slabsInRows(l, w, b, a, jointGap)) : 0
  const slabsNeeded = Math.max(withWaste, inRows)
  // The nearest patio that takes whole slabs only
  const whole = (x: number, y: number) => {
    const count = (side: number, slab: number) => Math.max(1, Math.round((side + jointGap) / (slab + jointGap)))
    const [wholeA, wholeB] = [count(l, x), count(w, y)]
    const [wholeL, wholeW] = [(wholeA * (x + jointGap) - jointGap) / 100, (wholeB * (y + jointGap) - jointGap) / 100]
    return { along: x, wholeA, wholeB, wholeL, wholeW, off: Math.abs(wholeL - areaLength) + Math.abs(wholeW - areaWidth) }
  }
  // Slabs that are not square can be turned, so take the way round that comes closer
  const straight = whole(a, b)
  const turned = whole(b, a)
  const nearest = turned.off < straight.off - 0.005 ? turned : straight
  const cost = slabsNeeded * pricePerSlab
  // Kiln-dried sand for blocks: a merchant quotes 3.3kg per m² for 50mm blocks, 4.5kg for 60mm and 5.7kg for 80mm
  const sandKg = Math.ceil(area * 5 - 1e-9)

  return { area, slabsNeeded, cost, sandKg, blocks, inRows, rowsDecide: inRows > withWaste, nothingOver: inRows > 0 && inRows >= withWaste, ...nearest }
}

export default function PavingCalculator() {
  const [al, setAl] = useState('4')
  const [aw, setAw] = useState('3')
  const [sl, setSl] = useState('60')
  const [sw, setSw] = useState('60')
  const [gap, setGap] = useState('10')
  const [waste, setWaste] = useState('5')
  const [price, setPrice] = useState('10.50')
  const [ownPrice, setOwnPrice] = useState(false)
  const [subBase, setSubBase] = useState('100')
  const [bed, setBed] = useState<Bed>('mortar')
  const [bedMm, setBedMm] = useState('30')
  const [labour, setLabour] = useState('0')

  const slabEntered = parseFloat(sl) > 0 && parseFloat(sw) > 0
  const areaEntered = parseFloat(al) > 0 && parseFloat(aw) > 0
  // Shops give slab sizes in millimetres, and the boxes take centimetres
  const slabUnit = slabEntered && [num(sl), num(sw)].some((v) => v < 2 || v > 150)
  const areaUnit = areaEntered && Math.max(num(al), num(aw)) > 200
  const depthUnit = (num(subBase) > 0 && num(subBase) < 50) || (num(bedMm) > 0 && num(bedMm) < 10)
  const result = useMemo(() => calculate(num(al), num(aw), num(sl), num(sw), num(gap) / 10, num(waste), num(price)), [al, aw, sl, sw, gap, waste, price])
  const base = calculateBase(result.area, num(subBase), num(bedMm), bed)
  const jointingBags = bed === 'sand' ? Math.ceil(result.sandKg / 25) : 0
  const total = result.cost + base.cost + jointingBags * JOINTING_SAND_PRICE + result.area * num(labour)
  // The buttons set size and price together. A size typed by hand must not keep the price of another slab without a word
  const [side1, side2] = [Math.max(num(sl), num(sw)), Math.min(num(sl), num(sw))]
  const otherSize = ownPrice ? undefined : SIZES.find((s) => s.price === num(price) && !(s.sl === side1 && s.sw === side2))

  const pick = (s: typeof SIZES[number]) => {
    setSl(String(s.sl)); setSw(String(s.sw)); setGap(String(s.gap)); setBed(s.bed); setBedMm(String(s.bedMm)); setPrice(s.price.toFixed(2)); setOwnPrice(false)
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
        <div><label className="block text-sm font-medium mb-2">Price/Slab (£)</label><input type="number" min="0" step="0.01" value={price} onChange={(e) => { setPrice(e.target.value); setOwnPrice(true) }} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Price/Slab (£)" /></div>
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

      {slabUnit && (
        <p className="text-sm text-destructive" role="alert">Slab sizes go in centimetres here: a 600 x 600 mm slab is 60 by 60.</p>
      )}

      {areaUnit && (
        <p className="text-sm text-destructive" role="alert">The area goes in metres: 4 m is 4, not 400.</p>
      )}

      {depthUnit && (
        <p className="text-sm text-destructive" role="alert">Depths go in millimetres: 10 cm of sub-base is 100, not 10.</p>
      )}

      {result.slabsNeeded > 0 && !slabUnit && !areaUnit && (
        <div className="space-y-3 animate-fade-in-up">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">{result.blocks ? 'Blocks Needed' : 'Slabs Needed'}</p><p className="text-xl font-bold text-primary">{result.slabsNeeded.toLocaleString('en-GB')}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Area</p><p className="text-lg font-bold">{result.area.toFixed(1)} m²</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{result.blocks ? 'Block Cost' : 'Slab Cost'}</p><p className="text-lg font-bold">{num(price) > 0 ? formatCurrency(result.cost) : 'Enter a price'}</p></div>
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">{num(labour) > 0 ? 'Total Estimate' : 'Materials Total'}</p><p className="text-xl font-bold text-primary">{formatCurrency(Math.round(total))}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Type 1 Sub-base</p><p className="text-lg font-bold">{base.subBaseT.toFixed(1)} t</p><p className="text-xs text-muted-foreground">{base.subBaseBags}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Sand for Bed</p><p className="text-lg font-bold">{base.bedSandT.toFixed(2)} t</p><p className="text-xs text-muted-foreground">{base.bedSandBags}</p></div>
          {bed === 'mortar'
            ? <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Cement (25kg)</p><p className="text-lg font-bold">{base.cementBags} {base.cementBags === 1 ? 'bag' : 'bags'}</p></div>
            : <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Jointing Sand</p><p className="text-lg font-bold">{result.sandKg.toLocaleString('en-GB')} kg</p><p className="text-xs text-muted-foreground">{jointingBags} small {jointingBags === 1 ? 'bag' : 'bags'}</p></div>}
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total per m²</p><p className="text-lg font-bold">{formatCurrency(Math.round(total / result.area))}</p></div>
        </div>
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
          {otherSize && <p className="text-destructive">£{otherSize.price.toFixed(2)} is the starting price for {otherSize.bed === 'sand' ? 'blocks of 200x100 mm' : `${otherSize.label} slabs`}. Type the price of your own size.</p>}
          <p>{num(price) > 0 ? `The total is the ${result.blocks ? 'blocks' : 'slabs'}, the` : `Enter a price to add the ${result.blocks ? 'blocks' : 'slabs'}. For now the total is only the`} sub-base, the bed{bed === 'sand' ? ', the jointing sand' : ''} and any labour rate you enter, in whole bags. Bulk bags hold about 900 kg of Type 1 (£{TYPE_1.bulk}) or 850 kg of sharp sand (£{SHARP_SAND.bulk}), small bags 25 kg. Those are J T Atkinson's prices on 30 December 2026 with VAT, before delivery, and cement is £{CEMENT_PRICE} a bag. Digging out, a skip, edging, pointing and drains are extra.</p>
          {num(labour) === 0 && <p>No labour is included. MyJobQuote (November 2026) puts labour alone at about £20 to £40 per m².</p>}
          {result.nothingOver && <p>{result.rowsDecide ? 'The cut edges decide the count here. ' : ''}Laid in straight rows this area uses {result.inRows.toLocaleString('en-GB')} {result.inRows === 1 ? 'slab' : 'slabs'}{result.rowsDecide ? `, more than the area plus ${num(waste)}%` : ', cut edges included'}, with nothing over for a breakage. Buy one or two more.</p>}
          {!result.blocks && <p>The nearest size with no cutting is {result.wholeL.toFixed(2)} m by {result.wholeW.toFixed(2)} m, which takes {result.wholeA} by {result.wholeB} whole slabs{num(sl) !== num(sw) && ` with their ${Math.round(result.along * 10)} mm side along the ${result.wholeL.toFixed(2)} m`}. For an L-shape, work out each rectangle on its own and add them.</p>}
          {bed === 'sand' && Math.max(num(sl), num(sw)) > 45 && <p className="text-destructive">A loose sand bed only suits slabs up to 450 x 450 mm. Choose the mortar bed for these.</p>}
          {result.blocks && <p>Under a drive allow 100 to 150 mm of Type 1 on firm ground and 250 to 325 mm on soft ground.</p>}
          <p>Finish the surface at least 150 mm below the damp-proof course and sloping away from the house. Cut slabs wet, outdoors and in an FFP3 mask, and keep wet mortar off your skin.</p>
        </div>
        </div>
      )}
    </div>
  )
}
