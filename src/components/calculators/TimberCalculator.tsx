import { useState, useMemo } from 'react'
import CalcTabs from '@/components/CalcTabs'
import { formatCurrency } from '@/utils'

const CUBIC_METRES_PER_BOARD_FOOT = 0.0283168 / 12 // one twelfth of a cubic foot

function calculate(lengthM: number, widthMm: number, heightMm: number, quantity: number, pricePerM: number) {
  const volumePerPiece = (lengthM * (widthMm / 1000) * (heightMm / 1000))
  const totalVolume = volumePerPiece * quantity
  const totalLength = lengthM * quantity
  const totalCost = totalLength * pricePerM
  const boardFeet = totalVolume / CUBIC_METRES_PER_BOARD_FOOT

  return { volumePerPiece, totalVolume, totalLength, totalCost, boardFeet }
}

const num = (v: string) => Math.max(0, parseFloat(v) || 0)

function VolumeTool() {
  const [length, setLength] = useState('2.4')
  const [width, setWidth] = useState('100')
  const [height, setHeight] = useState('47')
  const [qty, setQty] = useState('10')
  const [price, setPrice] = useState('2.25')

  const l = num(length)
  const w = num(width)
  const h = num(height)
  const q = Math.floor(num(qty))
  const p = num(price)
  const result = useMemo(() => calculate(l, w, h, q, p), [l, w, h, q, p])
  const entered = q > 0 && l > 0 && w > 0 && h > 0
  const wrongUnit = entered && (l > 100 || w < 5 || h < 5)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Length (m)</label><input type="number" min="0" max="6" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Width (mm)</label><input type="number" min="10" max="300" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Width (mm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Thickness (mm)</label><input type="number" min="10" max="200" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Thickness (mm)" /></div>
        <div><label className="block text-sm font-medium mb-2">Quantity</label><input type="number" min="1" max="200" value={qty} onChange={(e) => setQty(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Quantity" /></div>
        <div><label className="block text-sm font-medium mb-2">Price (£/m)</label><input type="number" min="0" step="0.1" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Price (£/m)" /></div>
      </div>
      <div className="flex flex-wrap gap-2">{[{l:'25x50mm',w:50,h:25},{l:'47x100mm',w:100,h:47},{l:'47x150mm',w:150,h:47},{l:'100x100mm',w:100,h:100}].map(s => <button key={s.l} onClick={() => {setWidth(s.w.toString());setHeight(s.h.toString())}} className="px-3 py-1.5 rounded-lg bg-muted text-sm font-medium hover:bg-accent">{s.l}</button>)}</div>

      {!entered && (
        <p className="text-sm text-destructive" role="alert">Enter a length, width, thickness and quantity above zero.</p>
      )}

      {wrongUnit && (
        <p className="text-sm text-destructive" role="alert">The length goes in metres and the width and thickness in millimetres: 2.4 m by 100 mm by 47 mm.</p>
      )}

      {entered && !wrongUnit && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 animate-fade-in-up">
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Total Length</p><p className="text-xl font-bold text-primary">{result.totalLength.toFixed(1)}m</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total Volume</p><p className="text-lg font-bold">{result.totalVolume.toFixed(3)} m³</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Per Piece</p><p className="text-lg font-bold">{result.volumePerPiece.toFixed(4)} m³</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Board Feet</p><p className="text-lg font-bold">{result.boardFeet.toFixed(1)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Est. Cost</p><p className="text-lg font-bold">{formatCurrency(result.totalCost)}</p></div>
        </div>
      )}
    </div>
  )
}

// Finished thickness, which is what the top and bottom plates take off the height of each stud
const STUD_SIZES = {
  cls89: { name: '38x89 CLS', thickness: 38, price: '1.60' },
  cls63: { name: '38x63 CLS', thickness: 38, price: '1.60' },
  sawn47: { name: '47x100', thickness: 45, price: '2.25' },
}
type StudSize = keyof typeof STUD_SIZES

function calculateStudWall(lengthM: number, heightM: number, centresMm: number, thicknessMm: number, nogginRows: number, wastePct: number, pricePerM: number) {
  // Rounded up so that no bay is wider than the spacing, plus one stud to close the wall
  const studs = Math.ceil((lengthM * 1000) / centresMm - 1e-9) + 1
  const cutLengthMm = Math.round(heightM * 1000 - 2 * thicknessMm)
  const studMetres = studs * heightM
  const plateMetres = 2 * lengthM
  const nogginMetres = nogginRows * Math.max(0, lengthM - (studs * thicknessMm) / 1000)
  const netMetres = studMetres + plateMetres + nogginMetres
  const totalMetres = netMetres * (1 + wastePct / 100)

  return { studs, cutLengthMm, studMetres, plateMetres, nogginMetres, netMetres, totalMetres, cost: totalMetres * pricePerM }
}

// Lengths merchants sell. Not every size comes in every length
const STOCK_MM = [2400, 3000, 3600, 4200, 4800]
const SAW_MM = 3

// Whole lengths needed for each stock length that is long enough for a stud. The longest pieces are cut first
function lengthsToBuy(lengthM: number, studs: number, studMm: number, centresMm: number, thicknessMm: number, nogginRows: number) {
  const wallMm = Math.round(lengthM * 1000)
  const nogginMm = Math.min(centresMm - thicknessMm, wallMm - studs * thicknessMm)
  return STOCK_MM.filter((stock) => stock >= studMm).map((stock) => {
    const plateEnd = (wallMm % stock) - SAW_MM
    const pieces: number[] = [
      ...Array(studs).fill(studMm),
      ...(plateEnd > 0 ? [plateEnd, plateEnd] : []),
      ...(nogginMm > 0 ? Array(nogginRows * (studs - 1)).fill(nogginMm) : []),
    ].sort((a, b) => b - a)
    const left: number[] = []
    for (const piece of pieces) {
      const i = left.findIndex((room) => room >= piece)
      if (i >= 0) left[i] -= piece + SAW_MM
      else left.push(stock - piece - SAW_MM)
    }
    return { stock, count: 2 * Math.floor(wallMm / stock) + left.length }
  })
}

function StudWallTool() {
  const [length, setLength] = useState('3.6')
  const [height, setHeight] = useState('2.4')
  const [centres, setCentres] = useState('600')
  const [size, setSize] = useState<StudSize>('cls89')
  const [noggins, setNoggins] = useState('1')
  const [waste, setWaste] = useState('10')
  const [price, setPrice] = useState('1.60')
  // An untouched price follows the timber size
  const pickSize = (next: StudSize) => {
    if (price === STUD_SIZES[size].price) setPrice(STUD_SIZES[next].price)
    setSize(next)
  }

  const l = num(length)
  const h = num(height)
  const r = calculateStudWall(l, h, parseInt(centres), STUD_SIZES[size].thickness, parseInt(noggins), Math.min(100, num(waste)), num(price))
  const message = l > 100 || h > 10
    ? 'The wall length and height go in metres: 2.4, not 2400.'
    : l <= 0 || h < 0.5 ? 'Enter the wall length, and a height of at least 0.5 m.' : ''
  const buy = message ? [] : lengthsToBuy(l, r.studs, r.cutLengthMm, parseInt(centres), STUD_SIZES[size].thickness, parseInt(noggins))
    .map((b) => `${b.count} of ${b.stock / 1000} m${num(price) > 0 ? ` (${formatCurrency((b.count * b.stock * num(price)) / 1000)})` : ''}`)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Wall Length (m)</label><input type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Wall Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Wall Height (m)</label><input type="number" min="0" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Wall Height (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Stud Centres (mm)</label><select value={centres} onChange={(e) => setCentres(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Stud Centres (mm)"><option value="400">400</option><option value="600">600</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Timber Size (mm)</label><select value={size} onChange={(e) => pickSize(e.target.value as StudSize)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Timber Size (mm)">{(Object.keys(STUD_SIZES) as StudSize[]).map((k) => <option key={k} value={k}>{STUD_SIZES[k].name}</option>)}</select></div>
        <div><label className="block text-sm font-medium mb-2">Rows of Noggins</label><select value={noggins} onChange={(e) => setNoggins(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Rows of Noggins"><option value="0">None</option><option value="1">1 row</option><option value="2">2 rows</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Waste (%)</label><input type="number" min="0" max="100" value={waste} onChange={(e) => setWaste(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Waste (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Price per Metre (£)</label><input type="number" min="0" step="0.05" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Price per Metre (£)" /></div>
      </div>

      {message && <p className="text-sm text-destructive" role="alert">{message}</p>}

      {!message && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Studs</p><p className="text-xl font-bold text-primary">{r.studs}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Cut Each Stud To</p><p className="text-lg font-bold">{r.cutLengthMm.toLocaleString('en-GB')} mm</p></div>
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Timber With Waste</p><p className="text-xl font-bold text-primary">{r.totalMetres.toFixed(1)} m</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Est. Cost</p><p className="text-lg font-bold">{formatCurrency(r.cost)}</p></div>
          </div>
          <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground space-y-1">
            {buy.length > 0
              ? <p><strong className="text-foreground">Whole lengths to buy: {buy.length > 1 ? `${buy.slice(0, -1).join(', ')} or ${buy[buy.length - 1]}` : buy[0]}.</strong> That is one choice of length for the whole wall{noggins !== '0' && ', with offcuts used for the noggins'}. {num(price) > 0 && 'Est. Cost is for the metres with waste, so the lengths you buy can cost more. '}Ask which lengths the merchant stocks, and buy one or two more for bowed or split pieces.</p>
              : <p>These studs are longer than the 4.8 m that most merchants stock. Ask for a longer length.</p>}
            <p>The price is a low one found online in December 2026 with VAT, before delivery. DIY shops often charge more, so type the price you are quoted.</p>
            <p>Studs {r.studMetres.toFixed(1)} m, plates {r.plateMetres.toFixed(1)} m and noggins {r.nogginMetres.toFixed(1)} m make {r.netMetres.toFixed(1)} m before waste. Studs are counted at the full wall height, because they are cut from stock lengths. Timber sold as 47x100 finishes at about 45x95. Add a header and doubled studs for each doorway.</p>
            <p>This is for a partition that carries no load. Before you remove or replace a wall that holds up a floor, a roof or another wall, get an engineer and tell building control.</p>
          </div>
        </div>
      )}
    </div>
  )
}

export default function TimberCalculator() {
  return (
    <CalcTabs
      label="Timber tools"
      tabs={[
        { id: 'timber', label: 'Volume & Cost', render: () => <VolumeTool /> },
        { id: 'stud-wall', label: 'Stud Wall', render: () => <StudWallTool /> },
      ]}
    />
  )
}
