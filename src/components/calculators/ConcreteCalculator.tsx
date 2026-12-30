import { useState, useMemo } from 'react'

type Shape = 'slab' | 'column' | 'footing'
type Mix = 'general' | 'foundation' | 'paving'

// Wickes: "One 20kg bag will typically produce around 0.01m3 of fresh concrete".
// The same rate per kilo gives 0.0125 m³ for a 25 kg bag.
const M3_PER_KG = 0.01 / 20
const bagsFor = (volumeM3: number, kg: number) => Math.ceil(volumeM3 / (kg * M3_PER_KG) - 1e-9)

// Tarmac: 25 kg cement bags for 2.5 m³ of concrete, each with 2.5 m³ of all-in ballast
const MIXES: Record<Mix, { label: string; cementBagsPerM3: number }> = {
  general: { label: 'General purpose', cementBagsPerM3: 35 / 2.5 },
  foundation: { label: 'Foundations', cementBagsPerM3: 30 / 2.5 },
  paving: { label: 'Paving', cementBagsPerM3: 40 / 2.5 },
}

// Checkatrade ready-mix guide, August 2026: £100-£160 per m³, £100-£200 to deliver a
// load of up to 6 m³, and a minimum order of about £500
const READY_MIX = { perM3: [100, 160], delivery: [100, 200], loadM3: 6, minOrder: 500 }
function readyMixCost(m3: number, end: 0 | 1) {
  const loads = Math.ceil(m3 / READY_MIX.loadM3 - 1e-9)
  return Math.max(READY_MIX.minOrder, Math.round((m3 * READY_MIX.perM3[end] + loads * READY_MIX.delivery[end]) / 10) * 10)
}

// Length and width in metres; depth, diameter and height in mm
function calculate(shape: Shape, length: number, width: number, depth: number, diameter: number, height: number, holes: number, wastagePct: number, mix: Mix) {
  let volumeM3: number

  switch (shape) {
    case 'slab':
      volumeM3 = Math.max(0, length) * Math.max(0, width) * (Math.max(0, depth) / 1000)
      break
    case 'column':
      const radiusM = (Math.max(0, diameter) / 2) / 1000
      volumeM3 = Math.PI * radiusM * radiusM * (Math.max(0, height) / 1000) * holes
      break
    case 'footing':
      volumeM3 = Math.max(0, length) * Math.max(0, width) * (Math.max(0, depth) / 1000)
      break
    default:
      volumeM3 = 0
  }

  const orderM3 = volumeM3 * (1 + Math.max(0, wastagePct) / 100)
  const bags25kg = bagsFor(orderM3, 25)
  const bags20kg = bagsFor(orderM3, 20)
  const tonnes = orderM3 * 2.4 // concrete density ~2400 kg/m3

  const cementBags = Math.ceil(orderM3 * MIXES[mix].cementBagsPerM3 - 1e-9)

  return { volumeM3, orderM3, bags25kg, bags20kg, tonnes, cementBags, readyMixLow: readyMixCost(orderM3, 0), readyMixHigh: readyMixCost(orderM3, 1) }
}

// Post holes are far smaller than 0.1 m³, so two decimals would round them to nothing
const fmtVolume = (m3: number) => (m3 < 0.0005 ? '<0.001' : m3 < 0.1 ? m3.toFixed(3) : m3.toFixed(2))
const fmtWeight = (tonnes: number) => (tonnes < 0.1 ? `${Math.max(1, Math.round(tonnes * 1000))} kg` : `${tonnes.toFixed(2)} tonnes`)

