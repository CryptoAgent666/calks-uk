import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type WallType = 'cavity_insulated' | 'cavity_uninsulated' | 'solid_insulated' | 'solid_uninsulated'
type GlazingType = 'single' | 'double' | 'triple'
type HeatingType = 'gas_new' | 'gas_old' | 'oil' | 'electric' | 'heat_pump'

const WALL_SCORES: Record<WallType, number> = { cavity_insulated: 90, cavity_uninsulated: 55, solid_insulated: 80, solid_uninsulated: 30 }
const GLAZING_SCORES: Record<GlazingType, number> = { single: 30, double: 70, triple: 90 }
const HEATING_SCORES: Record<HeatingType, number> = { gas_new: 80, gas_old: 55, oil: 45, electric: 35, heat_pump: 95 }

// Upgrades that apply to the answers given, with the points each adds under this calculator's own
// weighting (walls 30%, heating 35%, glazing 20%, loft 10%, solar 5%). Heating controls and LED lighting
// sit outside the weighting, so their points are indicative only. Costs and savings are Energy Saving
// Trust GB figures read November 2026; where EST's tables did not give a saving, the note says what it does give.
function upgradesFor(walls: WallType, glazing: GlazingType, heating: HeatingType, hasLoftInsulation: boolean, hasSolar: boolean) {
  const list: { name: string; points: number; cost: number | null; saving: string }[] = []
  if (!hasLoftInsulation) list.push({ name: 'Loft insulation (270mm, from none)', points: (90 - 40) * 0.1, cost: 750, saving: 'Saving varies by home' })
  if (walls === 'cavity_uninsulated') list.push({ name: 'Cavity wall insulation', points: (WALL_SCORES.cavity_insulated - WALL_SCORES.cavity_uninsulated) * 0.3, cost: 2_200, saving: 'Pays back in about 5 years or less' })
  if (walls === 'solid_uninsulated') list.push({ name: 'Solid wall insulation (internal; external about £15,000)', points: (WALL_SCORES.solid_insulated - WALL_SCORES.solid_uninsulated) * 0.3, cost: 12_000, saving: 'Saving varies by home' })
  if (glazing === 'single') list.push({ name: 'Double glazing', points: (GLAZING_SCORES.double - GLAZING_SCORES.single) * 0.2, cost: 4_800, saving: `Saves ~${formatCurrency(85)}/yr` })
  if (heating === 'gas_old') list.push({ name: 'New A-rated gas boiler', points: (HEATING_SCORES.gas_new - HEATING_SCORES.gas_old) * 0.35, cost: 3_500, saving: `Saves up to ~${formatCurrency(420)}/yr from G-rated, with full controls` })
  if (heating !== 'heat_pump') list.push({ name: 'Air source heat pump', points: (HEATING_SCORES.heat_pump - HEATING_SCORES[heating]) * 0.35, cost: 12_000, saving: 'Before any grant; saving varies by the heating replaced' })
  list.push({ name: 'Heating controls (programmer, thermostat, TRVs)', points: 3, cost: 600, saving: `Saves ~${formatCurrency(100)}/yr` })
  list.push({ name: 'LED lighting', points: 2, cost: null, saving: `Saves ~${formatCurrency(45)}/yr replacing halogen spotlights` })
  if (!hasSolar) list.push({ name: 'Solar panels (4.5kWp)', points: (95 - 50) * 0.05, cost: 7_600, saving: 'Pays back in about 9 to 12 years with export payments' })
  return list
}

