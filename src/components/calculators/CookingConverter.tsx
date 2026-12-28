import { useState, useMemo } from 'react'

type Unit = { id: string; name: string; factor: number }

// factor = base units per 1 of this unit (ml for volume, g for weight)
const CATEGORIES: Record<'volume' | 'weight' | 'temperature', { name: string; units: Unit[] }> = {
  volume: {
    name: 'Volume',
    units: [
      { id: 'ml', name: 'Millilitres (ml)', factor: 1 },
      { id: 'l', name: 'Litres (L)', factor: 1000 },
      { id: 'tsp', name: 'Teaspoons (tsp, 5 ml)', factor: 5 },
      { id: 'dsp', name: 'Dessertspoons (10 ml)', factor: 10 },
      { id: 'tbsp', name: 'Tablespoons (tbsp, 15 ml)', factor: 15 },
      { id: 'tbsp_us', name: 'Tablespoons (US, 14.79 ml)', factor: 14.7868 },
      { id: 'tbsp_au', name: 'Tablespoons (Australia, 20 ml)', factor: 20 },
      { id: 'floz', name: 'Fluid Ounces (UK fl oz)', factor: 28.4131 },
      { id: 'floz_us', name: 'Fluid Ounces (US fl oz)', factor: 29.5735 },
      { id: 'cup_us', name: 'Cups (US, 237 ml)', factor: 236.588 },
      { id: 'cup_metric', name: 'Cups (metric, 250 ml)', factor: 250 },
      { id: 'cup_uk', name: 'Cups (UK half pint, 284 ml)', factor: 284.131 },
      { id: 'pint', name: 'Pints (UK, 568 ml)', factor: 568.261 },
      { id: 'pint_us', name: 'Pints (US, 473 ml)', factor: 473.176 },
      { id: 'gill', name: 'Gills', factor: 142.065 },
    ],
  },
  weight: {
    name: 'Weight',
    units: [
      { id: 'g', name: 'Grams (g)', factor: 1 },
      { id: 'kg', name: 'Kilograms (kg)', factor: 1000 },
      { id: 'oz', name: 'Ounces (oz)', factor: 28.3495 },
      { id: 'lb', name: 'Pounds (lb)', factor: 453.592 },
      { id: 'stick', name: 'US Sticks of Butter (113 g)', factor: 113.398 },
    ],
  },
  temperature: {
    name: 'Oven Temperature',
    units: [],
  },
}

const GAS_MARKS = [
  { gas: '1/4', c: 110, f: 225 }, { gas: '1/2', c: 120, f: 250 },
  { gas: '1', c: 140, f: 275 }, { gas: '2', c: 150, f: 300 },
  { gas: '3', c: 160, f: 325 }, { gas: '4', c: 180, f: 350 },
  { gas: '5', c: 190, f: 375 }, { gas: '6', c: 200, f: 400 },
  { gas: '7', c: 220, f: 425 }, { gas: '8', c: 230, f: 450 },
  { gas: '9', c: 240, f: 475 },
]

// Grams in one US cup (236.588 ml). Source: USDA FoodData Central, SR Legacy portions, read 29 December 2026
const ML_PER_US_CUP = 236.588
export const INGREDIENTS: { id: string; name: string; gPerCup: number }[] = [
  { id: 'flour', name: 'Plain flour', gPerCup: 125 },
  { id: 'sugar', name: 'Granulated sugar', gPerCup: 200 },
  { id: 'brown', name: 'Brown sugar (packed)', gPerCup: 220 },
  { id: 'icing', name: 'Icing sugar (unsifted)', gPerCup: 120 },
  { id: 'butter', name: 'Butter', gPerCup: 227 },
  { id: 'cocoa', name: 'Cocoa powder', gPerCup: 86 },
  { id: 'oats', name: 'Oats', gPerCup: 81 },
  { id: 'rice', name: 'Long grain rice (uncooked)', gPerCup: 185 },
  { id: 'honey', name: 'Honey', gPerCup: 339 },
  { id: 'milk', name: 'Milk', gPerCup: 244 },
  { id: 'cream', name: 'Whipping cream', gPerCup: 238 },
  { id: 'oil', name: 'Vegetable oil', gPerCup: 218 },
]