export default function ConcreteCalculator() {
  const [shape, setShape] = useState<Shape>('slab')
  const [length, setLength] = useState('3')
  const [width, setWidth] = useState('3')
  const [depth, setDepth] = useState('100')
  const [diameter, setDiameter] = useState('300')
  const [height, setHeight] = useState('1000')
  const [holes, setHoles] = useState('1')
  const [wastage, setWastage] = useState('10')
  const [mix, setMix] = useState<Mix>('general')

  const l = parseFloat(length) || 0
  const w = parseFloat(width) || 0
  const d = parseFloat(depth) || 0
  const dia = parseFloat(diameter) || 0
  const h = parseFloat(height) || 0
  const waste = parseFloat(wastage) || 0
  const count = Math.max(0, Math.floor(parseFloat(holes) || 0))
  const result = useMemo(() => calculate(shape, l, w, d, dia, h, count, waste, mix), [shape, l, w, d, dia, h, count, waste, mix])
  // No concrete is laid 25 mm thin, so a smaller figure was typed in metres or centimetres
  const tooThin = (shape === 'column' ? [dia, h] : [d]).some((mm) => mm > 0 && mm < 25)
  // Footings are at least 150 mm thick (Approved Document A) and post holes are wider than 75 mm and deeper than 100 mm, so
  // 30 or 60 was meant as centimetres. A round base 1 m or more across can be thinner than a post hole is deep
  const maybeCm = tooThin || (shape === 'column' ? (dia > 0 && dia < 75) || (h > 0 && h < (dia < 1000 ? 100 : 50)) : shape === 'footing' && d > 0 && d < 100)
  const looksLikeMm = shape !== 'column' && (l >= 200 || w >= 200)

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium mb-2">Shape</label>
        <div className="grid grid-cols-3 gap-2">
          {([{ v: 'slab' as Shape, l: 'Slab / Path' }, { v: 'column' as Shape, l: 'Column / Post' }, { v: 'footing' as Shape, l: 'Footing / Strip' }]).map((o) => (
            <button aria-pressed={shape === o.v} key={o.v} onClick={() => setShape(o.v)} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${shape === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{o.l}</button>
          ))}
        </div>
      </div>

      {shape !== 'column' ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div><label className="block text-sm font-medium mb-2">Length (m)</label><input type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Length (m)" /></div>
          <div><label className="block text-sm font-medium mb-2">Width (m)</label><input type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Width (m)" /></div>
          <div><label className="block text-sm font-medium mb-2">Depth (mm)</label><input type="number" min="0" value={depth} onChange={(e) => setDepth(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Depth (mm)" /></div>
          <div><label className="block text-sm font-medium mb-2">Wastage (%)</label><input type="number" min="0" max="50" value={wastage} onChange={(e) => setWastage(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Wastage (%)" /></div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div><label className="block text-sm font-medium mb-2">Diameter (mm)</label><input type="number" min="0" value={diameter} onChange={(e) => setDiameter(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Diameter (mm)" /></div>
          <div><label className="block text-sm font-medium mb-2">Height (mm)</label><input type="number" min="0" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Height (mm)" /></div>
          <div><label className="block text-sm font-medium mb-2">Number of Holes</label><input type="number" min="1" step="1" value={holes} onChange={(e) => setHoles(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Number of Holes" /></div>
          <div><label className="block text-sm font-medium mb-2">Wastage (%)</label><input type="number" min="0" max="50" value={wastage} onChange={(e) => setWastage(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Wastage (%)" /></div>
        </div>
      )}

      {shape === 'column' && count === 0 && <p role="status" className="text-sm text-muted-foreground">Enter the number of holes or columns, 1 or more.</p>}

      {looksLikeMm && <p role="alert" className="text-sm text-destructive">Length and width are in metres here, so enter 3 rather than 3000 for 3,000 mm.</p>}

      {maybeCm && <p role="status" className="text-sm text-destructive">{shape === 'column' ? 'Diameter and height are' : 'Depth is'} in millimetres here, so enter 100 for 100 mm, 10 cm or 0.1 m.</p>}

      {result.volumeM3 > 0 && !looksLikeMm && !tooThin && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Volume</p><p className="text-xl font-bold text-primary">{fmtVolume(result.volumeM3)} m³</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">With Wastage</p><p className="text-lg font-bold">{fmtVolume(result.orderM3)} m³</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Weight</p><p className="text-lg font-bold">{fmtWeight(result.tonnes)}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">25kg Bags</p><p className="text-lg font-bold">{result.bags25kg}</p></div>
            <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">20kg Bags</p><p className="text-lg font-bold">{result.bags20kg}</p></div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-border p-4 space-y-2">
              <label htmlFor="concrete-mix" className="block text-sm font-medium">Mixing your own</label>
              <select id="concrete-mix" value={mix} onChange={(e) => setMix(e.target.value as Mix)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring">
                {(Object.entries(MIXES) as [Mix, typeof MIXES[Mix]][]).map(([k, v]) => <option key={k} value={k}>{v.label} mix</option>)}
              </select>
              <p className="text-sm">{result.cementBags} × 25 kg cement and {fmtVolume(result.orderM3)} m³ of all-in ballast</p>
              <p className="text-xs text-muted-foreground">Tarmac's quantities, on the volume with wastage.{mix === 'paving' && ' For a drive, order PAV1 ready-mix instead: it resists frost and its strength is tested.'}</p>
            </div>
            <div className="rounded-xl border border-border p-4 space-y-2">
              <p className="text-sm font-medium">Ready-mix delivered</p>
              <p className="text-lg font-bold">{result.readyMixLow === result.readyMixHigh ? `About £${result.readyMixLow.toLocaleString('en-GB')}` : `£${result.readyMixLow.toLocaleString('en-GB')} to £${result.readyMixHigh.toLocaleString('en-GB')}`}</p>
              <p className="text-xs text-muted-foreground">Checkatrade, August 2026: £100-£160 per m³, £100-£200 delivery per 6 m³ load, minimum order about £500. Concrete only, no labour or sub-base.</p>
            </div>
          </div>
          {shape === 'column' && <p className="text-sm text-muted-foreground">This fills the whole hole. A post takes up some of it: a 100 mm square post fills about 14% of a hole 300 mm wide.</p>}
          <p className="text-xs text-muted-foreground">Weight and bags include wastage. Bags assume about 0.01 m³ from a 20 kg bag (Wickes) and the same rate for 25 kg, so 0.0125 m³. Check the yield on the bag you buy.</p>
          <p className="text-sm text-muted-foreground">Wet cement burns skin and eyes. Wear waterproof gloves and boots, keep it out of your boots and gloves, never kneel in it, and wash splashes off at once.</p>
        </div>
      )}
    </div>
  )
}
