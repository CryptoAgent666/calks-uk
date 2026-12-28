import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'

type HomeType = 'mid' | 'semi' | 'detached'
type WallType = 'cavity_insulated' | 'cavity_uninsulated' | 'solid_insulated' | 'solid_uninsulated'
type GlazingType = 'single' | 'double_old' | 'double'
type HeatingType = 'gas_new' | 'gas_old' | 'oil' | 'electric' | 'heat_pump'
type LoftType = 'none' | 'part' | 'full'
type SolarType = 'none' | 'panels' | 'export'
type Answers = { home: HomeType; walls: WallType; glazing: GlazingType | 'new'; heating: HeatingType; loft: LoftType; solar: SolarType }

// Today's certificate rates the running cost per square metre of a home at fixed official prices, so this
// follows the same steps for a typical two-storey house. Sources: RdSAP 10 specification, 7 June 2026
// (U-values in tables 6, 16 and 24, prices and cost deflator in Table 32) and SAP 10.2 (efficiencies in tables
// 4a and 4b, panel output in Appendix M). Floor areas, wall areas and the "other" heat loss (floor, doors, air
// leakage, joints) are our assumptions for each house type, in square metres and watts per degree.
const HOMES: Record<HomeType, { floor: number; wall: number; window: number; roof: number; other: number }> = {
  mid: { floor: 80, wall: 38.8, window: 14.1, roof: 40, other: 98.5 },
  semi: { floor: 90, wall: 78.5, window: 15.3, roof: 45, other: 114.5 },
  detached: { floor: 130, wall: 138.4, window: 20.1, roof: 65, other: 163.6 },
}
const WALL_U: Record<WallType, number> = { cavity_insulated: 0.7, cavity_uninsulated: 1.5, solid_insulated: 0.32, solid_uninsulated: 1.7 }
const WINDOW_U: Record<GlazingType | 'new', number> = { single: 4.8, double_old: 2.8, double: 2.0, new: 1.4 }
const LOFT_U: Record<LoftType, number> = { none: 2.3, part: 0.4, full: 0.16 }
// Efficiency for rooms and for hot water, price in £ per kWh, standing charge, hot water need in kWh a year.
// ownSolar is the share of 4.5kWp of panels used in the home (SAP 10.2 Appendix M, no battery, our three houses).
const HEATING: Record<HeatingType, { rooms: number; water: number; price: number; standing: number; hotWater: number; ownSolar: number }> = {
  gas_new: { rooms: 0.84, water: 0.75, price: 0.0348, standing: 120, hotWater: 1900, ownSolar: 0.31 },
  gas_old: { rooms: 0.66, water: 0.56, price: 0.0348, standing: 120, hotWater: 1900, ownSolar: 0.31 },
  oil: { rooms: 0.8, water: 0.68, price: 0.0764, standing: 0, hotWater: 2400, ownSolar: 0.31 },
  electric: { rooms: 1, water: 1, price: 0.1319, standing: 0, hotWater: 2400, ownSolar: 0.5 },
  // 170% default with the 1.29 and 1.12 factors for an MCS-certified air source installation.
  heat_pump: { rooms: 2.19, water: 1.9, price: 0.1319, standing: 0, hotWater: 2400, ownSolar: 0.43 },
}
const ELECTRICITY_PRICE = 0.1319
const KWH_PER_DEGREE = 40 // yearly heat needed for each watt per degree of heat loss, UK average climate
const LIGHTS_AND_PUMPS = 65 // £ a year
const PANEL_KWH_PER_KWP = 800
const SOLAR_KWP = 4.5

function rawScore({ home, walls, glazing, heating, loft, solar }: Answers): number {
  const h = HOMES[home]
  const fuel = HEATING[heating]
  const heatLoss = h.wall * WALL_U[walls] + h.window / (1 / WINDOW_U[glazing] + 0.04) + h.roof * LOFT_U[loft] + h.other
  const fuelUsed = (KWH_PER_DEGREE * heatLoss) / fuel.rooms + fuel.hotWater / fuel.water
  // Power sent to the grid counts only when the assessor records an export-capable meter (SAP 10.2 Appendix M)
  const solarShare = solar === 'export' ? 1 : solar === 'panels' ? fuel.ownSolar : 0
  const cost = fuelUsed * fuel.price + fuel.standing + LIGHTS_AND_PUMPS - SOLAR_KWP * PANEL_KWH_PER_KWP * solarShare * ELECTRICITY_PRICE
  const costFactor = (0.42 * cost) / (h.floor + 45)
  const score = costFactor >= 3.5 ? 117 - 121 * Math.log10(costFactor) : 100 - 13.95 * costFactor
  return Math.min(100, Math.max(1, score))
}