// Two decimals, or three significant figures below 1 so small amounts never show as 0.000
export const show = (n: number) => (n >= 1 ? n.toFixed(2) : String(Number(n.toPrecision(3))))

export default function CookingConverter() {
  const [cat, setCat] = useState<'volume' | 'weight' | 'temperature'>('volume')
  const [value, setValue] = useState('250')
  const [from, setFrom] = useState('ml')
  const [ingredient, setIngredient] = useState('')

  const units = cat === 'volume' ? CATEGORIES.volume.units : CATEGORIES.weight.units
  const v = parseFloat(value) || 0

  const results = useMemo(() => {
    if (cat === 'temperature') return []
    const fromUnit = units.find(u => u.id === from)
    if (!fromUnit) return []
    const base = v * fromUnit.factor
    return units.map(u => ({
      id: u.id, name: u.name,
      value: base / (u.factor || 1),
    }))
  }, [cat, v, from, units])

  // Cup weights are averages, so three significant figures are enough
  const about = (n: number) => String(Number(n.toPrecision(3)))
  const item = INGREDIENTS.find((i) => i.id === ingredient)
  const base = v * (units.find((u) => u.id === from)?.factor ?? 0) // ml on the volume tab, g on the weight tab
  const grams = item ? (base / ML_PER_US_CUP) * item.gPerCup : 0
  const ml = item ? (base / item.gPerCup) * ML_PER_US_CUP : 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 min-[380px]:grid-cols-3 gap-2">
        {(['volume', 'weight', 'temperature'] as const).map(c => (
          <button aria-pressed={cat === c} key={c} onClick={() => { setCat(c); if (c === 'volume') setFrom('ml'); else if (c === 'weight') setFrom('g') }} className={`px-1 sm:px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${cat === c ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{CATEGORIES[c].name}</button>
        ))}
      </div>

      {cat !== 'temperature' ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="block text-sm font-medium mb-2">Value</label><input type="number" min="0" step="any" value={value} onChange={(e) => setValue(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Value" /></div>
            <div><label className="block text-sm font-medium mb-2">From</label><select value={from} onChange={(e) => setFrom(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="From">{units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
            <div className="sm:col-span-2"><label className="block text-sm font-medium mb-2">Ingredient (optional, {cat === 'volume' ? 'to get grams' : 'to get cups and spoons'})</label><select value={ingredient} onChange={(e) => setIngredient(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Ingredient"><option value="">None</option>{INGREDIENTS.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select></div>
          </div>
          {v > 0 && item && (
            <div className="rounded-xl bg-primary/10 p-4 text-center">
              <p className="text-sm text-muted-foreground">{item.name}</p>
              <p className="text-2xl font-bold text-primary">{cat === 'volume' ? `About ${about(grams)} g` : `About ${about(ml / 15)} tablespoons`}</p>
              <p className="text-sm text-muted-foreground">{cat === 'volume' ? `${about(grams / 28.3495)} oz` : `${about(ml / ML_PER_US_CUP)} US cups, or ${about(ml)} ml`}</p>
              <p className="text-xs text-muted-foreground mt-1">Level measures. How tightly the cup or spoon is packed changes the weight, so weigh it if the recipe is exact.</p>
            </div>
          )}
          {v <= 0 && <p role="alert" className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Enter an amount above zero.</p>}
          {v > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 animate-fade-in-up">
              {results.filter(r => r.id !== from).map(r => (
                <div key={r.id} className="rounded-xl border border-border p-3 text-center"><p className="text-xs text-muted-foreground">{r.name}</p><p className="text-sm font-bold">{show(r.value)}</p></div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border"><th className="text-left py-2 font-medium text-muted-foreground">Gas Mark</th><th className="text-right py-2 font-medium text-muted-foreground">°C</th><th className="text-right py-2 font-medium text-muted-foreground">°F</th><th className="text-right py-2 font-medium text-muted-foreground">Fan °C</th></tr></thead>
            <tbody>{GAS_MARKS.map(g => (
              <tr key={g.gas} className="border-b border-border/50"><td className="py-2 font-medium">Gas {g.gas}</td><td className="text-right tabular-nums">{g.c}°C</td><td className="text-right tabular-nums">{g.f}°F</td><td className="text-right tabular-nums">{g.c - 20}°C</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  )
}
