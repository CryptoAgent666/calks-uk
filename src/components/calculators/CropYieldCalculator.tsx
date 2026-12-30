import { useState, useMemo } from 'react'
import { useFigureFor } from '@/components/keep-typed'
import { formatCurrency } from '@/utils'

type AreaUnit = 'sqm' | 'ha' | 'acre'
type Crop = { kind: 'garden' | 'field'; yield: number; price?: number }

const SQM: Record<AreaUnit, number> = { sqm: 1, ha: 10_000, acre: 4046.86 }

// Garden crops: kg per m², median of growers' records in the University of Sheffield MYHarvest data (2017 to 2022).
// Field crops: tonnes per hectare. UK 2026 harvest from Defra, potatoes 2025. Farm prices are starting points in £ per tonne. Garden crops have none, the reader types the shop price.
const CROPS: Record<string, Crop> = {
  'Potatoes': { kind: 'garden', yield: 3.3 },
  'Tomatoes': { kind: 'garden', yield: 5.2 },
  'Carrots': { kind: 'garden', yield: 3.2 },
  'Onions': { kind: 'garden', yield: 2 },
  'Courgettes': { kind: 'garden', yield: 7 },
  'Runner beans': { kind: 'garden', yield: 4.4 },
  'Lettuce and salad leaves': { kind: 'garden', yield: 2 },
  'Beetroot': { kind: 'garden', yield: 4.4 },
  'Peas': { kind: 'garden', yield: 1.2 },
  'Strawberries': { kind: 'garden', yield: 1.2 },
  'Wheat': { kind: 'field', yield: 7.3, price: 200 },
  'Winter barley': { kind: 'field', yield: 6.7, price: 180 },
  'Spring barley': { kind: 'field', yield: 5.2, price: 180 },
  'Oilseed rape': { kind: 'field', yield: 3.9, price: 450 },
  'Field potatoes': { kind: 'field', yield: 47.6, price: 260 },
}

function calculate(crop: Crop, area: number, unit: AreaUnit, yieldRate: number, price: number, costPerHa: number) {
  if (area <= 0) return null
  const sqm = area * SQM[unit]
  const hectares = sqm / 10_000
  const amount = crop.kind === 'field' ? hectares * yieldRate : sqm * yieldRate
  const value = amount * price
  return { amount, value, margin: value - hectares * costPerHa }
}

const inputClass = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'
const toNumber = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)

export default function CropYieldCalculator() {
  const [crop, setCrop] = useState('Potatoes')
  const info = CROPS[crop]
  const field = info.kind === 'field'
  const weight = field ? 'tonnes' : 'kg'

  // A field and a garden bed each keep their own area and costs, and each crop its own yield and price
  const [area, setArea] = useFigureFor(info.kind, (kind) => (kind === 'field' ? '50' : '20'))
  const [unitText, setUnit] = useFigureFor(info.kind, (kind) => (kind === 'field' ? 'ha' : 'sqm'))
  const unit = unitText as AreaUnit
  const [cost, setCost] = useFigureFor(info.kind, () => '')
  const [yieldRate, setYieldRate] = useFigureFor(crop, (name) => String(CROPS[name].yield))
  const [price, setPrice] = useFigureFor(crop, (name) => String(CROPS[name].price ?? ''))

  const hasYield = yieldRate.trim() !== '' // blank is not 0
  const hasPrice = price.trim() !== ''
  const showMargin = field && hasPrice && toNumber(cost) > 0
  const result = useMemo(() => calculate(CROPS[crop], toNumber(area), unit, toNumber(yieldRate), toNumber(price), toNumber(cost)), [crop, area, unit, yieldRate, price, cost])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="crop-name" className="block text-sm font-medium mb-2">Crop</label>
          <select id="crop-name" value={crop} onChange={(e) => setCrop(e.target.value)} className={inputClass}>
            <optgroup label="Garden and allotment">{Object.keys(CROPS).filter((c) => CROPS[c].kind === 'garden').map((c) => <option key={c} value={c}>{c}</option>)}</optgroup>
            <optgroup label="Farm">{Object.keys(CROPS).filter((c) => CROPS[c].kind === 'field').map((c) => <option key={c} value={c}>{c}</option>)}</optgroup>
          </select>
        </div>
        <div>
          <label htmlFor="crop-area" className="block text-sm font-medium mb-2">Growing area</label>
          <div className="flex gap-2">
            <input id="crop-area" type="text" inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} className={inputClass} />
            <select value={unit} onChange={(e) => setUnit(e.target.value as AreaUnit)} className="rounded-xl border border-input bg-background px-3 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Area unit">
              <option value="sqm">m²</option><option value="ha">hectares</option><option value="acre">acres</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="crop-yield" className="block text-sm font-medium mb-2">Yield ({field ? 'tonnes per hectare' : 'kg per m²'})</label>
          <input id="crop-yield" type="text" inputMode="decimal" value={yieldRate} onChange={(e) => setYieldRate(e.target.value)} className={inputClass} />
          <p className="text-xs text-muted-foreground mt-1">{field ? 'UK average. Use your own records if you have them.' : 'What a typical UK grower records. The best quarter of plots do about 1.5 to 2 times this.'}</p>
        </div>
        <div>
          <label htmlFor="crop-price" className="block text-sm font-medium mb-2">Price per {field ? 'tonne' : 'kg'} (£)</label>
          <input id="crop-price" type="text" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={inputClass} />
          <p className="text-xs text-muted-foreground mt-1">{field ? 'A round starting figure. Check today\'s market.' : 'Put in what the shop charges for this crop.'}</p>
        </div>
        {field && (
          <div>
            <label htmlFor="crop-cost" className="block text-sm font-medium mb-2">Variable costs (£ per hectare)</label>
            <input id="crop-cost" type="text" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Optional" className={inputClass} />
            <p className="text-xs text-muted-foreground mt-1">Seed, fertiliser and sprays, for the gross margin.</p>
          </div>
        )}
      </div>
      {!result && <p className="text-sm text-muted-foreground" role="status">Enter a growing area to see the harvest.</p>}
      {result && !(hasYield && hasPrice) && <p className="text-sm text-muted-foreground" role="status">{hasYield ? `Add a price per ${field ? 'tonne' : 'kg'} to see what the harvest is worth.` : 'Enter a yield to see the harvest.'}</p>}
      {result && hasYield && (
        <div className={`grid grid-cols-1 gap-3 animate-fade-in-up ${showMargin ? 'sm:grid-cols-3' : hasPrice ? 'sm:grid-cols-2' : ''}`}>
          <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-xs text-muted-foreground">Expected Yield</p><p className="text-xl font-bold text-green-700 dark:text-green-400">{result.amount.toLocaleString('en-GB', { maximumFractionDigits: 1 })} {weight}</p></div>
          {hasPrice && <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Estimated Value</p><p className="text-lg font-bold">{formatCurrency(result.value)}</p></div>}
          {showMargin && <div className="rounded-xl bg-muted/50 p-4 text-center"><p className="text-xs text-muted-foreground">Gross Margin</p><p className="text-lg font-bold">{formatCurrency(result.margin)}</p></div>}
        </div>
      )}
    </div>
  )
}
