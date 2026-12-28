import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

// SFI26 payment rates (gov.uk SFI26 actions, 2026). CSAM1 soil assessment was dropped
// for SFI26, and the old £49/ha woodland rate belonged to the closed 2021 pilot.
// `per` is how many input units one payment unit covers: hedgerows are entered in metres and paid per 100 m.
const ACTIONS = [
  { id: 'hedgerow', name: 'Manage hedgerows (CHRW2)', unit: 'per 100m, one side', rate: 13, input: 'm', per: 100 },
  { id: 'buffer_strip', name: '4m-12m grass buffer strip, arable (CAHL4)', unit: 'per ha', rate: 515, input: 'ha', per: 1 },
  { id: 'watercourse_buffer', name: '12m-24m watercourse buffer strip on cultivated land (BFS1)', unit: 'per ha', rate: 707, input: 'ha', per: 1 },
  { id: 'cover_crop', name: 'Multi-species winter cover crop (CSAM2)', unit: 'per ha', rate: 129, input: 'ha', per: 1 },
  { id: 'herbal_ley', name: 'Herbal leys (CSAM3)', unit: 'per ha', rate: 224, input: 'ha', per: 1 }, // was £382 under SFI 2024
  { id: 'legume_fallow', name: 'Legume fallow (CNUM3)', unit: 'per ha', rate: 532, input: 'ha', per: 1 },
  { id: 'legume_grassland', name: 'Legumes on improved grassland (CNUM2)', unit: 'per ha', rate: 102, input: 'ha', per: 1 },
  { id: 'low_input_grassland', name: 'Manage grassland with very low nutrient inputs (CLIG3)', unit: 'per ha', rate: 151, input: 'ha', per: 1 },
  { id: 'wildflower', name: 'Flower-rich grass margins or strips (CIPM2)', unit: 'per ha', rate: 798, input: 'ha', per: 1 },
  { id: 'no_insecticide', name: 'No insecticide on arable or permanent crops (CIPM4)', unit: 'per ha', rate: 45, input: 'ha', per: 1 },
  { id: 'companion_crop', name: 'Companion crop, arable (CIPM3)', unit: 'per ha', rate: 55, input: 'ha', per: 1 },
  { id: 'pollen_nectar', name: 'Pollen and nectar flower mix (CAHL1)', unit: 'per ha', rate: 739, input: 'ha', per: 1 },
  { id: 'winter_bird_food', name: 'Winter bird food, arable (CAHL2)', unit: 'per ha', rate: 648, input: 'ha', per: 1 },
]
type Action = (typeof ACTIONS)[number]

const AGREEMENT_CAP = 100_000 // SFI26 maximum per agreement year
// "Limited area" actions: together no more than 25% of the farm's agricultural area (SFI26 scheme rules, 4.5)
const LIMITED = ['wildflower', 'pollen_nectar', 'winter_bird_food']
const LIMITED_SHARE = 0.25
const MIN_FARM_HA = 3

function lineAmount(a: Action, quantity: number) {
  return (quantity / a.per) * a.rate
}

function annualTotal(selected: Record<string, number>) {
  return ACTIONS.reduce((sum, a) => sum + lineAmount(a, selected[a.id] || 0), 0)
}

export default function ELMPaymentCalculator() {
  // Keep the typed text: parsing on every keystroke would turn "0.05" into "5"
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [farm, setFarm] = useState('')
  const selected: Record<string, number> = Object.fromEntries(
    Object.entries(typed).map(([id, v]) => [id, Math.max(0, parseFloat(v) || 0)]),
  )

  const totalAnnual = annualTotal(selected)
  const farmHa = Math.max(0, parseFloat(farm) || 0)
  const farmGiven = farm.trim() !== ''
  const limitedHa = LIMITED.reduce((sum, id) => sum + (selected[id] || 0), 0)
  const ha = (n: number) => `${Number(n.toFixed(2)).toLocaleString('en-GB')} ha`
  const tooSmall = farmGiven && farmHa < MIN_FARM_HA
  const tooBig = farmGiven && ACTIONS.some(a => a.input === 'ha' && (selected[a.id] || 0) > farmHa)
  const overLimit = farmGiven && limitedHa > farmHa * LIMITED_SHARE + 1e-9
  const blocked = tooSmall || tooBig || overLimit

  return (
    <div className="space-y-6">
      <div className="max-w-xs">
        <label htmlFor="elm-farm" className="block text-sm font-medium mb-2">Agricultural area of the farm (ha)</label>
        <input id="elm-farm" type="number" min="0" value={farm} onChange={(e) => setFarm(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
        <p className="mt-1 text-xs text-muted-foreground">Used to check the 3 ha minimum and the 25% limit on some actions.</p>
      </div>
      <div className="space-y-2">
        {ACTIONS.map(a => (
          <div key={a.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
            <div className="flex-1"><p className="text-sm font-medium">{a.name}</p><p className="text-xs text-muted-foreground">{formatCurrency(a.rate)} {a.unit}{LIMITED.includes(a.id) ? ', limited area action' : ''}</p></div>
            <input type="number" min="0" value={typed[a.id] ?? ''} onChange={(e) => setTyped((prev) => ({ ...prev, [a.id]: e.target.value }))} placeholder="0" className="w-20 rounded-lg border border-input bg-background px-2 py-1.5 text-sm text-center font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label={`${a.name}, ${a.input === 'm' ? 'metres' : 'hectares'}`} />
            <span className="text-xs text-muted-foreground w-5">{a.input}</span>
            {selected[a.id] > 0 && <span className="text-sm font-medium text-primary w-20 text-right">{formatCurrency(lineAmount(a, selected[a.id] || 0))}</span>}
          </div>
        ))}
      </div>
      {blocked && (
        <div className="rounded-xl bg-orange-100 dark:bg-orange-950 p-4 text-sm text-orange-800 dark:text-orange-300" role="status">
          {tooSmall && <p>SFI26 needs at least 3 ha of agricultural land.</p>}
          {!tooSmall && tooBig && <p>One action covers more land than the farm has. Check the areas.</p>}
          {!tooSmall && overLimit && <p>Limited area actions cover {ha(limitedHa)}. On this farm they can cover no more than {ha(farmHa * LIMITED_SHARE)}, 25% of the land, so an agreement could not include them all.</p>}
        </div>
      )}
      {totalAnnual > 0 && !blocked && (
        <div className="rounded-2xl bg-green-100 dark:bg-green-950 p-6 text-center animate-fade-in-up">
          <p className="text-sm text-muted-foreground">Total Annual ELM/SFI Payment</p>
          <p className="text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{formatCurrency(totalAnnual)}</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(Math.min(totalAnnual, AGREEMENT_CAP) / 4)} a quarter (SFI26 pays in quarterly instalments)</p>
          {totalAnnual > AGREEMENT_CAP && <p className="text-sm text-muted-foreground mt-1">Above the {formatCurrency(AGREEMENT_CAP)} agreement cap. The Rural Payments service will not accept an application over it, so reduce the area.</p>}
          {!farmGiven && limitedHa > 0 && <p className="text-sm text-muted-foreground mt-1">{ha(limitedHa)} of limited area actions needs a farm of at least {ha(limitedHa / LIMITED_SHARE)}.</p>}
        </div>
      )}
      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        <p>Sustainable Farming Incentive 2026 (SFI26) rates for England. Enter hectares for area actions and metres for hedgerows. SFI26 has no management payment and caps each agreement at £100,000 a year. Both SFI26 application windows have closed (the second on 22 September 2026); agreements are managed through the Rural Payments service.</p>
      </div>
    </div>
  )
}