function bandFor(score: number): string {
  if (score >= 92) return 'A'
  if (score >= 81) return 'B'
  if (score >= 69) return 'C'
  if (score >= 55) return 'D'
  if (score >= 39) return 'E'
  if (score >= 21) return 'F'
  return 'G'
}

const BAND_COLORS: Record<string, string> = { A: 'bg-green-700 text-white', B: 'bg-green-500 text-black', C: 'bg-lime-500 text-black', D: 'bg-yellow-500 text-black', E: 'bg-orange-500 text-black', F: 'bg-orange-700 text-white', G: 'bg-red-700 text-white' }

// Costs and savings are Energy Saving Trust figures for Great Britain read November 2026, the same as on the
// insulation page. Points for controls and LED lighting are indicative.
function upgradesFor(a: Answers) {
  const now = rawScore(a)
  const gain = (change: Partial<Answers>) => rawScore({ ...a, ...change }) - now
  const list: { name: string; points: number; cost: number | null; note: string }[] = []
  if (a.loft === 'none') list.push({ name: 'Loft insulation (270mm, from none)', points: gain({ loft: 'full' }), cost: 750, note: `Saves ~${formatCurrency(190)}/yr` })
  if (a.loft === 'part') list.push({ name: 'Loft top-up to 270mm', points: gain({ loft: 'full' }), cost: null, note: `Saves only ~${formatCurrency(17)}/yr from 120mm` })
  if (a.walls === 'cavity_uninsulated') list.push({ name: 'Cavity wall insulation', points: gain({ walls: 'cavity_insulated' }), cost: 2_200, note: `Saves ~${formatCurrency(200)}/yr` })
  if (a.walls === 'solid_uninsulated') list.push({ name: 'Solid wall insulation (internal; external about £15,000)', points: gain({ walls: 'solid_insulated' }), cost: 12_000, note: `Saves ~${formatCurrency(280)}/yr` })
  if (a.glazing === 'single') list.push({ name: 'New double glazing', points: gain({ glazing: 'new' }), cost: 4_800, note: `Saves ~${formatCurrency(85)}/yr` })
  if (a.heating === 'gas_old') list.push({ name: 'New A-rated gas boiler', points: gain({ heating: 'gas_new' }), cost: 3_500, note: `Saves up to ~${formatCurrency(420)}/yr from G-rated, with full controls` })
  if (a.heating !== 'heat_pump') list.push({ name: 'Air source heat pump', points: gain({ heating: 'heat_pump' }), cost: 12_000, note: 'On default figures: a model in the official product database can score higher. Cost before any grant' })
  if (a.solar === 'none') list.push({ name: `Solar panels (${SOLAR_KWP}kWp)`, points: gain({ solar: 'panels' }), cost: 7_600, note: `About ${Math.round(gain({ solar: 'export' }))} points higher if the assessor records a meter that can export to the grid. Pays back in about 9 to 12 years with export payments` })
  list.push({ name: 'Heating controls (programmer, thermostat, TRVs)', points: 2, cost: 600, note: `Saves ~${formatCurrency(100)}/yr` })
  list.push({ name: 'LED lighting', points: 1, cost: null, note: `Saves ~${formatCurrency(45)}/yr replacing halogen spotlights` })
  const value = (u: { points: number; cost: number | null }) => (u.cost === null ? 0 : u.points / u.cost)
  return list.sort((x, y) => value(y) - value(x))
}

function calculate(a: Answers) {
  // The band comes from the score shown, so the two can never disagree. toFixed clears floating-point dust.
  const score = Math.round(Number(rawScore(a).toFixed(4)))
  const band = bandFor(score)
  return { score, band, color: BAND_COLORS[band], upgrades: upgradesFor(a) }
}

function pointsText(points: number): string {
  const p = Math.round(points)
  if (p === 0) return "No change to today's rating"
  return `About ${Math.abs(p)} EPC ${Math.abs(p) === 1 ? 'point' : 'points'} ${p > 0 ? 'higher' : 'lower'}`
}

const SELECT = 'w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring'

