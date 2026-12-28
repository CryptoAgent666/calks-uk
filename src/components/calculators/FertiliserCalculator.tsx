import { useState, useMemo } from 'react'

type FertType = 'npk' | 'lawn' | 'tomato'
const RATES: Record<FertType, { name: string; gPerSqm: number }> = {
  npk: { name: 'General Purpose (NPK)', gPerSqm: 70 },
  lawn: { name: 'Lawn Feed', gPerSqm: 35 },
  tomato: { name: 'Tomato / Veg Feed', gPerSqm: 50 },
}

const fmtWeight = (kg: number) => (kg > 0 && kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} kg`)
const fmtArea = (m2: number) => m2.toLocaleString('en-GB', { maximumFractionDigits: m2 < 10 ? 2 : 0 })

function calculate(length: number, width: number, rate: number, applications: number, packKg: number) {
  const area = length * width
  const perApplication = area * rate / 1000 // kg
  const total = perApplication * applications
  const packs = packKg > 0 ? Math.ceil(total / packKg - 1e-9) : 0
  const coveragePerPack = rate > 0 ? packKg * 1000 / rate : 0 // m² per pack at this rate

  return { area, perApplication, total, packs, coveragePerPack }
}

// UK labels give P as phosphate (P2O5) and K as potash (K2O). Element = oxide x 0.436 (P) or 0.83 (K).
const P_PER_P2O5 = 0.436
const K_PER_K2O = 0.83

/** Reads "7-7-7", "7:7:7" or "24 4 12"; null unless it is three numbers adding up to 100 or less. */
function parseNpk(raw: string): [number, number, number] | null {
  const v = raw.split(/[^\d.]+/).filter(Boolean).map(Number)
  if (v.length !== 3 || v.some((x) => !Number.isFinite(x)) || v[0] + v[1] + v[2] > 100) return null
  return [v[0], v[1], v[2]]
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function FertiliserCalculator() {
  const [length, setLength] = useState('10')
  const [width, setWidth] = useState('8')
  const [rate, setRate] = useState(String(RATES.lawn.gPerSqm))
  const [apps, setApps] = useState('2')
  const [pack, setPack] = useState('20')
  const [npk, setNpk] = useState('')

  const l = Math.max(0, parseFloat(length) || 0)
  const w = Math.max(0, parseFloat(width) || 0)
  const g = Math.max(0, parseFloat(rate) || 0)
  const n = Math.min(12, Math.max(1, parseInt(apps) || 1))
  const pk = Math.max(0, parseFloat(pack) || 0)
  const analysis = parseNpk(npk)
  const [gN, gP, gK] = (analysis ?? [0, 0, 0]).map((pct) => (g * pct) / 100)
  const g1 = (v: number) => (Math.round(v * 10 + 1e-9) / 10).toFixed(1)

  const result = useMemo(() => calculate(l, w, g, n, pk), [l, w, g, n, pk])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-2">
        {(Object.entries(RATES) as [FertType, typeof RATES[FertType]][]).map(([k, v]) => {
          const active = g === v.gPerSqm
          return (
            <button key={k} type="button" aria-pressed={active} onClick={() => setRate(String(v.gPerSqm))} className={`px-4 py-3 rounded-xl text-sm text-left border transition-colors ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>
              <div className="font-medium">{v.name}</div>
              <div className={`text-xs ${active ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{v.gPerSqm}g/m²</div>
            </button>
          )
        })}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div><label className="block text-sm font-medium mb-2">Length (m)</label><input type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className={inputClass} aria-label="Length (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Width (m)</label><input type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className={inputClass} aria-label="Width (m)" /></div>
        <div><label className="block text-sm font-medium mb-2">Rate (g/m²)</label><input type="number" min="0" step="1" value={rate} onChange={(e) => setRate(e.target.value)} className={inputClass} aria-label="Application rate (grams per square metre)" /><p className="text-xs text-muted-foreground mt-1">= {(g * 10).toFixed(0)} kg/ha ({(g * 4.0468564224).toFixed(0)} kg an acre)</p></div>
        <div><label className="block text-sm font-medium mb-2">Applications/Year</label><input type="number" min="1" max="12" value={apps} onChange={(e) => setApps(e.target.value)} className={inputClass} aria-label="Applications/Year" /></div>
        <div><label className="block text-sm font-medium mb-2">Pack Size (kg)</label><input type="number" min="0.1" step="0.1" value={pack} onChange={(e) => setPack(e.target.value)} className={inputClass} aria-label="Pack size (kg)" /></div>
        <div><label className="block text-sm font-medium mb-2">N-P-K on Pack (optional)</label><input type="text" value={npk} onChange={(e) => setNpk(e.target.value)} placeholder="e.g. 7-7-7" className={inputClass} aria-label="N-P-K on the pack (optional)" /></div>
      </div>
      {g <= 0 && <p className="text-sm text-muted-foreground">Enter the rate from your pack in g/m² to see how much you need.</p>}
      {result.area > 0 && g > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-fade-in-up">
          <div className="rounded-xl bg-primary/10 p-4 text-center"><p className="text-xs text-muted-foreground">Per Application</p><p className="text-xl font-bold text-primary">{fmtWeight(result.perApplication)}</p><p className="text-xs text-muted-foreground">{fmtArea(result.area)} m² at {g} g/m²</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Total ({n}x)</p><p className="text-lg font-bold">{fmtWeight(result.total)}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">{pk > 0 ? `${pk} kg Packs` : 'Packs'}</p><p className="text-lg font-bold">{pk > 0 ? result.packs : 'Enter size'}</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Coverage per Pack</p><p className="text-lg font-bold">{pk > 0 && g > 0 ? `${fmtArea(result.coveragePerPack)} m²` : 'n/a'}</p></div>
        </div>
      )}
      {analysis && g > 0 && (
        <p className="text-sm text-muted-foreground">Each feed at {g} g/m² puts on {g1(gN)} g/m² of nitrogen, {g1(gP)} g/m² of phosphate (P2O5), which is {g1(gP * P_PER_P2O5)} g of phosphorus, and {g1(gK)} g/m² of potash (K2O), which is {g1(gK * K_PER_K2O)} g of potassium. Multiply by 10 for kg per hectare.</p>
      )}
      {npk.trim() !== '' && !analysis && <p className="text-sm text-muted-foreground">Enter the three numbers from the pack, for example 7-7-7. Use 0 for a nutrient it does not contain.</p>}
      <p className="text-xs text-muted-foreground">For granular and powder feeds. Check the rate on your product label; for liquid feeds, follow the dilution on the bottle. Lawn feeds with weed or moss killer have a maximum dose and number of treatments a year. Keep children and pets off until the feed is watered in and the grass is dry.</p>
    </div>
  )
}