function calculate(walls: WallType, glazing: GlazingType, heating: HeatingType, hasLoftInsulation: boolean, hasSolar: boolean) {
  const rawScore = (WALL_SCORES[walls] * 0.3 + GLAZING_SCORES[glazing] * 0.2 + HEATING_SCORES[heating] * 0.35 + (hasLoftInsulation ? 90 : 40) * 0.1 + (hasSolar ? 95 : 50) * 0.05)
  // The band comes from the score shown, so the two can never disagree. toFixed clears floating-point dust.
  const score = Math.round(Number(rawScore.toFixed(4)))

  let band: string
  if (score >= 92) band = 'A'
  else if (score >= 81) band = 'B'
  else if (score >= 69) band = 'C'
  else if (score >= 55) band = 'D'
  else if (score >= 39) band = 'E'
  else if (score >= 21) band = 'F'
  else band = 'G'

  const bandColors: Record<string, string> = { A: 'bg-green-700 text-white', B: 'bg-green-500 text-black', C: 'bg-lime-500 text-black', D: 'bg-yellow-500 text-black', E: 'bg-orange-500 text-black', F: 'bg-orange-700 text-white', G: 'bg-red-700 text-white' }

  return { score, band, color: bandColors[band] || 'bg-gray-700 text-white', upgrades: upgradesFor(walls, glazing, heating, hasLoftInsulation, hasSolar) }
}

export default function EPCCalculator() {
  const [walls, setWalls] = useState<WallType>('cavity_uninsulated')
  const [glazing, setGlazing] = useState<GlazingType>('double')
  const [heating, setHeating] = useState<HeatingType>('gas_old')
  const [loft, setLoft] = useState(false)
  const [solar, setSolar] = useState(false)

  const result = useMemo(() => calculate(walls, glazing, heating, loft, solar), [walls, glazing, heating, loft, solar])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Walls</label><select value={walls} onChange={(e) => setWalls(e.target.value as WallType)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Walls"><option value="cavity_insulated">Cavity — insulated</option><option value="cavity_uninsulated">Cavity — uninsulated</option><option value="solid_insulated">Solid — insulated</option><option value="solid_uninsulated">Solid — uninsulated</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Glazing</label><select value={glazing} onChange={(e) => setGlazing(e.target.value as GlazingType)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Glazing"><option value="single">Single glazed</option><option value="double">Double glazed</option><option value="triple">Triple glazed</option></select></div>
        <div><label className="block text-sm font-medium mb-2">Heating</label><select value={heating} onChange={(e) => setHeating(e.target.value as HeatingType)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Heating"><option value="gas_new">Gas boiler (new, A-rated)</option><option value="gas_old">Gas boiler (old)</option><option value="oil">Oil boiler</option><option value="electric">Electric heating</option><option value="heat_pump">Heat pump</option></select></div>
      </div>
      <div className="space-y-2">
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={loft} onChange={(e) => setLoft(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Loft insulated (270mm+)</span></label>
        <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={solar} onChange={(e) => setSolar(e.target.checked)} className="h-5 w-5 rounded border-border" /><span className="text-sm">Solar panels installed</span></label>
      </div>

      <div className="rounded-2xl bg-muted/50 p-6 text-center animate-fade-in-up">
        <p className="text-sm text-muted-foreground">Estimated EPC Rating</p>
        <div className="flex items-center justify-center gap-4 mt-3">
          <div className={`${result.color} text-4xl font-bold w-16 h-16 rounded-xl flex items-center justify-center`}>{result.band}</div>
          <p className="text-3xl font-bold">{result.score}</p>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-3">Potential Upgrades</h3>
        <div className="space-y-2">
          {result.upgrades.map(u => (
            <div key={u.name} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
              <div><p className="text-sm font-medium">{u.name}</p><p className="text-xs text-muted-foreground">+{Number(u.points.toFixed(2))} EPC points &middot; {u.saving}</p></div>
              <p className="text-sm font-bold whitespace-nowrap">{u.cost === null ? 'Varies' : formatCurrency(u.cost)}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">Typical Great Britain costs and savings from the Energy Saving Trust, read November 2026; your quotes will differ.</p>
      </div>

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        <p>Simplified estimate — actual EPC depends on property size, age, floor area and surveyor assessment. Minimum EPC for rental properties in England and Wales: Band E today, unless a valid exemption is registered (the government plans the equivalent of Band C from 1 October 2030 for all tenancies; it first needs new powers from Parliament, and regulations have not been laid).</p>
      </div>
    </div>
  )
}