export default function EPCCalculator() {
  const [home, setHome] = useState<HomeType>('semi')
  const [walls, setWalls] = useState<WallType>('cavity_uninsulated')
  const [glazing, setGlazing] = useState<GlazingType>('double')
  const [heating, setHeating] = useState<HeatingType>('gas_old')
  const [loft, setLoft] = useState<LoftType>('none')
  const [solar, setSolar] = useState<SolarType>('none')

  const result = useMemo(() => calculate({ home, walls, glazing, heating, loft, solar }), [home, walls, glazing, heating, loft, solar])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label htmlFor="epc-home" className="block text-sm font-medium mb-2">Home</label><select id="epc-home" value={home} onChange={(e) => setHome(e.target.value as HomeType)} className={SELECT}><option value="mid">Mid-terrace, about 80m²</option><option value="semi">Semi or end terrace, about 90m²</option><option value="detached">Detached, about 130m²</option></select></div>
        <div><label htmlFor="epc-walls" className="block text-sm font-medium mb-2">Walls</label><select id="epc-walls" value={walls} onChange={(e) => setWalls(e.target.value as WallType)} className={SELECT}><option value="cavity_insulated">Cavity, insulated</option><option value="cavity_uninsulated">Cavity, not insulated</option><option value="solid_insulated">Solid, insulated</option><option value="solid_uninsulated">Solid, not insulated</option></select></div>
        <div><label htmlFor="epc-loft" className="block text-sm font-medium mb-2">Loft insulation</label><select id="epc-loft" value={loft} onChange={(e) => setLoft(e.target.value as LoftType)} className={SELECT}><option value="none">None</option><option value="part">About 100mm</option><option value="full">270mm or more</option></select></div>
        <div><label htmlFor="epc-glazing" className="block text-sm font-medium mb-2">Glazing</label><select id="epc-glazing" value={glazing} onChange={(e) => setGlazing(e.target.value as GlazingType)} className={SELECT}><option value="single">Single glazed</option><option value="double_old">Double, before 2002</option><option value="double">Double or triple, 2002 or later</option></select></div>
        <div><label htmlFor="epc-heating" className="block text-sm font-medium mb-2">Heating</label><select id="epc-heating" value={heating} onChange={(e) => setHeating(e.target.value as HeatingType)} className={SELECT}><option value="gas_new">Gas boiler, condensing</option><option value="gas_old">Gas boiler, old (pre-1998)</option><option value="oil">Oil boiler</option><option value="electric">Electric room heaters</option><option value="heat_pump">Air source heat pump</option></select></div>
        <div><label htmlFor="epc-solar" className="block text-sm font-medium mb-2">Solar panels (about {SOLAR_KWP}kWp)</label><select id="epc-solar" value={solar} onChange={(e) => setSolar(e.target.value as SolarType)} className={SELECT}><option value="none">None</option><option value="panels">Yes, no export meter recorded</option><option value="export">Yes, with an export meter</option></select></div>
      </div>


      <div className="rounded-2xl bg-muted/50 p-6 text-center animate-fade-in-up">
        <p className="text-sm text-muted-foreground">Estimated EPC Rating</p>
        <div className="flex items-center justify-center gap-4 mt-3">
          <div className={`${result.color} text-4xl font-bold w-16 h-16 rounded-xl flex items-center justify-center`}>{result.band}</div>
          <p className="text-3xl font-bold">{result.score}</p>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-3">Upgrades, most points per pound first</h3>
        <div className="space-y-2">
          {result.upgrades.map(u => (
            <div key={u.name} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
              <div><p className="text-sm font-medium">{u.name}</p><p className="text-xs text-muted-foreground">{pointsText(u.points)} &middot; {u.note}</p></div>
              <p className="text-sm font-bold whitespace-nowrap">{u.cost === null ? 'Varies' : formatCurrency(u.cost)}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">Points are for each upgrade on its own, so they do not simply add up. The points for heating controls and LED lighting are rough figures of ours, not worked out for your home. Typical Great Britain costs and savings from the Energy Saving Trust, read November 2026; your quotes will differ.</p>
      </div>

      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        <p>Rough estimate for a typical house. An assessor measures your home, so the real rating can be several points higher or lower, and flats, storage heaters, LPG and heat networks score differently. Minimum EPC for rental properties in England and Wales: Band E today, unless a valid exemption is registered. The government plans the equivalent of Band C from 1 October 2030 for all tenancies, which still needs new law. A home rated C or above on an EPC from before 1 October 2029 would count until that EPC expires or is replaced.</p>
      </div>
    </div>
  )
}
